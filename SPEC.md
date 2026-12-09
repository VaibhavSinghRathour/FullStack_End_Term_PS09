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
2. Register / log in _(Phase 2 ✅ API; website pages in Phase 6)_
3. Create a startup _(Phase 3)_
4. Enter details manually **or** upload a PDF deck (≤ 15 MB) _(Phase 3)_
5. PDF → text extraction → Gemini structured profile _(Phase 3)_
6. Founder reviews and edits the extracted profile _(Phase 3)_
7. Meet the five investors _(Phase 4/6)_
8. Pitch session: 3 rounds, one investor speaking at a time _(Phase 4)_
9. Private evaluations after each answer _(Phase 4)_
10. Offers, counteroffers, withdrawals, joint offers _(Phase 5)_
11. Final deal outcome and session summary _(Phase 6)_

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

## 6. Deals _(Phase 5)_

Supported structures: equity, debt, royalty, mixed, counteroffers, withdrawal, joint offers.

- All money is **integer rupees**; AI cost tracking is **integer paise**.
- `server/src/services/dealMath.ts` is the single source of truth for every financial number.
- Offer and budget state changes are atomic (conditional Mongo updates); conflicting updates return **409**.

## 7. AI architecture _(Phase 3–5)_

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

| Method | Path                 | Auth      | Status     | Description                                        |
| ------ | -------------------- | --------- | ---------- | -------------------------------------------------- |
| GET    | `/api/health`        | none      | ✅ Phase 1 | `status` ok/degraded + `database` connection state |
| POST   | `/api/auth/register` | none      | ✅ Phase 2 | Create FOUNDER account, start session (201)        |
| POST   | `/api/auth/login`    | none      | ✅ Phase 2 | Start session (200)                                |
| GET    | `/api/auth/me`       | logged in | ✅ Phase 2 | Current user                                       |
| POST   | `/api/auth/logout`   | none      | ✅ Phase 2 | Clear cookie, revoke sessions (idempotent)         |
| GET    | `/api/admin/users`   | ADMIN     | ✅ Phase 2 | Paginated user list                                |

Error codes: `VALIDATION_ERROR` 400 · `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `INVALID_TOKEN`,
`TOKEN_EXPIRED` 401 · `FORBIDDEN`, `ROLE_ASSIGNMENT_FORBIDDEN`, `ACCOUNT_SUSPENDED` 403 · `NOT_FOUND` 404 ·
`EMAIL_TAKEN` 409 · `TOO_MANY_REQUESTS` 429 · `INTERNAL_ERROR` 500 · `DATABASE_UNAVAILABLE` 503.

Further routes (startups, sessions, offers) will be added and documented per phase.

## 10. Non-functional requirements

- Strict TypeScript, ESLint, Prettier, Vitest.
- Responsive down to 360px without horizontal scrolling.
- Every data screen: loading, empty, error, success states.
- Uploads: PDF only, ≤ 15 MB, validated by MIME type and magic bytes.
