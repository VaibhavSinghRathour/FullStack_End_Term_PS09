# Developer Guide

This guide covers local setup, environment configuration, workspace commands, and common troubleshooting steps for Shark Tank Arena.

## 1. Prerequisites

- **Node.js:** `20.12+` required by root `package.json`; **`22.22+` or `24.x`** recommended for running client Vitest (`jsdom@31.0.1` / `react-router@8.5.3` / `undici@8.14.1`).
- **npm:** `10+`.
- **MongoDB:** Local MongoDB (`127.0.0.1:27017`) or a MongoDB Atlas cluster.
- **Gemini API Key (optional):** Required only to generate live pitch questions, evaluations, offers, and AI deck drafts.

## 2. Environment Setup

Copy `.env.example` to `.env` at the repository root (`.env` is git-ignored):

```bash
cp .env.example .env
```

Key variables validated by `server/src/config/env.ts`:

- `MONGODB_URI` (**required**): MongoDB connection string. Ensure special characters in Atlas passwords are URL-encoded and your IP is whitelisted in Atlas Network Access.
- `JWT_SECRET` (**required**): Random string of at least `32` characters.
- `JWT_EXPIRES_IN` (optional, default `7d`, max `30d`): Matches `/^(\d+)([smhd])$/`.
- `CLIENT_ORIGIN` (optional, default `http://localhost:5173`): CORS allowed origin.
- `PORT` (optional, default `4000`): Express server port.
- `GEMINI_API_KEY` (optional): Server-only Google Gemini API key.
- `GEMINI_MODEL` (optional, default `gemini-3.5-flash-lite`).
- `GEMINI_TIMEOUT_MS` (optional, default `60000`, range `5000`–`180000`).

## 3. Running Locally

Start the API and client dev servers in separate terminals from the repository root:

```bash
# Terminal 1 — Express API on http://localhost:4000
npm run dev:server

# Terminal 2 — Vite React client on http://localhost:5173
npm run dev:client
```

Vite proxies `/api/*` requests to `http://localhost:4000`. If MongoDB is unreachable, `/api/health` reports `status: "degraded"` and `database: "disconnected"` (or `"connecting"`), and database-backed routes return `503 DATABASE_UNAVAILABLE` while retrying every 15 seconds.

## 4. Workspace Scripts

| Script                  | Scope         | Command                                                      |
| ----------------------- | ------------- | ------------------------------------------------------------ |
| `npm run build`         | Server+Client | `tsc -p tsconfig.build.json` + `tsc -b && vite build`        |
| `npm run typecheck`     | Server+Client | `tsc --noEmit` (server) + `tsc -b` (client)                  |
| `npm run lint`          | Server+Client | ESLint (`typescript-eslint` strictTypeChecked)               |
| `npm run test`          | Server+Client | Vitest in both workspaces                                    |
| `npm run format`        | Root          | `prettier --write .`                                         |
| `npm run format:check`  | Root          | `prettier --check .`                                         |
| `npm run check`         | All           | `format:check` → `lint` → `typecheck` → `test` → `build`     |
| `npm run user:set-role` | Server CLI    | Promotes/demotes an existing user (`FOUNDER`/`HOST`/`ADMIN`) |

## 5. Creating an Admin or Host Account

Public registration (`POST /api/auth/register`) always creates `FOUNDER` accounts. To promote an existing user:

```bash
npm run user:set-role -- --email user@example.com --role ADMIN
```

This increments `tokenVersion` on the target user so existing cookies are invalidated and the user must log in again with the updated role.

## 6. Troubleshooting

- **MongoDB binary download fails during `npm install` behind a proxy:** Run `npm ci --ignore-scripts` so `npm run build`, `lint`, and `typecheck` work without waiting on the `mongodb-memory-server` postinstall download.
- **Git `schannel: SEC_E_UNTRUSTED_ROOT` on Windows behind a proxy:** Set `git config --local http.sslBackend openssl` in the repository clone.
- **Port or `AI_UNAVAILABLE` errors:** Confirm `.env` is at the repository root and `GEMINI_API_KEY` is populated if testing live AI flows.
