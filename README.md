# Shark Tank Arena

An AI-powered startup investment simulation. Founders pitch their startup to five **original fictional**
investors, who question them one at a time across three rounds and then make, negotiate or withdraw offers.

> **Status: Phase 2 — database & authentication.** The landing page, API health check, MongoDB connection,
> registration/login (JWT in an httpOnly cookie) and role-based authorization work. Startups, the pitch
> engine (Gemini) and negotiation are not built yet. Login/register **pages** in the website come later —
> for now, use the API directly (see [Register and log in locally](#register-and-log-in-locally)).

## Project structure

```
Shark-Tank-Arena/
├── client/                    React + Vite + TypeScript + Tailwind (the website)
│   └── src/
│       ├── components/        Small single-purpose UI pieces
│       ├── data/              Public investor and round display data (no secrets)
│       ├── hooks/             React hooks (e.g. API health check)
│       ├── lib/api.ts         Axios client + Zod-validated responses
│       ├── pages/             Route-level screens
│       └── index.css          Design tokens (Tailwind @theme) — see DESIGN.md §10
├── server/                    Express + TypeScript (the API)
│   └── src/
│       ├── app.ts             Builds the Express app (used by tests)
│       ├── index.ts           Starts HTTP server + connects to MongoDB (with retry)
│       ├── config/            env.ts (Zod-validated env), appConfig.ts, duration.ts
│       ├── db/connection.ts   Mongoose connection, status, index creation
│       ├── models/User.ts     User model (FOUNDER / HOST / ADMIN)
│       ├── auth/              Passwords (bcrypt), JWT, cookies, schemas, auth + role services
│       ├── middleware/        authenticate, requireRole, requireDatabase, rate limit, errors, 404
│       ├── routes/            health, auth, admin
│       ├── lib/               API envelope, ApiError, validation, public user serializer, redaction
│       ├── scripts/           setUserRole.ts — CLI to create admins/hosts
│       └── test/              Test helpers (in-memory MongoDB, fake config)
├── DESIGN.md  SPEC.md  PROMPTS.md  rules.md
├── .env.example               Environment variable names (no real values)
└── package.json               npm workspace root
```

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

| Variable         | Required | Purpose                                                      |
| ---------------- | -------- | ------------------------------------------------------------ |
| `NODE_ENV`       | no       | `development` (default), `test` or `production`              |
| `PORT`           | no       | API port (default 4000)                                      |
| `CLIENT_ORIGIN`  | no       | Website origin allowed by CORS (default `localhost:5173`)    |
| `MONGODB_URI`    | **yes**  | MongoDB connection string                                    |
| `JWT_SECRET`     | **yes**  | ≥ 32-character random secret for signing login tokens        |
| `JWT_EXPIRES_IN` | no       | Session lifetime, e.g. `12h`, `7d` (default `7d`, max `30d`) |
| `GEMINI_API_KEY` | Phase 3  | Google Gemini key — **server only** (not used yet)           |
| `GEMINI_MODEL`   | Phase 3  | Gemini model id (not used yet)                               |

## API

All responses use one envelope:

- Success: `{ "success": true, "data": ..., "message": "..." }`
- Error: `{ "success": false, "error": { "code", "message", "details" } }`

| Method | Path                 | Access    | Description                                                                   |
| ------ | -------------------- | --------- | ----------------------------------------------------------------------------- |
| GET    | `/api/health`        | public    | `status: ok/degraded`, `database: connected/connecting/disconnected`          |
| POST   | `/api/auth/register` | public    | `{ fullName, email, password }` → 201, creates a FOUNDER, sets session cookie |
| POST   | `/api/auth/login`    | public    | `{ email, password }` → 200, sets session cookie                              |
| GET    | `/api/auth/me`       | logged in | Current user                                                                  |
| POST   | `/api/auth/logout`   | public    | Clears the cookie and revokes the session server-side                         |
| GET    | `/api/admin/users`   | ADMIN     | Paginated user list (`?page=1&limit=25`, max 100)                             |

Common error codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` / `INVALID_CREDENTIALS` / `INVALID_TOKEN` /
`TOKEN_EXPIRED` (401), `FORBIDDEN` / `ROLE_ASSIGNMENT_FORBIDDEN` / `ACCOUNT_SUSPENDED` (403), `EMAIL_TAKEN`
(409), `TOO_MANY_REQUESTS` (429), `DATABASE_UNAVAILABLE` (503).

## Security model (Phase 2)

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

## Testing

```bash
npm run test
```

Server tests use **mongodb-memory-server** — a throwaway MongoDB started inside the test run. Tests never
read `.env`, and the connection module refuses any non-local database while tests run, so your real data
cannot be touched. The first run downloads a MongoDB binary (~880 MB) into
`server/node_modules/.cache/mongodb-binaries` (configured in `server/package.json`).

- **Server (87 tests)**: environment validation, duration parsing, secret redaction, DB connection
  failure/success/test-guard, User model validation and indexes, password hashing, JWT (expiry, forgery,
  tampering, `alg: none`), register/login/me/logout flows, duplicate emails (incl. concurrent), role
  self-assignment attempts, suspended accounts, rate limiting, role-based authorization matrix, admin route,
  first-admin CLI logic, and a check that nothing secret is logged.
- **Client (7 tests)**: landing page and investors, API health loading/online/degraded/offline states,
  routing, Zod validation of the health response.

## Known limitations

- No website login/register pages yet — authentication is API-only in this phase.
- No startups, Gemini integration or pitch sessions yet.
- Logout signs the user out on **all** devices (simple, safe revocation via `tokenVersion`).
- The rate limiter stores counts in memory (per server process) and uses the direct client IP. If deployed
  behind a reverse proxy, Express `trust proxy` must be configured.
- Framer Motion, React Hook Form and Recharts are planned but not installed until the phase that uses them.
- npm reports that install scripts for esbuild and mongodb-memory-server were not approved (npm
  `allowScripts`). Everything works without them.

## Development rules

See [rules.md](rules.md). Highlights: the LLM proposes and the server decides; all financial numbers come
from `server/src/services/dealMath.ts`; private investor data never reaches the browser; only design tokens
from DESIGN.md §10 may be used.
