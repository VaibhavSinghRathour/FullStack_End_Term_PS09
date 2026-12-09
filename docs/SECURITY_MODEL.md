# Security Model

This document details the trust boundaries, authentication guarantees, input sanitization, and data-isolation invariants enforced by Shark Tank Arena.

## 1. Authentication & Session Lifecycle

- **Password hashing:** `server/src/auth/password.ts` hashes passwords with `bcryptjs` at cost `12` in production (`BCRYPT_ROUNDS = 12` in `server/src/config/appConfig.ts`, `4` in test config). Login failures perform a dummy hash verification (`getDummyHash`) when an email is unknown so timing does not leak account existence, and always return `401 INVALID_CREDENTIALS`.
- **JWT cookie storage:** Login and registration set an `httpOnly`, `SameSite=Strict` cookie (`sta_session`) signed with HS256 (`JWT_SECRET`, minimum 32 characters enforced by Zod in `server/src/config/env.ts`). `Secure` is enabled when `NODE_ENV === 'production'`.
- **Immediate revocation:** Every authenticated request goes through `authenticate` (`server/src/middleware/authenticate.ts`) and `findUserForSession` (`server/src/auth/authService.ts`), which reloads the user from MongoDB and verifies:
  1. `user.tokenVersion === claims.tokenVersion`
  2. `user.status === 'ACTIVE'`
- **Logout & role changes:** `POST /api/auth/logout` and `npm run user:set-role` atomically increment `tokenVersion`, invalidating every existing session for that user across all devices.

## 2. Authorization & Role Boundaries

- **Explicit role checks:** `requireRole(...roles)` (`server/src/middleware/requireRole.ts`) requires exact role membership (`FOUNDER`, `HOST`, or `ADMIN`) with no implicit role hierarchy.
- **No public privilege escalation:** `POST /api/auth/register` explicitly rejects any body containing `role` with `403 ROLE_ASSIGNMENT_FORBIDDEN`, and `registerSchema` uses `z.strictObject` to forbid unknown fields. Admins and hosts can only be promoted via the server-side CLI (`server/src/scripts/setUserRole.ts`).
- **Owner-scoped queries:** Startups, extraction drafts, pitch sessions, and offers all filter database queries by `founder: founderId` (or `owner: ownerId`). Cross-founder access returns `404` (`STARTUP_NOT_FOUND`, `EXTRACTION_NOT_FOUND`, `SESSION_NOT_FOUND`, `OFFER_NOT_FOUND`) rather than `403`, preventing resource-existence enumeration.

## 3. Public Whitelist Serializers

Private model data is never returned to the browser:

| Resource            | Serializer                           | Excluded Private Fields                                           |
| ------------------- | ------------------------------------ | ----------------------------------------------------------------- |
| User                | `server/src/lib/publicUser.ts`       | `passwordHash`, `tokenVersion`, `__v`                             |
| Startup             | `server/src/lib/publicStartup.ts`    | Internal `founder` reference                                      |
| Pitch Deck Draft    | `server/src/lib/publicExtraction.ts` | `extractedText`, `aiModel`, token `usage`, `consumedAt` internals |
| Pitch Session       | `server/src/lib/publicPitch.ts`      | `profileText`, `investorInterest`, turn `evaluation`, `aiUsage`   |
| Offer / Negotiation | `server/src/lib/publicOffer.ts`      | Investor private budgets (`INVESTOR_BUDGET_RUPEES`), `aiUsage`    |

In addition, `User` defines a Mongoose `toJSON` transform (`server/src/models/User.ts`) that deletes `passwordHash`, `tokenVersion`, and `__v` as a defense-in-depth safeguard.

## 4. Untrusted Uploads & Prompt-Injection Defense

### PDF Upload Hardening

`server/src/pdf/pdfUpload.ts` and `server/src/pdf/pdfText.ts` enforce:

- Memory-only `multer` storage (uploaded PDFs are never written to disk).
- File extension `.pdf`, MIME type `application/pdf`, and `%PDF-` magic-byte header verification.
- `15 MB` max file size, `100` max pages, `60,000` extracted character cap, and a `30 s` parse timeout.
- `pdf.js` configured without font loading, XFA, or script execution.
- Original file names are sanitized via `safeDisplayName` before saving metadata.

### LLM Boundary Fencing

- **Deck extraction & pitch prompts:** `server/src/ai/prompts/untrustedBlock.ts` generates a fresh 24-hex-character `newBoundary()` token per call and wraps founder-supplied text in `<<<LABEL_<boundary>_START>>>` … `<<<LABEL_<boundary>_END>>>`.
- **Fake marker stripping:** Before wrapping, `untrustedBlock` replaces any `<<<...>>>` sequences (up to 80 characters between brackets) with `[removed marker]` so untrusted text cannot close the delimiter early.
- **Post-AI verification:**
  - Deck extraction drafts pass through `verifyExtraction` (`server/src/ai/verifyExtraction.ts`), downgrading unverified `"explicit"` claims to `"inferred"` and allowing only INR money converted via `dealMath.toRupees`.
  - Offer proposals pass through `validateTerms` (`server/src/deals/validateTerms.ts`) and `offerDecisionSchema` (`server/src/deals/termsSchema.ts`), which rejects explanations mentioning private investor budgets or fund sizes.
  - Counteroffers above an investor's private budget (`INVESTOR_BUDGET_RUPEES`) are rejected directly on the server without calling Gemini or leaking the budget cap in error messages.

## 5. Secrets & Database Redaction

- `GEMINI_API_KEY`, `JWT_SECRET`, and `MONGODB_URI` are validated at startup in `server/src/config/env.ts` and never sent to the client or logged.
- `server/src/lib/redact.ts` strips credentials from MongoDB connection errors before logging or surfacing degraded status.
- Rate limiters (`server/src/middleware/rateLimit.ts`) cap auth attempts (`20` per 15 min per IP), deck uploads (`10` per hour per founder), and AI pitch/offer actions (`120` per hour per founder).
