# Shark Tank Arena — Product & Technical Specification

Status: **Phase 1 (foundation) implemented.** Sections marked _(planned)_ describe later phases.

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
2. Register / log in _(Phase 2)_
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

| Method | Path          | Auth | Status     | Description                 |
| ------ | ------------- | ---- | ---------- | --------------------------- |
| GET    | `/api/health` | none | ✅ Phase 1 | Liveness + service metadata |

Further routes (auth, startups, sessions, offers) will be added and documented per phase.

## 10. Non-functional requirements

- Strict TypeScript, ESLint, Prettier, Vitest.
- Responsive down to 360px without horizontal scrolling.
- Every data screen: loading, empty, error, success states.
- Uploads: PDF only, ≤ 15 MB, validated by MIME type and magic bytes.
