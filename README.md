# Shark Tank Arena

An AI-powered startup investment simulation. Founders pitch their startup to five **original fictional**
investors, who question them one at a time across three rounds and then make, negotiate or withdraw offers.

> **Status: Phase 1 — foundation.** The landing page and API health check work. Accounts, startups, the
> pitch engine (Gemini) and negotiation are not built yet. See [SPEC.md](SPEC.md) for the roadmap.

## Project structure

```
Shark-Tank-Arena/
├── client/                 React + Vite + TypeScript + Tailwind (the website)
│   └── src/
│       ├── components/     Small single-purpose UI pieces
│       ├── data/           Public investor and round display data (no secrets)
│       ├── hooks/          React hooks (e.g. API health check)
│       ├── lib/api.ts      Axios client + Zod-validated responses
│       ├── pages/          Route-level screens
│       └── index.css       Design tokens (Tailwind @theme) — see DESIGN.md §10
├── server/                 Express + TypeScript (the API)
│   └── src/
│       ├── app.ts          Builds the Express app (used by tests)
│       ├── index.ts        Starts the HTTP server
│       ├── config/env.ts   Loads + validates environment variables (Zod)
│       ├── lib/            Standard API response helpers, ApiError
│       ├── middleware/     404 + error handler
│       └── routes/         Route handlers (health)
├── DESIGN.md  SPEC.md  PROMPTS.md  rules.md
├── .env.example            Environment variable names (no real values)
└── package.json            npm workspace root
```

## Requirements

- Node.js **20.12+** (developed on Node 24)
- npm 10+

## Setup

```bash
# 1. Install all dependencies (client + server) from the project root
npm install

# 2. Create your local environment file
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

Phase 1 runs without any credentials — the defaults in `.env.example` are enough.

## Running locally

Open **two terminals** in the project root:

```bash
# Terminal 1 — API on http://localhost:4000
npm run dev:server

# Terminal 2 — website on http://localhost:5173
npm run dev:client
```

Open http://localhost:5173. The footer badge shows **API online** when the website can reach the backend.
In development, Vite forwards every `/api/*` request to the Express server, so the browser never talks to
the API's port directly.

## Scripts (run from the root)

| Command              | What it does                                                           |
| -------------------- | ---------------------------------------------------------------------- |
| `npm run dev:server` | Start the API with auto-reload (tsx watch)                             |
| `npm run dev:client` | Start the Vite dev server                                              |
| `npm run build`      | Production build of server (`server/dist`) and client (`client/dist`)  |
| `npm run typecheck`  | Strict TypeScript checks for both apps                                 |
| `npm run lint`       | ESLint for both apps                                                   |
| `npm run test`       | Vitest for both apps                                                   |
| `npm run format`     | Format everything with Prettier                                        |
| `npm run check`      | Format check + lint + typecheck + test + build (run before committing) |

## Environment variables

All variables live in a single `.env` at the project root (git-ignored). See `.env.example`.

| Variable         | Needed from | Purpose                               |
| ---------------- | ----------- | ------------------------------------- |
| `NODE_ENV`       | Phase 1     | `development`, `test` or `production` |
| `PORT`           | Phase 1     | API port (default 4000)               |
| `CLIENT_ORIGIN`  | Phase 1     | Website origin allowed by CORS        |
| `MONGODB_URI`    | Phase 2     | MongoDB connection string             |
| `JWT_SECRET`     | Phase 2     | Secret for signing login tokens       |
| `JWT_EXPIRES_IN` | Phase 2     | Login token lifetime                  |
| `GEMINI_API_KEY` | Phase 3     | Google Gemini key — **server only**   |
| `GEMINI_MODEL`   | Phase 3     | Gemini model id                       |

## API

All responses use one envelope:

- Success: `{ "success": true, "data": ..., "message": "..." }`
- Error: `{ "success": false, "error": { "code", "message", "details" } }`

| Method | Path          | Description                       |
| ------ | ------------- | --------------------------------- |
| GET    | `/api/health` | Returns `status: "ok"` and uptime |

## Testing

```bash
npm run test
```

- **Server** (Vitest + Supertest): health endpoint envelope, CORS, hidden `X-Powered-By`, 404 envelope,
  malformed JSON → 400, environment validation.
- **Client** (Vitest + Testing Library + jsdom): landing page renders all five investors, API health
  loading/online/offline states, routing, Zod validation of the health response.

## Known limitations (Phase 1)

- No accounts, database, Gemini integration or pitch sessions yet.
- "Start your pitch" and "Log in" open a "coming soon" page.
- Framer Motion, React Hook Form and Recharts are planned but not installed until the phase that uses them.
- npm reports that esbuild's install script was not approved (npm `allowScripts`). Builds, tests and the dev
  servers work without it because the platform binary ships as an optional dependency.

## Development rules

See [rules.md](rules.md). Highlights: the LLM proposes and the server decides; all financial numbers come
from `server/src/services/dealMath.ts`; private investor data never reaches the browser; only design tokens
from DESIGN.md §10 may be used.
