# Data Models & MongoDB Indexes

Shark Tank Arena stores application state in five Mongoose collections under `server/src/models/`. All monetary values use integer rupees, and internal/private fields are stripped by the public serializers before leaving the API.

## 1. `User` (`server/src/models/User.ts`)

| Field          | Type / Constraint                                       | Notes                                                  |
| -------------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `fullName`     | `String`, required, trimmed, `2..80` chars              | Publicly visible via `toPublicUser`                    |
| `email`        | `String`, required, trimmed, lowercase, max `254` chars | Case-insensitive unique index `{ email: 1 }`           |
| `passwordHash` | `String`, required, `select: false`                     | bcrypt hash (cost 12); also stripped in `toJSON`       |
| `role`         | `'FOUNDER' \| 'HOST' \| 'ADMIN'`, default `'FOUNDER'`   | Public registration creates `'FOUNDER'` only           |
| `status`       | `'ACTIVE' \| 'SUSPENDED'`, default `'ACTIVE'`           | Checked on every authenticated request                 |
| `tokenVersion` | `Number`, min `0`, default `0`                          | Incremented on logout / role change to revoke sessions |

**Indexes:** `{ email: 1 }` (unique), `{ role: 1, createdAt: -1 }`.

## 2. `Startup` (`server/src/models/Startup.ts`)

| Field Group  | Key Fields                                                                                             | Notes                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Ownership    | `founder` (`ObjectId` → `User`, immutable)                                                             | Scoped on every query; cross-founder reads return `404` |
| Identity     | `name` (`2..100`), `tagline`, `industry`, `stage`, `profitabilityStatus`                               | `stage` (`IDEA..SCALE`), `profitabilityStatus` enum     |
| Narrative    | `description`, `problem`, `solution`, `product`, `targetCustomers`, `marketSize`, etc.                 | Trimmed optional text (`null` when cleared)             |
| Financials   | `currentRevenueRupees`, `monthlyExpensesRupees`, `fundingRequirementRupees`, `proposedValuationRupees` | Whole integers `0..MAX_RUPEES` (`10^13`)                |
| Metadata     | `pitchDeck` (`PitchDeckMeta \| null`), `source` (`'MANUAL' \| 'PDF_EXTRACTION'`)                       | Stores deck metadata only — never the PDF bytes         |
| Completeness | `profileStatus` (`'INCOMPLETE' \| 'COMPLETE'`), `missingFields`, `confirmedAt`                         | Server-computed via `computeProfileStatus`              |

**Indexes:** `{ founder: 1, createdAt: -1 }`.

## 3. `PitchDeckExtraction` (`server/src/models/PitchDeckExtraction.ts`)

| Field         | Type / Constraint                                                      | Notes                                                |
| ------------- | ---------------------------------------------------------------------- | ---------------------------------------------------- |
| `owner`       | `ObjectId` → `User`, immutable                                         | Founder who uploaded the PDF                         |
| `deck`        | `{ deckId, originalName, sizeBytes, pageCount, textChars, truncated }` | Sanitized metadata only                              |
| `status`      | `'EXTRACTED' \| 'NO_TEXT' \| 'AI_FAILED'`                              | `NO_TEXT` skips Gemini                               |
| `failureCode` | `AiFailureCode \| null`                                                | Present only when `status === 'AI_FAILED'`           |
| `draft`       | `Mixed \| null`                                                        | Verified `ExtractionDraft` (`null` unless extracted) |
| `warnings`    | `string[]`                                                             | Currency/period/truncation notices                   |
| `consumedAt`  | `Date \| null`                                                         | Set atomically when claimed by `POST /api/startups`  |
| `expiresAt`   | `Date`, required                                                       | `24 h` TTL (`EXTRACTION_TTL_MS`)                     |

**Indexes:** `{ expiresAt: 1 }` (`expireAfterSeconds: 0`), `{ owner: 1, createdAt: -1 }`.

## 4. `PitchSession` (`server/src/models/PitchSession.ts`)

| Field              | Type / Constraint                                                                             | Notes                                                 |
| ------------------ | --------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `founder`          | `ObjectId` → `User`, immutable                                                                | Owning founder                                        |
| `startup`          | `ObjectId` → `Startup`, immutable                                                             | Pitched startup                                       |
| `profileText`      | `String`, required                                                                            | **Private** frozen text snapshot for AI prompts       |
| `status`           | `'IN_PROGRESS' \| 'COMPLETED'`                                                                | Tracks session lifecycle                              |
| `endReason`        | `'ALL_QUESTIONS_ANSWERED' \| 'FOUNDER_ENDED' \| null`                                         | Populated on completion                               |
| `turns`            | `PitchTurn[]` (`round`, `investorId`, `question`, `answer`, `evaluation`, `evaluationStatus`) | `evaluation` is **private** (never serialized)        |
| `investorInterest` | `Record<InvestorId, number>`                                                                  | **Private** running interest adjustments              |
| `dealOfferId`      | `ObjectId \| null`                                                                            | Atomically claimed once when a deal is accepted       |
| `version`          | `Number`, default `0`                                                                         | Optimistic-concurrency guard (`409 SESSION_CONFLICT`) |
| `aiUsage`          | `{ calls, inputTokens, outputTokens }`                                                        | Server-only usage counters                            |

**Indexes:** `{ founder: 1, createdAt: -1 }`, `{ startup: 1 }` unique partial index (`status: 'IN_PROGRESS'`, `name: 'one_active_session_per_startup'`).

## 5. `Offer` (`server/src/models/Offer.ts`)

| Field                               | Type / Constraint                                                    | Notes                                              |
| ----------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------- |
| `session` / `startup` / `founder`   | `ObjectId` refs, immutable                                           | Scoped ownership and unique-per-pitch constraint   |
| `investorId`                        | `'aanya' \| 'marcus' \| 'kenji' \| 'eleanor' \| 'camila'`, immutable | One decision document per investor per session     |
| `status`                            | `'OPEN' \| 'ACCEPTED' \| 'REJECTED' \| 'CLOSED' \| 'PASSED'`         | Lifecycle state                                    |
| `terms`                             | `TermsFields \| null`                                                | Integer rupees and basis points (`null` if passed) |
| `agreedVia`                         | `'OFFER' \| 'COUNTER' \| null`                                       | Recorded when accepted                             |
| `counters`                          | `CounterFields[]` (`terms`, `outcome`, `response`, `createdAt`)      | Up to `2` counteroffers (`MAX_COUNTERS_PER_OFFER`) |
| `askRupees` / `annualRevenueRupees` | Snapshots taken at offer generation                                  | Keeps `describeTerms` consistent over time         |
| `version`                           | `Number`, default `0`                                                | Guards concurrent offer updates (`409`)            |

**Indexes:** `{ session: 1, investorId: 1 }` (unique), `{ founder: 1, session: 1 }`.
