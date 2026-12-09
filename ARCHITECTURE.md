# Architecture

Shark Tank Arena is a TypeScript application with a React client and an Express API. MongoDB stores users,
startup profiles, pitch sessions, and offers. The API is the authority for access control, AI output
validation, and deal calculations.

## Runtime shape

```text
Browser
  └── React client (Vite)
        └── /api/* requests
              └── Express API
                    ├── MongoDB (Mongoose)
                    └── Gemini, when configured
```

In development, Vite proxies `/api/*` to the API. The Express app is assembled in
[`server/src/app.ts`](server/src/app.ts); [`server/src/index.ts`](server/src/index.ts) loads configuration,
connects to MongoDB, and starts the HTTP server. The app factory is separate so tests can exercise routes
without starting a listener.

## Client

[`client/src/App.tsx`](client/src/App.tsx) defines the routes and wraps them in the authentication provider.
Founder-only pages are protected by the route guard. The client organizes code by responsibility:

- `pages/` contains route-level screens.
- `features/auth/`, `features/startups/`, `features/pitch/`, and `features/offers/` contain feature-specific
  API clients, types, forms, and UI.
- `components/` contains shared UI and layout components.
- `lib/` contains shared API, error, and formatting helpers.

The client uses API responses for financial figures; it does not calculate valuations or deal totals.
Design tokens and accessibility requirements are documented in [`DESIGN.md`](DESIGN.md).

## API and domain flow

The API is grouped under `/api/health`, `/api/auth`, `/api/admin`, `/api/startups`, `/api/pitch-decks`,
`/api/pitch-sessions`, and `/api/offers`. Express middleware handles security headers, CORS, JSON parsing,
cookies, not-found responses, and errors. Route handlers validate requests and delegate domain operations
to services.

### Startup profiles

Founders can enter profile details manually or upload a PDF deck. The server extracts PDF text and can ask
Gemini to draft profile fields. Extracted values are checked before being returned, and the founder reviews
and confirms the profile before it is saved. Upload rules and extraction behavior are detailed in
[`README.md`](README.md) and [`SPEC.md`](SPEC.md).

### Pitch sessions

The server controls pitch progress and selects the next eligible investor. Gemini may draft a question or
evaluate an answer, but its output is validated before use. Investor evaluations are private; only the
public pitch serializer shapes data returned to the founder.

### Offers and deals

Investors' offer proposals are validated on the server. Deal figures are calculated by
[`server/src/services/dealMath.ts`](server/src/services/dealMath.ts), the single source of truth for money
maths. Offer state changes are handled by server services so conflicts can be rejected rather than silently
overwriting another action.

## Trust and data boundaries

- Gemini is optional and is called only from the server. Its key must never be exposed to the client.
- Treat uploaded deck text and all model output as untrusted input.
- Validate API requests and AI responses with the existing Zod schemas.
- Enforce ownership and role checks in the API, not only in client-side route guards.
- Return founder-facing data through the public serializers; do not expose private evaluations, investor
  strategy, or credentials.
- Keep financial calculations on the server and store monetary values as integer rupees.

See [`rules.md`](rules.md) for the repository's full non-negotiable development and security rules.

## Tests

Server tests use Vitest and an in-memory MongoDB setup; AI calls are faked so tests do not use Gemini quota.
Client tests use Vitest with Testing Library. The root `npm run check` command runs formatting checks,
linting, type checks, tests, and builds for both workspaces.
