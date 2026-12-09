# Shark Tank Arena — Product & Technical Specification

Status: **Phase 2 (database & authentication) implemented.** Sections marked with a later phase describe
planned work.

## 1. Product summary

Founders pitch a startup to five AI-powered **fictional** investors. Investors ask questions one at a time
across three rounds, privately evaluate the answers, then make, negotiate or withdraw offers. The session
ends with a deal outcome and summary.

## 2. Roles

| Role    | Capabilities                                                             |
| ------- | ------------------------------------------------------------------------ |
| Founder | Register, create startups, upload decks, run pitch sessions, negotiate.  |
| Host    | Configure session limits, monitor sessions (no access to private evals). |
| Admin   | Manage users and roles, view system health and AI cost totals.           |

No audience, spectator or voting features exist.

### 2.1 Accounts and access (Phase 2 ✅)

- **User model** (`server/src/models/User.ts`): `fullName` (2–80), `email` (unique, trimmed, lowercase),
  `passwordHash` (bcrypt, never selected by default), `role` (`FOUNDER` | `HOST` | `ADMIN`, default
  `FOUNDER`), `status` (`ACTIVE` | `SUSPENDED`), `tokenVersion`, `createdAt`, `updatedAt`.
  Indexes: unique `{ email: 1 }`, `{ role: 1, createdAt: -1 }`.
- **Registration is FOUNDER-only.** Any `role` field in the request is rejected with 403; unknown fields
  are rejected with 400. There is no admin-registration endpoint.
- **Admins/hosts** are created by promoting an existing account with the server-side CLI
  `npm run user:set-role -- --email <email> --role ADMIN|HOST|FOUNDER` (requires database access).
- **Sessions**: HS256 JWT (`sub` = user id, `ver` = token version) in an httpOnly, SameSite=Strict cookie
  (`Secure` in production). Lifetime `JWT_EXPIRES_IN` (default 7d, max 30d).
- **Authentication middleware** verifies the token and re-loads the user on every request; a mismatched
  `tokenVersion` (after logout or role change) → 401, `SUSPENDED` → 403.
- **Authorization**: `requireRole(...roles)` with explicit role lists (no implicit hierarchy).
- **Logout** atomically increments `tokenVersion`, revoking every session of that user.
- **Brute-force protection**: register/login limited to 20 requests per 15 minutes per IP.
- **Database availability**: the API starts without MongoDB, reports `degraded` in `/api/health`, returns
  503 `DATABASE_UNAVAILABLE` for database routes and retries the connection every 15 s.

## 3. Investors

| ID        | Name             | Archetype                | Focus                                              |
| --------- | ---------------- | ------------------------ | -------------------------------------------------- |
| `aanya`   | Aanya Mehra      | Strategic Operator       | Fundamentals, profitability, unit economics, India |
| `marcus`  | Marcus Reed      | Aggressive Visionary     | Growth, AI, SaaS, global scale                     |
| `kenji`   | Kenji Watanabe   | Product Perfectionist    | Product quality, engineering, feasibility          |
| `eleanor` | Eleanor Whitmore | Calculated Negotiator    | Valuation, financial risk, equity, deal structure  |
| `camila`  | Camila Costa     | Consumer Market Maverick | Consumer brands, CX, retail, market demand         |

Public fields (name, archetype, focus, flag, accent token) may be shown to founders. Budgets, scoring
weights, private evaluations and strategy are **server-only**.

## 4. Founder journey

1. Landing page
2. Register / log in _(Phase 2 ✅ API; website pages ✅ Phase 3)_
3. Create a startup _(Phase 3 ✅)_
4. Enter details manually **or** upload a PDF deck (≤ 15 MB, ≤ 100 pages) _(Phase 3 ✅)_
5. PDF → text extraction → Gemini structured draft _(Phase 3 ✅)_
6. Founder reviews, edits and explicitly confirms the profile; only then is it saved _(Phase 3 ✅)_
7. Meet the five investors _(Phase 4 ✅)_
8. Pitch session: 3 rounds, one investor speaking at a time _(Phase 4 ✅)_
9. Private evaluations after each answer _(Phase 4 ✅)_
10. Offers, counteroffers, withdrawals, joint offers _(Phase 5)_
11. Final deal outcome and session summary _(Phase 6)_

### 4.1 Startup profiles and deck extraction (Phase 3 ✅)

- A startup belongs to exactly one FOUNDER (`founder` is immutable). Every read/update/delete filters by the
  logged-in founder; another founder's startup returns **404** (no existence leak). Max 20 per founder.
- Fields: name, tagline, industry, description, problem, solution, product, target customers, market size,
  competitors, unique value proposition, business model, revenue model, pricing, traction, use of funds
  (length-limited text); current **annual** revenue, monthly expenses, funding requirement, proposed
  (post-money) valuation (**integer rupees**); profitability status; stage.
- `profileStatus` (`INCOMPLETE`/`COMPLETE`) and `missingFields` are computed by the server. Required to pitch:
  name, industry, description, problem, solution, target customers, business model, revenue model, funding
  requirement, valuation, stage. Funding may not exceed valuation. Implied equity is computed by `dealMath.ts`
  and returned as integer basis points in `derived.impliedEquityBasisPoints`.
- Saving requires `confirmed: true`, so an AI draft can never become a startup without a founder action.
- Edits use optimistic concurrency on `updatedAt` (conflicting concurrent write → **409 `EDIT_CONFLICT`**).

**Deck pipeline** (`POST /api/pitch-decks`):

1. multer in-memory upload (no disk writes): `.pdf` + `application/pdf` + `%PDF-` signature, ≤ 15 MB.
2. pdf.js text extraction (no fonts, no XFA, no scripts), ≤ 100 pages, ≤ 60 000 characters (truncation flagged),
   30 s timeout. Encrypted/malformed PDFs → 422 with a specific code.
3. Under 30 meaningful characters → `NO_TEXT` (likely scanned); Gemini is **not** called.
4. Otherwise Gemini returns JSON validated by a strict Zod schema (one retry). Each field carries
   `status` explicit/inferred/missing, confidence, page numbers and a short evidence quote.
5. The server **verifies** the draft against the deck text: claimed "explicit" values whose evidence isn't
   in the deck are downgraded to inferred; money is kept only if explicit, evidenced and in INR, and is
   converted to rupees by `dealMath.toRupees` (never by the model). Non-INR amounts become warnings.
6. The draft is stored for 24 h (TTL index) as a `PitchDeckExtraction` owned by the founder. Raw deck text,
   prompts and token usage are never returned to the browser. A draft can be used for one startup only
   (atomic claim; reuse → **409 `EXTRACTION_ALREADY_USED`**).
7. AI failures (`AI_NOT_CONFIGURED`, `AI_RATE_LIMITED`, `AI_TIMEOUT`, `AI_AUTH`, `AI_INVALID_RESPONSE`,
   `AI_ERROR`) are stored as status `AI_FAILED`; the founder fills the form manually with the deck attached.

## 5. Pitch rounds

| Round | Theme                   | Topics                                                            |
| ----- | ----------------------- | ----------------------------------------------------------------- |
| 1     | Business Understanding  | Problem, target customers, differentiation, market opportunity    |
| 2     | Financial Understanding | Revenue model, pricing, costs, profitability, valuation, ask      |
| 3     | Challenge Round         | Competitors, scalability, risks, sustainability, tough challenges |

Rules (server-enforced, configurable):

- `maxQuestionsPerInvestor` default **3**.
- `maxTotalQuestions` default **10**.
- Next speaker = random eligible investor, **without replacement within a round**.
- Exactly one active question at a time; founder must answer before the next question is generated.
- UI shows current round and `questionsAsked / maxTotalQuestions`.

### 5.1 Implementation (Phase 4 ✅)

- Round quotas are **4 / 3 / 3** (sum = 10). Because an investor asks at most once per round, nobody can exceed 3.
- `server/src/pitch/investorSelection.ts` (pure): it picks the round and the speaker, and rounds only move forward.
  Gemini never controls progression or money.
- `PitchSession` (MongoDB): founder, startup, a frozen profile snapshot, status `IN_PROGRESS` or `COMPLETED`,
  and the turns (question, answer, private evaluation). Each turn also has private per-investor interest,
  a `version` counter and token usage.
  - A unique partial index allows one unfinished session per startup, so starting again resumes it.
  - Every state change is a conditional update on `version`. A race returns **409 `SESSION_CONFLICT`**.
- Gemini calls (each validated with Zod, with one retry):
  - The **question** call returns `{question, topic}`.
  - The **private evaluation** call returns `{score 1-10, strengths, concerns, interestChange -2..2, note}`.
  - Each call carries one persona. Founder-written text is wrapped in random-token delimiters as untrusted data.
- A failed evaluation doesn't block the pitch: the answer is saved and marked `FAILED`. A failed question
  leaves the state unchanged and returns `AI_RATE_LIMITED` (429), `AI_TIMEOUT` (504), `AI_ERROR` (502) or
  `AI_UNAVAILABLE` (503).
- `server/src/lib/publicPitch.ts` is the only serializer. It never includes evaluations, interest, the
  snapshot or usage.

## 6. Deals _(Phase 5 ✅)_

Supported structures: equity, debt, royalty, mixed, counteroffers. Joint offers and withdrawal are **not** built (documented limitation).

- All money is **integer rupees**; AI cost tracking is **integer paise**.
- `server/src/services/dealMath.ts` is the single source of truth for every financial number.
- Offer state changes are atomic (conditional Mongo updates); conflicting updates return **409**.

### 6.1 Implementation (Phase 5 ✅)

- After the pitch is COMPLETED, `POST /api/offers/generate` asks each investor (one persona per call) to
  decide. Gemini returns `OFFER`/`PASS` and proposed terms; the server gates (no answers or average score < 4
  → pass), validates the terms (`deals/validateTerms.ts` + `dealMath.ts`), and retries once with feedback
  before turning an invalid proposal into a pass. One offer per investor per pitch (unique index).
- Rules: amount 25%–100% of the ask and within the investor's private budget; equity 1–49%; interest 1–36%;
  royalty 1–20%, capped at 150% of the investment; debt term 6–120 months, royalty term 12–120; mixed parts ≥ 10%.
- Counters: the founder changes the numbers of an open offer (same deal type, max 2). The server validates,
  auto-rejects anything over the investor's budget without an AI call, otherwise Gemini accepts or rejects.
- One deal per pitch: `PitchSession.dealOfferId` is claimed atomically, the offer moves OPEN→ACCEPTED with a
  version check, and the other open offers become CLOSED.
- Responses (`lib/publicOffer.ts`) never include budgets, private evaluations or usage.

## 7. AI architecture _(Phase 3–5 ✅)_

- Gemini is called **only** from the backend; the key never leaves the server.
- One persona per call; each investor has its own prompt configuration.
- Every Gemini response is JSON and validated with Zod before use; invalid output is rejected/retried.
- An orchestrator controls selection, question generation, evaluation, offers, negotiation, completion.
- Deck text is wrapped and labelled as untrusted; prompts instruct the model to ignore embedded instructions.
- Founder-facing pitch JSON is serialized by `server/src/lib/publicPitch.ts`.

## 8. API conventions

Success:

```json
{ "success": true, "data": {}, "message": "OK" }
```

Error:

```json
{ "success": false, "error": { "code": "NOT_FOUND", "message": "Route not found", "details": null } }
```

## 9. API routes

| Method | Path                                    | Auth      | Status     | Description                                        |
| ------ | --------------------------------------- | --------- | ---------- | -------------------------------------------------- |
| GET    | `/api/health`                           | none      | ✅ Phase 1 | `status` ok/degraded + `database` connection state |
| POST   | `/api/auth/register`                    | none      | ✅ Phase 2 | Create FOUNDER account, start session (201)        |
| POST   | `/api/auth/login`                       | none      | ✅ Phase 2 | Start session (200)                                |
| GET    | `/api/auth/me`                          | logged in | ✅ Phase 2 | Current user                                       |
| POST   | `/api/auth/logout`                      | none      | ✅ Phase 2 | Clear cookie, revoke sessions (idempotent)         |
| GET    | `/api/admin/users`                      | ADMIN     | ✅ Phase 2 | Paginated user list                                |
| POST   | `/api/startups`                         | FOUNDER   | ✅ Phase 3 | Save a reviewed profile (`confirmed: true`) → 201  |
| GET    | `/api/startups/me`                      | FOUNDER   | ✅ Phase 3 | Own startups, newest first                         |
| GET    | `/api/startups/:id`                     | FOUNDER   | ✅ Phase 3 | Own startup (404 if not yours)                     |
| PATCH  | `/api/startups/:id`                     | FOUNDER   | ✅ Phase 3 | Partial update (409 on concurrent edit)            |
| DELETE | `/api/startups/:id`                     | FOUNDER   | ✅ Phase 3 | Delete own startup                                 |
| POST   | `/api/pitch-decks`                      | FOUNDER   | ✅ Phase 3 | Multipart `deck` PDF → extraction draft (201)      |
| GET    | `/api/pitch-decks/:id`                  | FOUNDER   | ✅ Phase 3 | Own extraction draft (404 if not yours)            |
| POST   | `/api/pitch-sessions`                   | FOUNDER   | ✅ Phase 4 | Start (201) or resume (200) a pitch                |
| GET    | `/api/pitch-sessions`                   | FOUNDER   | ✅ Phase 4 | Own sessions (`?startupId=` filter)                |
| GET    | `/api/pitch-sessions/:id`               | FOUNDER   | ✅ Phase 4 | Public session state + transcript                  |
| POST   | `/api/pitch-sessions/:id/next-question` | FOUNDER   | ✅ Phase 4 | Server picks investor; AI words question           |
| POST   | `/api/pitch-sessions/:id/answers`       | FOUNDER   | ✅ Phase 4 | Answer open question; private evaluation           |
| POST   | `/api/pitch-sessions/:id/complete`      | FOUNDER   | ✅ Phase 4 | End early                                          |

Error codes: `VALIDATION_ERROR` 400 · `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN`,
`TOKEN_EXPIRED` 401 · `FORBIDDEN`, `ROLE_ASSIGNMENT_FORBIDDEN`, `ACCOUNT_SUSPENDED` 403 · `NOT_FOUND` 404 ·
`EMAIL_TAKEN` 409 · `TOO_MANY_REQUESTS` 429 · `INTERNAL_ERROR` 500 · `DATABASE_UNAVAILABLE` 503.

Phase 3: `NO_FILE`, `EMPTY_FILE`, `UPLOAD_ERROR` 400 · `STARTUP_NOT_FOUND`, `EXTRACTION_NOT_FOUND` 404 ·
`EDIT_CONFLICT`, `EXTRACTION_ALREADY_USED` 409 · `FILE_TOO_LARGE` 413 · `UNSUPPORTED_FILE_TYPE`,
`INVALID_PDF_SIGNATURE` 415 · `STARTUP_LIMIT_REACHED`, `PDF_ENCRYPTED`, `PDF_MALFORMED`, `PDF_UNREADABLE`,
`PDF_TOO_MANY_PAGES`, `PDF_TIMEOUT` 422 · `TOO_MANY_UPLOADS` 429 (10 decks/hour per founder).

Phase 4: `SESSION_NOT_FOUND` 404 · `SESSION_CONFLICT`, `SESSION_COMPLETED`, `NOT_CURRENT_QUESTION` 409 ·
`PROFILE_INCOMPLETE` 422 · `AI_RATE_LIMITED`, `TOO_MANY_REQUESTS` 429 (120 AI actions/hour per founder) ·
`AI_ERROR` 502 · `AI_UNAVAILABLE` 503 · `AI_TIMEOUT` 504.

Phase 5 routes: `GET /api/offers?sessionId=`, `POST /api/offers/generate`, `POST /api/offers/:id/accept`,
`POST /api/offers/:id/reject`, `POST /api/offers/:id/counter` (all FOUNDER, ownership-checked; generate and
counter share the AI rate limit).

Phase 5: `OFFER_NOT_FOUND` 404 · `SESSION_NOT_COMPLETED`, `STARTUP_UNAVAILABLE`, `OFFER_NOT_OPEN`,
`OFFER_CONFLICT`, `DEAL_ALREADY_CLOSED`, `COUNTER_LIMIT_REACHED`, `DUPLICATE_COUNTER` 409 · AI errors as in Phase 4.

## 10. Non-functional requirements

- Strict TypeScript, ESLint, Prettier, Vitest.
- Responsive down to 360px without horizontal scrolling.
- Every data screen: loading, empty, error, success states.
- Uploads: PDF only, ≤ 15 MB, validated by MIME type and magic bytes.
