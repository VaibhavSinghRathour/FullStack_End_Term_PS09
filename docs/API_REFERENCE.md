# API Reference

All Shark Tank Arena HTTP routes live under `/api/*` and are assembled in [`server/src/app.ts`](../server/src/app.ts).

## Response Envelopes

Every endpoint returns one of two JSON envelopes defined in [`server/src/lib/apiResponse.ts`](../server/src/lib/apiResponse.ts):

### Success

```json
{
  "success": true,
  "data": {},
  "message": "OK"
}
```

### Error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are invalid",
    "details": [{ "field": "name", "message": "Startup name must be at least 2 characters" }]
  }
}
```

Unknown routes fall through to `notFound` (`404 NOT_FOUND`), and malformed JSON payloads return `400 INVALID_JSON`.

---

## Authentication & Sessions

Session tokens are signed HS256 JWTs stored in the `httpOnly`, `SameSite=Strict` cookie `sta_session` (`Secure` in production). Every authenticated request reloads the user from MongoDB and verifies `tokenVersion` and `status === 'ACTIVE'`.

| Method | Path                 | Auth      | Rate Limit  | Description                                         |
| ------ | -------------------- | --------- | ----------- | --------------------------------------------------- |
| `GET`  | `/api/health`        | Public    | None        | Returns API health, DB status, uptime, timestamp    |
| `POST` | `/api/auth/register` | Public    | 20 / 15 min | Creates a `FOUNDER` user (`201`) and sets cookie    |
| `POST` | `/api/auth/login`    | Public    | 20 / 15 min | Authenticates credentials (`200`) and sets cookie   |
| `GET`  | `/api/auth/me`       | Logged in | None        | Returns the current `PublicUser`                    |
| `POST` | `/api/auth/logout`   | Public    | None        | Clears cookie and increments `tokenVersion`         |
| `GET`  | `/api/admin/users`   | `ADMIN`   | None        | Paginated user list (`?page=1&limit=25`, max `100`) |

### Auth Validation Rules

- **`fullName`**: trimmed string, `2`–`80` characters.
- **`email`**: trimmed, lowercased, valid email, max `254` characters.
- **`password` (register)**: `8`–`72` characters (max 72 UTF-8 bytes), at least one ASCII letter and one digit.
- **Role guard on `/api/auth/register`**: supplying a `role` field in the body returns `403 ROLE_ASSIGNMENT_FORBIDDEN`. Unknown keys are rejected by `z.strictObject` (`400 VALIDATION_ERROR`).

---

## Startups

All `/api/startups` routes require authentication and `role === 'FOUNDER'`. Every lookup scopes by `founder: req.authUser.id`; accessing another founder's ID returns `404 STARTUP_NOT_FOUND`.

| Method   | Path                | Success | Description                                                 |
| -------- | ------------------- | ------- | ----------------------------------------------------------- |
| `POST`   | `/api/startups`     | `201`   | Saves a reviewed profile (`confirmed: true` required)       |
| `GET`    | `/api/startups/me`  | `200`   | Lists the founder's startups, newest first (max `20`)       |
| `GET`    | `/api/startups/:id` | `200`   | Returns one startup owned by the founder                    |
| `PATCH`  | `/api/startups/:id` | `200`   | Partial update (`""` or `null` clears optional text fields) |
| `DELETE` | `/api/startups/:id` | `200`   | Permanently deletes a startup owned by the founder          |

### Startup Constraints & Conflicts

- **Limit:** `MAX_STARTUPS_PER_FOUNDER = 20` (`422 STARTUP_LIMIT_REACHED`).
- **Funding vs. valuation:** `fundingRequirementRupees` cannot exceed `proposedValuationRupees` (`400 VALIDATION_ERROR`).
- **Optimistic concurrency:** `PATCH /api/startups/:id` checks `updatedAt`; concurrent updates return `409 EDIT_CONFLICT`.
- **Deck claim:** Passing `deckExtractionId` atomically marks the 24-hour `PitchDeckExtraction` draft as consumed; reusing or passing an expired draft returns `409 EXTRACTION_ALREADY_USED`.

---

## Pitch Decks

All `/api/pitch-decks` routes require `FOUNDER` role and a connected database.

| Method | Path                   | Rate Limit | Success | Description                                                     |
| ------ | ---------------------- | ---------- | ------- | --------------------------------------------------------------- |
| `POST` | `/api/pitch-decks`     | 10 / hour  | `201`   | Parses multipart field `deck` (`.pdf`) into an extraction draft |
| `GET`  | `/api/pitch-decks/:id` | None       | `200`   | Returns an existing extraction draft owned by the founder       |

### Upload Error Codes

- `400 NO_FILE` / `400 EMPTY_FILE` / `400 UPLOAD_ERROR`
- `413 FILE_TOO_LARGE` (exceeds `15 MB`)
- `415 UNSUPPORTED_FILE_TYPE` / `415 INVALID_PDF_SIGNATURE` (must be `application/pdf` with `%PDF-` header)
- `422 PDF_ENCRYPTED` / `422 PDF_MALFORMED` / `422 PDF_UNREADABLE` / `422 PDF_TOO_MANY_PAGES` (max `100` pages) / `422 PDF_TIMEOUT`
- `429 TOO_MANY_UPLOADS`

---

## Pitch Sessions

All `/api/pitch-sessions` routes require `FOUNDER` role. AI-backed endpoints (`next-question` and `answers`) share the `120` actions/hour rate limit.

| Method | Path                                    | Success     | Description                                                     |
| ------ | --------------------------------------- | ----------- | --------------------------------------------------------------- |
| `POST` | `/api/pitch-sessions`                   | `201`/`200` | `{ startupId }`: starts a pitch (`201`) or resumes open (`200`) |
| `GET`  | `/api/pitch-sessions`                   | `200`       | Lists own sessions (optional `?startupId=` filter, max `20`)    |
| `GET`  | `/api/pitch-sessions/:id`               | `200`       | Returns session state, active question, and transcript          |
| `POST` | `/api/pitch-sessions/:id/next-question` | `200`       | Picks next eligible investor and generates a question           |
| `POST` | `/api/pitch-sessions/:id/answers`       | `200`       | `{ turnId, answer }`: saves answer and runs private evaluation  |
| `POST` | `/api/pitch-sessions/:id/complete`      | `200`       | Marks an in-progress session completed (`FOUNDER_ENDED`)        |

### Pitch Session Error Codes

- `404 SESSION_NOT_FOUND`
- `409 SESSION_CONFLICT` (version mismatch on concurrent mutation)
- `409 SESSION_COMPLETED` (session already finished)
- `409 NOT_CURRENT_QUESTION` (`turnId` does not match open question)
- `422 PROFILE_INCOMPLETE` (startup missing required pitch fields)
- `429 AI_RATE_LIMITED` / `429 TOO_MANY_REQUESTS`
- `502 AI_ERROR` / `503 AI_UNAVAILABLE` / `504 AI_TIMEOUT`

---

## Offers & Negotiation

All `/api/offers` routes require `FOUNDER` role. `POST /api/offers/generate` and `POST /api/offers/:id/counter` share the AI rate limit (`120` actions/hour).

| Method | Path                      | Success | Description                                                         |
| ------ | ------------------------- | ------- | ------------------------------------------------------------------- |
| `GET`  | `/api/offers?sessionId=`  | `200`   | Returns negotiation state, offers (with counters), and final deal   |
| `POST` | `/api/offers/generate`    | `200`   | `{ sessionId }`: asks missing investors independently to offer/pass |
| `POST` | `/api/offers/:id/accept`  | `200`   | Accepts an `OPEN` offer, claims `dealOfferId`, closes other offers  |
| `POST` | `/api/offers/:id/reject`  | `200`   | Moves an `OPEN` offer to `REJECTED`                                 |
| `POST` | `/api/offers/:id/counter` | `200`   | Submits counteroffer numbers keeping the offer's `type` (max `2`)   |

### Offer Error Codes

- `404 OFFER_NOT_FOUND`
- `409 SESSION_NOT_COMPLETED` / `409 STARTUP_UNAVAILABLE`
- `409 OFFER_NOT_OPEN` / `409 OFFER_CONFLICT`
- `409 DEAL_ALREADY_CLOSED` (another offer already claimed `PitchSession.dealOfferId`)
- `409 COUNTER_LIMIT_REACHED` (`MAX_COUNTERS_PER_OFFER = 2`)
- `409 DUPLICATE_COUNTER` (exact terms already proposed)
