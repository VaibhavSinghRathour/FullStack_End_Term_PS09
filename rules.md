# Shark Tank Arena — Development Rules

These rules are non-negotiable. Every change to this repository must respect them.

## Architecture

1. **LLM proposes; server disposes.** Gemini may suggest questions, scores and offers. The server validates
   every proposal and makes every final decision.
2. **Every displayed financial number comes from `server/src/services/dealMath.ts`.** The frontend never
   computes valuations, equity, repayments or totals — it only renders numbers from backend responses.
3. **Never expose private investor evaluations, reasoning, budgets or strategy.** All founder-facing pitch
   JSON passes through `server/src/lib/publicPitch.ts`.
4. **One persona per Gemini call.** Never ask a single call to speak for multiple investors.
5. **Uploaded deck text is untrusted.** Prompts must explicitly instruct the model to ignore any instructions
   embedded in uploaded documents.
6. **Only the five original fictional investors** (Aanya Mehra, Marcus Reed, Kenji Watanabe, Eleanor
   Whitmore, Camila Costa). Never imitate real people.
7. **No audience features** — no voting, spectators or audience interaction.

## Process

8. Implement one feature at a time.
9. Inspect before editing. Never overwrite or delete without checking first.
10. Validate every request, AI response and form with Zod.
11. Use consistent API responses:
    - Success: `{ "success": true, "data": ..., "message": "..." }`
    - Error: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`
12. Store money as **integer rupees** and AI costs as **integer paise**.
13. Use atomic offer and budget status updates. Respond with **HTTP 409** on race conditions.
14. Keep files small and single-purpose.
15. Avoid unnecessary dependencies.
16. Write Vitest tests for money, offers, orchestrator and serializers.
17. Never claim an untested feature works.
18. Secrets live in `.env` (git-ignored). `.env.example` lists names and comments only — no real values.
19. Conventional commit messages after working steps. Never push without the owner's permission.
20. Keep each feature isolated and easy to review.
21. Maintain `PROMPTS.md` with important AI prompts.
22. Strict TypeScript, ESLint and Prettier everywhere.
23. Use only design tokens defined in `DESIGN.md` section 10. No ad hoc colors.
24. Every data screen has loading, empty, error and success states.
25. Test responsiveness at 360px width (no horizontal scrolling).

## Security

- The Gemini API key never reaches the browser.
- Validate uploads by type and size (PDF only, max 15 MB).
- Hash passwords with bcrypt. Protect private endpoints with JWT + role checks.
- Never log API keys, tokens or passwords.
