# Changelog

All notable milestones implemented in Shark Tank Arena up to the current repository state.

## [0.1.0] — MVP (Phases 1–5)

### Phase 1 — Foundation (`7c5812b`)

- Initialized npm workspaces (`client` React + Vite + TypeScript + Tailwind v4, `server` Express + TypeScript).
- Configured `DESIGN.md` §10 color, typography, shadow, and motion tokens in `client/src/index.css`.
- Built landing page (`Hero`, `InvestorsSection`, `HowItWorksSection`, `SiteHeader`, `SiteFooter`, `ApiStatusBadge`) showcasing the five original fictional investors.
- Added `GET /api/health`, standard API response envelopes, `404` and error-handling middleware, and Zod-validated env config.

### Phase 2 — Database & Authentication (`a7c8ddb`)

- Added Mongoose connection management with retry logic, credential redaction (`redact.ts`), and honest `ok`/`degraded` health reporting.
- Added `User` model (`FOUNDER`, `HOST`, `ADMIN` roles; `ACTIVE`/`SUSPENDED` status; `tokenVersion` revocation).
- Implemented `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/admin/users`, and `user:set-role` CLI.

### Phase 3 — Startup Profiles & PDF Deck Extraction (`c316674`)

- Implemented founder-owned `Startup` model and `/api/startups` CRUD API with optimistic concurrency (`409 EDIT_CONFLICT`).
- Implemented memory-only PDF upload validation (`multer`, `%PDF-` signature, 15 MB / 100 pages) and `pdfjs-dist` text extraction.
- Added Gemini structured extraction (`deckExtraction.ts`), random-nonce untrusted-block fencing, server-side evidence verification (`verifyExtraction.ts`), and 24-hour single-use `PitchDeckExtraction` drafts.
- Added client dashboard, startup creation (manual or deck upload), editable review form with source badges, confirmation step, and edit/delete flows.

### Phase 4 — AI Investor Pitch Engine (`42b3a8b`)

- Added five server-only fictional investor personas (`investorPersonas.ts`) and 3-round / 10-question speaker selection (`4/3/3` quotas).
- Implemented `PitchSession` model with `version`-guarded atomic updates, resume support, and private per-turn evaluations.
- Added `/api/pitch-sessions` endpoints and the `PitchRoomPage` UI with active investor highlight, progress bar, answer validation, and collapsible transcript.

### Phase 5 — Offers & Negotiation (`e52576b`)

- Added `Offer` model and `/api/offers` endpoints supporting `EQUITY`, `DEBT`, `ROYALTY`, and `MIXED` structures.
- Expanded `dealMath.ts` as the single source of truth for implied valuation, debt repayment, and 150% royalty caps.
- Implemented counteroffer negotiation (up to 2 per offer, budget-checked on server) and atomic single-deal acceptance (`PitchSession.dealOfferId`).
- Added `OffersPage`, `OfferCard`, `CounterForm`, `TermsSummary`, and `DealSummary` client components.

### Documentation & Reliability Polish (`de92d05` – `7712e95`)

- Added transient 5xx retry handling in `geminiClient.ts` (`19fabc1`) and varied demo questions in `investorLlm.ts` (`9ba784f`).
- Added `TEAM.md`, `ARCHITECTURE.md`, and `CONTRIBUTING.md`.
