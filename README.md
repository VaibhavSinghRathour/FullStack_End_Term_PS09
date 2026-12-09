# Shark Tank Arena

An AI-powered startup investment simulation. Founders pitch their startup to five **original fictional**
investors, who question them one at a time across three rounds and then make, negotiate or withdraw offers.

> **Status: MVP complete (Phases 1–6).** The founder journey works end to end: register or log in →
> dashboard → create a startup (form or PDF deck) → pitch to five AI investors over three rounds → view their
> offers → accept, reject or counter → final deal or no-deal summary. Not yet tested against real Gemini or
> Atlas, and not deployed.

## Project structure

```
Shark-Tank-Arena/
├── client/                    React + Vite + TypeScript + Tailwind (the website)
│   └── src/
│       ├── components/        Small single-purpose UI pieces
│       ├── data/              Public investor and round display data (no secrets)
│       ├── features/auth/     Auth context/provider, route guard, login/register form schemas
│       ├── features/startups/ Startup API client, form schema, form, deck upload, confirm, details
│       ├── hooks/             React hooks (e.g. API health check)
│       ├── lib/               Axios client + Zod-validated responses, API errors, display formatting
│       ├── pages/             Route-level screens (landing, login, register, dashboard, startup pages)
│       └── index.css          Design tokens (Tailwind @theme) — see DESIGN.md §10
├── server/                    Express + TypeScript (the API)
│   └── src/
│       ├── app.ts             Builds the Express app (used by tests)
│       ├── index.ts           Starts HTTP server + connects to MongoDB (with retry)
│       ├── config/            env.ts (Zod-validated env), appConfig.ts, duration.ts
│       ├── db/connection.ts   Mongoose connection, status, index creation
│       ├── models/            User, Startup, PitchDeckExtraction (24 h TTL drafts)
│       ├── auth/              Passwords (bcrypt), JWT, cookies, schemas, auth + role services
│       ├── startups/          Field limits, Zod schemas, profile status, ownership-checked service
│       ├── pdf/               Secure in-memory upload (multer) and pdf.js text extraction
│       ├── ai/                Gemini client, extraction prompt, Zod schema, server-side verification
│       ├── services/dealMath.ts  The single source of truth for money maths
│       ├── middleware/        authenticate, requireRole, requireDatabase, rate limits, errors, 404
│       ├── routes/            health, auth, admin, startups, pitch-decks
│       ├── lib/               API envelope, ApiError, validation, public serializers, redaction
│       ├── scripts/           setUserRole.ts — CLI to create admins/hosts
│       └── test/              Test helpers (in-memory MongoDB, fake config)
├── DESIGN.md  SPEC.md  PROMPTS.md  rules.md
├── .env.example               Environment variable names (no real values)
└── package.json               npm workspace root
```

## Project documentation

- [Architecture](ARCHITECTURE.md) — runtime components, domain flows, and data boundaries.
- [API reference](docs/API_REFERENCE.md) — endpoint contracts, validation rules, and error codes.
- [Data models](docs/DATA_MODELS.md) — Mongoose schemas, field constraints, and database indexes.
- [Security model](docs/SECURITY_MODEL.md) — auth lifecycle, upload hardening, prompt fences, and serializers.
- [Domain & math](docs/DOMAIN_AND_MATH.md) — `dealMath.ts` formulas, profile completeness, and pitch/offer rules.
- [UI & design tokens](docs/UI_AND_DESIGN_TOKENS.md) — client organization, theme palette, and 360 px guidelines.
- [Investor personas & prompts](docs/INVESTOR_PERSONAS_AND_PROMPTS.md) — persona profiles, round angles, and prompt rules.
- [Testing guide](docs/TESTING_GUIDE.md) — isolated server/client test setup, fakes, and pure unit test suites.
- [Developer guide](docs/DEVELOPER_GUIDE.md) — environment setup, scripts, role CLI, and troubleshooting.
- [Changelog](CHANGELOG.md) — milestone history across Phases 1–5.
- [Contributing](CONTRIBUTING.md) — implementation guidelines and validation steps.
- [Design system](DESIGN.md) — UI tokens, components, and accessibility requirements.
- [Product and API specification](SPEC.md) — roles, workflows, and endpoint contracts.
- [Development rules](rules.md) — security and engineering constraints.
- [Prompt log](PROMPTS.md) — development and runtime AI prompts.

## Requirements

- Node.js **20.12+** (developed on Node 24)
- npm 10+
- A MongoDB database: **MongoDB Atlas** (free tier works) or a local MongoDB server

## Setup

```bash
# 1. Install all dependencies (client + server) from the project root
npm install

# 2. Create your local environment file, then edit it (see below)
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

### Configure `MONGODB_URI` (required)

**MongoDB Atlas**

1. In Atlas, open your cluster → **Connect** → **Drivers** and copy the connection string.
2. Replace `<db_password>` with your database user's password. If it contains special characters,
   URL-encode them (`@` → `%40`, `#` → `%23`, `/` → `%2F`).
3. Add a database name after the host, e.g. `...mongodb.net/shark-tank-arena?retryWrites=true&w=majority`.
4. **Network Access → IP Access List → Add IP Address → "Add Current IP Address"**. Without this, Atlas
   silently drops the connection and the server logs `Could not connect to any servers in your MongoDB
Atlas cluster`.
5. Paste the full string after `MONGODB_URI=` in `.env`.

**Local MongoDB**: `MONGODB_URI=mongodb://127.0.0.1:27017/shark-tank-arena`

### Configure `JWT_SECRET` (required)

Generate a long random value and paste it after `JWT_SECRET=` in `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

If either value is missing, malformed or still contains a `<placeholder>`, the server refuses to start and
prints which variable is wrong (never its value).

### Configure `GEMINI_API_KEY` (needed for the pitch room and AI deck extraction)

1. Go to https://aistudio.google.com/apikey and choose **Create API key**.
2. Paste it after `GEMINI_API_KEY=` in `.env`. Never put it in client code, commit it, or share it.
3. Optional: set `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) and `GEMINI_TIMEOUT_MS` (default 60000).

On start the server logs `[ai] Gemini configured (model: …)` or that AI extraction is disabled. The key is
only used by the server and is never sent to the browser or logged. Every Gemini call uses your API quota:

- A deck upload makes one or two calls.
- A full pitch makes about 20 (each of the 10 questions plus a private evaluation of each answer).

Without a key, startups and PDF uploads still work (you fill in the form manually), but the pitch room
can't start.

## Running locally

Open **two terminals** in the project root:

```bash
# Terminal 1 — API on http://localhost:4000
npm run dev:server

# Terminal 2 — website on http://localhost:5173
npm run dev:client
```

Open http://localhost:5173. The footer badge shows:

- **API online** — API and database are both reachable
- **API online · database offline** — the API runs but MongoDB is unreachable (it retries every 15 s;
  database routes return `503` meanwhile — nothing pretends to work)
- **API offline** — the website cannot reach the API

In development, Vite forwards every `/api/*` request to the Express server.

## Using the website

1. **Register** at `/register` (or **Log in**). You land on your **Dashboard**.
2. **New startup**, then pick one of two routes:
   - **Upload a pitch deck**: choose a text-based PDF (max 15 MB and 100 pages). You'll see upload progress,
     then "Reading your deck…" while the server extracts the text and Gemini drafts a profile.
   - **Fill in manually**: an empty form.
3. **Review the draft.** Every field can be edited. With a deck, each field shows where its value came from:
   - **Found in deck p.N**: the server confirmed the quoted evidence is in your deck.
   - **Inferred, please check**: the AI guessed it, or its quote couldn't be verified.
   - **Not in deck**: nothing was found, so fill it in yourself if you can.

   Warnings (for example "revenue was in USD and was not converted") are listed above the form.

4. **Confirm.** A summary shows everything, with the details investors need highlighted if they're missing.
   Nothing is saved until you tick _"I've reviewed this profile"_ and press **Save startup**.
5. On the **profile page** you see the ask, the valuation and the implied equity (worked out by the server), the
   profile status, and the deck source. You can **edit** or **delete** the startup from there.

If the PDF has no readable text (for example a scanned deck), or AI is unavailable, the page says so and you
continue with the manual form. The deck stays attached.

### The pitch room

On a startup's page, choose **Enter the pitch room**. The profile must be complete; the page tells you what's
missing.

1. **Rounds:** Business Understanding (4 questions), Financial Understanding (3), and the Challenge Round (3).
   That's 10 questions in total.
2. **Who asks:** the server picks the next investor at random from those who haven't asked yet in the current
   round, so nobody asks twice in a round and nobody asks more than 3 questions overall. The AI only writes the
   question, in that investor's voice, using your profile and your earlier answers.
3. **Answering:** answer in 10–2000 characters. The investor then evaluates your answer **privately**. Scores,
   notes and investor interest are stored on the server and never sent to the browser.
4. **Progress:** the top of the room shows the current round, the question count and the five investors, with
   the one asking highlighted. The full conversation is in a collapsible transcript.
5. **Leaving:** you can leave at any time; **Resume pitch** brings you back to the open question. **End pitch
   early** finishes the session.

If Gemini is busy, times out, or the quota runs out, the room shows the reason and a **Try again** button.
Nothing is lost.

### Offers and negotiation

When the pitch is finished, choose **See investor offers**. The page asks each investor to decide
independently; this takes a few seconds and is only done once per pitch.

1. **Offers:** an investor either passes or offers one of four deal types. Amount, equity %, interest, royalty
   and term are shown with the figures the **server** calculated (implied valuation, total repayment,
   monthly installment, royalty cap). Investors who passed are listed separately.
2. **Your choices:** **Accept** or **Reject** (each asks you to confirm), or send a **counteroffer** (up to
   2 per offer). A counter keeps the offer's deal type; you change the numbers. The investor answers accept
   or reject, and you see their reply.
3. **Deal:** the first accepted offer is the deal. All other open offers close, and a summary is shown.
   If every offer is rejected or passed, the page says there is no deal.

Rules the server enforces (Gemini only proposes terms): amount between 25% of the ask and the ask; equity
1–49%; interest 1–36% a year; royalty 1–20%, capped at 150% of the investment; debt term 6–120 months;
royalty term 12–120 months; in a mixed offer each part is at least 10% of the total. Money is integer rupees
and rates are stored as basis points. Each investor has a private budget that is never sent to the browser;
a counter above it is simply rejected.

### PDF rules

- `.pdf` file with type `application/pdf` that starts with the `%PDF-` signature, **max 15 MB**,
  **max 100 pages**.
- Encrypted (password-protected), malformed and oversized PDFs are rejected with a clear message.
- Only the first 60,000 characters of text are read. Longer decks are flagged as truncated.
- **Nothing is stored on disk.** The upload is processed in memory. Only metadata (file name, size and page
  count) and the structured draft are kept. Unused drafts expire after 24 hours.
- Deck text is treated as **untrusted**. It's fenced off in the prompt with a random marker, and the model is
  told to ignore any instructions in it. Whatever the model returns is validated with Zod and re-checked by
  the server: money is only accepted if it's quoted from the deck in rupees, and the conversion is done by
  `dealMath.ts`.
- Up to 10 deck uploads per founder per hour.

## Register and log in locally

The session is an **httpOnly cookie** (`sta_session`), so with `curl` use a cookie jar (`-c` saves, `-b` sends).
Run these in Git Bash or WSL (in PowerShell use `curl.exe` and escape the JSON quotes):

```bash
# Register (always creates a FOUNDER account)
curl -c jar.txt -H "Content-Type: application/json" \
  -d '{"fullName":"Your Name","email":"you@example.com","password":"Choose-a-passw0rd"}' \
  http://localhost:4000/api/auth/register

# Log in
curl -c jar.txt -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"Choose-a-passw0rd"}' \
  http://localhost:4000/api/auth/login

# Who am I?
curl -b jar.txt http://localhost:4000/api/auth/me

# Log out (revokes the session on the server too)
curl -b jar.txt -c jar.txt -X POST http://localhost:4000/api/auth/logout
```

Passwords need 8–72 characters with at least one letter and one number. Delete `jar.txt` when finished.

### Creating the first admin (or a host)

There is **no** public way to become an admin. Register a normal account first, then — on the machine that
has the `.env` with database access — run:

```bash
npm run user:set-role -- --email you@example.com --role ADMIN    # or HOST, or FOUNDER to demote
```

The command never takes a password, never creates accounts, and signs the user out of existing sessions
so they log in again with the new role. After building, the equivalent is
`node server/dist/scripts/setUserRole.js --email ... --role ...`.

## Scripts (run from the root)

| Command                 | What it does                                                           |
| ----------------------- | ---------------------------------------------------------------------- |
| `npm run dev:server`    | Start the API with auto-reload (tsx watch)                             |
| `npm run dev:client`    | Start the Vite dev server                                              |
| `npm run build`         | Production build of server (`server/dist`) and client (`client/dist`)  |
| `npm run typecheck`     | Strict TypeScript checks for both apps                                 |
| `npm run lint`          | ESLint for both apps                                                   |
| `npm run test`          | Vitest for both apps                                                   |
| `npm run format`        | Format everything with Prettier                                        |
| `npm run check`         | Format check + lint + typecheck + test + build (run before committing) |
| `npm run user:set-role` | Change a user's role (see above)                                       |

## Environment variables

All variables live in a single `.env` at the project root (git-ignored). See `.env.example`.

| Variable            | Required | Purpose                                                               |
| ------------------- | -------- | --------------------------------------------------------------------- |
| `NODE_ENV`          | no       | `development` (default), `test` or `production`                       |
| `PORT`              | no       | API port (default 4000)                                               |
| `CLIENT_ORIGIN`     | no       | Website origin allowed by CORS (default `localhost:5173`)             |
| `MONGODB_URI`       | **yes**  | MongoDB connection string                                             |
| `JWT_SECRET`        | **yes**  | ≥ 32-character random secret for signing login tokens                 |
| `JWT_EXPIRES_IN`    | no       | Session lifetime, e.g. `12h`, `7d` (default `7d`, max `30d`)          |
| `GEMINI_API_KEY`    | no       | Google Gemini key, **server only**. Empty means AI extraction is off. |
| `GEMINI_MODEL`      | no       | Gemini model id (default `gemini-3.5-flash-lite`)                     |
| `GEMINI_TIMEOUT_MS` | no       | Per-call timeout in ms (5000–180000, default 60000)                   |

## API

All responses use one envelope:

- Success: `{ "success": true, "data": ..., "message": "..." }`
- Error: `{ "success": false, "error": { "code", "message", "details" } }`

| Method | Path                                    | Access    | Description                                                                               |
| ------ | --------------------------------------- | --------- | ----------------------------------------------------------------------------------------- |
| GET    | `/api/health`                           | public    | `status: ok/degraded`, `database: connected/connecting/disconnected`                      |
| POST   | `/api/auth/register`                    | public    | `{ fullName, email, password }` → 201, creates a FOUNDER, sets session cookie             |
| POST   | `/api/auth/login`                       | public    | `{ email, password }` → 200, sets session cookie                                          |
| GET    | `/api/auth/me`                          | logged in | Current user                                                                              |
| POST   | `/api/auth/logout`                      | public    | Clears the cookie and revokes the session server-side                                     |
| GET    | `/api/admin/users`                      | ADMIN     | Paginated user list (`?page=1&limit=25`, max 100)                                         |
| POST   | `/api/startups`                         | FOUNDER   | Save a reviewed profile. Body must include `confirmed: true`; optional `deckExtractionId` |
| GET    | `/api/startups/me`                      | FOUNDER   | Your startups, newest first                                                               |
| GET    | `/api/startups/:id`                     | FOUNDER   | One of your startups (another founder's returns 404)                                      |
| PATCH  | `/api/startups/:id`                     | FOUNDER   | Update some fields (`""` or `null` clears a field)                                        |
| DELETE | `/api/startups/:id`                     | FOUNDER   | Delete one of your startups                                                               |
| POST   | `/api/pitch-decks`                      | FOUNDER   | `multipart/form-data` field `deck` (PDF) → extraction draft (201)                         |
| GET    | `/api/pitch-decks/:id`                  | FOUNDER   | One of your extraction drafts                                                             |
| POST   | `/api/pitch-sessions`                   | FOUNDER   | `{ startupId }`. Starts a pitch (201), or resumes the unfinished one (200)                |
| GET    | `/api/pitch-sessions?startupId=`        | FOUNDER   | Your sessions (summary)                                                                   |
| GET    | `/api/pitch-sessions/:id`               | FOUNDER   | Session status, open question and transcript                                              |
| POST   | `/api/pitch-sessions/:id/next-question` | FOUNDER   | Asks the next investor's question (returns the open question if there is one)             |
| POST   | `/api/pitch-sessions/:id/answers`       | FOUNDER   | `{ turnId, answer }`. Saves the answer and runs the private evaluation                    |
| POST   | `/api/pitch-sessions/:id/complete`      | FOUNDER   | Ends the pitch early                                                                      |
| GET    | `/api/offers?sessionId=`                | FOUNDER   | The negotiation: status, offers (with counters), final deal                               |
| POST   | `/api/offers/generate`                  | FOUNDER   | `{ sessionId }`. Asks each investor to decide (idempotent; fills only missing investors)  |
| POST   | `/api/offers/:id/accept`                | FOUNDER   | Accepts the offer and closes the others (409 if not open or a deal exists)                |
| POST   | `/api/offers/:id/reject`                | FOUNDER   | Rejects the offer                                                                         |
| POST   | `/api/offers/:id/counter`               | FOUNDER   | `{ amountRupees, equityPercent?, interestRatePercent?, royaltyPercent?, termMonths?, … }` |

Common error codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` / `INVALID_CREDENTIALS` / `INVALID_TOKEN` /
`TOKEN_EXPIRED` (401), `FORBIDDEN` / `ROLE_ASSIGNMENT_FORBIDDEN` / `ACCOUNT_SUSPENDED` (403), `EMAIL_TAKEN`
(409), `TOO_MANY_REQUESTS` (429), `DATABASE_UNAVAILABLE` (503). Startup and deck error codes are listed in
[SPEC.md §9](SPEC.md#9-api-routes).

Money fields are **integer rupees**: `currentRevenueRupees` (annual), `monthlyExpensesRupees`,
`fundingRequirementRupees` and `proposedValuationRupees` (post-money). Responses include
`derived.impliedEquityBasisPoints`, computed by `dealMath.ts` (1000 means 10.00%).

## Security model

- Passwords are hashed with **bcrypt** (cost 12, via `bcryptjs`); plaintext is never stored or logged.
- Users are serialized only through `server/src/lib/publicUser.ts` — no password hash or token version
  ever leaves the server. The hash field is also excluded from queries by default.
- The JWT (HS256, signature + algorithm + expiry verified) lives in an **httpOnly, SameSite=Strict** cookie
  (`Secure` in production). It is never returned in a response body.
- Every authenticated request re-loads the user, so logout, role changes and suspensions apply instantly.
  Logout increments the user's `tokenVersion`, revoking all of that user's sessions.
- Login failures return the same message for "wrong password" and "unknown email", with equalized timing.
- Register/login are rate-limited (20 requests per 15 minutes per IP).
- Connection strings and credentials are redacted from all database error messages.
- **Data ownership**: every startup and deck draft query is filtered by the logged-in founder. Another
  founder's ids return 404, so nobody can tell whether a resource exists. Bodies are validated with
  `strictObject`, so fields such as `founder`, `profileStatus` or `pitchDeck` can't be set by the client.
- The Gemini key stays on the server. The browser never receives raw deck text, prompts or token usage.

## Testing

```bash
npm run test
```

Server tests use **mongodb-memory-server** — a throwaway MongoDB started inside the test run. Tests never
read `.env`, and the connection module refuses any non-local database while tests run, so your real data
cannot be touched. The first run downloads a MongoDB binary (~880 MB) into
`server/node_modules/.cache/mongodb-binaries` (configured in `server/package.json`).

Gemini is **mocked** in every test (`server/src/test/fakeLlm.ts`), so tests never use real API quota.

- **Server (242 tests)**:
  - Offers and negotiation (Phase 5): offer validation and maths, idempotent generation, invalid AI
    proposals, accept/reject/counter, counter limit and duplicates, concurrent accepts (one winner, the rest
    409), ownership, and that private budgets never leak.
  - Covered from Phase 2: environment, authentication and authorization.
  - Money maths (`dealMath`).
  - Startup model rules.
  - Startup CRUD:
    - `confirmed: true` is required.
    - Funding can't exceed the valuation.
    - Per-founder limit.
    - Partial updates, including clearing fields.
    - Concurrent-edit 409.
    - Cross-founder 404s.
    - Non-founder 403s.
    - Server-controlled fields are rejected.
  - PDF upload checks: type, signature, size and file name sanitising.
  - pdf.js extraction from real generated PDFs:
    - Multi-page decks.
    - Empty or scanned decks.
    - Encrypted, malformed and too-many-pages PDFs.
    - Truncation.
  - The extraction prompt: boundary nonce and neutralising fake markers.
  - Draft verification:
    - Unverifiable evidence is downgraded.
    - Non-INR money is dropped with a warning.
    - Unit conversion goes through dealMath.
    - Invalid page numbers are removed.
    - Retry, then failure.
  - The pitch-deck endpoint:
    - Success, NO_TEXT, AI not configured, rate-limited, timed-out and invalid AI output.
  - Gemini client: HTTP status and timeout mapped to error codes, with no key or URL in messages.
  - Investor selection:
    - Round quotas, and no repeat speaker within a round.
    - Max 3 questions per investor and 10 in total.
    - Rounds only move forward.
  - The pitch-session API:
    - A full 10-question pitch, where every AI call speaks as exactly one persona.
    - Resume, including concurrent starts.
    - Answer validation, including wrong or already-answered questions.
    - Concurrent question requests.
    - AI quota, timeout and invalid-output handling with retry.
    - Answers still saved when the evaluation fails.
    - No private data in responses.
    - Ownership (404), and the role check.
    - Owner-only reads.
    - Single-use claims, including a concurrent race.
    - Upload rate limit.
    - No raw text or prompts in responses.
- **Client (47 tests)**:
  - Offers page: generating and error/retry, offer cards, confirm-then-accept/reject, counteroffer form
    validation and server errors, deal and no-deal summaries, counter form helpers.
  - Landing page and API status.
  - Routing and route guards.
  - Login validation.
  - Startup form schema: money digits, funding vs valuation, length limits.
  - Payload conversion, and pre-filling from a draft.
  - Deck file checks.
  - Rupee and percentage formatting.
  - The pitch room:
    - The active investor is highlighted.
    - Answer validation and submission.
    - AI error with retry.
    - Resume and not-found.
  - The new-startup flow, both manual and from a deck:
    - Source badges.
    - Confirmation required before saving.
    - The extraction id is sent.
    - No-text fallback and upload errors.

## Known limitations

- **Verified so far with a local MongoDB and a mocked investor AI** (full journey at 360 px: register, startup
  form, edit, 10-question pitch, offers, counter, reject, accept, deal summary, logout/login). Real Gemini and
  Atlas haven't been tried: if Atlas times out, add your IP to the cluster's Network Access list.
- Logging out lands on the login page, not the home page.
- **Joint offers are not implemented.** Each offer is from one investor.
- Counters keep the offer's deal type and are limited to 2 per offer. Investors only accept or reject a counter;
  they don't counter back.
- Investor budgets are fixed per pitch. The offer explanation is free text from Gemini; a simple filter blocks
  mentions of budgets, nothing more.
- If the server crashed between claiming the deal and saving it, the pitch could be left without a deal and
  unable to accept another offer. A normal failure releases the claim.
- Real Gemini behaviour (including the default model name) and MongoDB Atlas haven't been tested here.
- Pitch quality depends on Gemini. Questions are checked for format and length, not for how good they are.
- AI usage is counted in tokens per session. It isn't converted to a cost in paise yet.
- **Scanned (image-only) decks aren't read.** There's no OCR, so the founder fills in the form manually.
- Text that pdf.js can't place on the page, and anything shown only as images or charts, is not extracted.
- AI drafts can still be wrong. The founder must review every field. Money is only pre-filled when the deck
  states it in rupees. Other currencies are reported as warnings and not converted.
- Concurrent-edit detection covers writes that overlap on the server. Two browser tabs saving one after the
  other means the last save wins, with no "someone else edited this" prompt.
- Deck metadata (file name, size and pages) is kept. The PDF itself is not, so it can't be downloaded later.
- Logout signs the user out on **all** devices (simple, safe revocation via `tokenVersion`).
- The rate limiter stores counts in memory (per server process) and uses the direct client IP. If deployed
  behind a reverse proxy, Express `trust proxy` must be configured.
- Framer Motion and Recharts are planned but won't be installed until the phase that uses them.
- npm reports that install scripts for esbuild and mongodb-memory-server were not approved (npm
  `allowScripts`). Everything works without them.

## Development rules

See [rules.md](rules.md). Highlights: the LLM proposes and the server decides; all financial numbers come
from `server/src/services/dealMath.ts`; private investor data never reaches the browser; only design tokens
from DESIGN.md §10 may be used.
