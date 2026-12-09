# Testing Guide

Shark Tank Arena uses **Vitest** across both `server` and `client` workspaces. Tests never read `.env`, never touch a production or Atlas database, and never call the real Gemini API.

## 1. Running Tests

```bash
# Run both workspaces
npm run test

# Run server tests only
npm run test -w server

# Run client tests only
npm run test -w client
```

> **Node version note:** `client` dependencies (`jsdom@31.0.1`, `react-router@8.5.3`, `undici@8.14.1`) declare Node `>=22.19.0` / `>=22.22.0` (developed on Node 24). Running `client` Vitest on older Node releases such as `22.14.0` fails inside `undici` worker startup; upgrade Node to `22.22+` or `24.x` for client test execution.

## 2. Server Test Architecture (`server/src/`)

### Isolated Database (`server/src/test/testDatabase.ts`)

- Route and model integration tests spin up an ephemeral **`mongodb-memory-server`** instance (`server/package.json` caches binaries under `node_modules/.cache/mongodb-binaries`).
- `db/connection.ts` refuses non-local URIs whenever `VITEST` is active.
- Each test suite clears collections in `beforeEach` (`await db.clear()`) and stops the in-memory MongoDB in `afterAll` (`await db.stop()`).

### Fake AI Clients (`fakeLlm.ts` & `investorLlm.ts`)

- `server/src/app.ts` exports `createApp(config, { llm })` so Supertest suites inject deterministic `LlmClient` mocks rather than invoking `@google/genai`.
- `fakeLlm.ts` and `extractionFixtures.ts` simulate deck-extraction responses, retries, timeouts, and malformed JSON.
- `investorLlm.ts` simulates investor questions (`DEMO_QUESTIONS`), private evaluations (`PRIVATE-NOTE-MARKER` / `PRIVATE-CONCERN-MARKER` so serializers can be asserted not to leak them), offer generation (`DEFAULT_OFFERS` covering `EQUITY`, `DEBT`, `ROYALTY`, `MIXED`, and `PASS`), and counteroffer replies.

### Generated PDF Fixtures (`makePdf.ts`)

- `server/src/test/makePdf.ts` constructs real in-memory PDF byte buffers for `pdf.js` extraction tests (`pdfText.test.ts`, `pdfUpload.test.ts`, `pitchDecks.test.ts`), covering multi-page decks, empty/scanned PDFs, encrypted PDFs, malformed headers, oversized page counts, and 60,000-character truncation.

### Pure Unit Test Coverage

Pure modules without database or HTTP dependencies are tested directly:

- `services/dealMath.test.ts` — rupee conversions, `BigInt` rounding, implied valuation, debt repayment, royalty caps.
- `deals/validateTerms.test.ts` — offer range bounds and mixed split rules.
- `deals/privateNotes.test.ts` — per-investor answer filtering and average score calculation.
- `deals/termsText.test.ts` — plain-text term descriptions for AI prompts.
- `pitch/investorSelection.test.ts` — round progression, quotas (`4/3/3`), and no-repeat speakers.
- `pitch/profileText.test.ts` — frozen startup profile formatting.
- `startups/profileStatus.test.ts` — `COMPLETE` vs. `INCOMPLETE` field checks.
- `ai/prompts/untrustedBlock.test.ts` — random boundary generation and fake-marker neutralization.
- `lib/publicSerializers.test.ts` — whitelist enforcement across user, startup, extraction, session, and offer serializers.
- `config/duration.test.ts` & `config/env.test.ts` — duration parsing and Zod environment validation.

## 3. Client Test Architecture (`client/src/`)

- Uses **Vitest** with **jsdom**, **@testing-library/react**, and **@testing-library/jest-dom** (`client/src/test/setup.ts`).
- Page tests (`App.test.tsx`, `NewStartupPage.test.tsx`, `PitchRoomPage.test.tsx`, `OffersPage.test.tsx`) mock feature API modules (`authApi`, `startupApi`, `pitchApi`, `offerApi`) and render inside `<MemoryRouter>` + `<AuthContext.Provider>`.
- Helper tests (`lib/format.test.ts`, `lib/api.test.ts`, `lib/apiError.test.ts`, `features/auth/authFormSchemas.test.ts`, `features/startups/startupFormSchema.test.ts`, `features/startups/deckFile.test.ts`, `features/offers/counterFields.test.ts`, `data/investors.test.ts`) verify client validation, error parsing, and display formatting without network calls.
