# Contributing

Thanks for helping improve Shark Tank Arena. Keep changes focused, reviewable, and consistent with the
project's security and product constraints.

## Before changing code

1. Read [`README.md`](README.md) for setup, scripts, and product behavior.
2. Check [`SPEC.md`](SPEC.md) for API and domain requirements.
3. Follow [`DESIGN.md`](DESIGN.md) for UI tokens and accessibility.
4. Follow [`rules.md`](rules.md) for architecture, validation, security, and testing requirements.

For local prerequisites and environment configuration, use the setup instructions in the README. Keep
secrets in the ignored root `.env` file; never add real credentials to source, documentation, tests, or
`.env.example`.

## Implementation guidelines

- Make one focused change at a time and preserve existing behavior unless the change intentionally updates it.
- Keep API validation and business rules on the server. The client is not an authorization boundary.
- Treat AI output and uploaded deck contents as untrusted. Validate model output before using it.
- Use the existing public serializers for founder-facing data; private investor evaluations must stay private.
- Keep all deal and valuation arithmetic in `server/src/services/dealMath.ts`.
- Use existing design tokens, keyboard-accessible controls, visible focus states, and appropriate loading,
  empty, error, and success states.
- Add or update focused tests for changed behavior. Update documentation when behavior or setup changes.
- Add comments only when they clarify non-obvious intent; prefer clear names and structure.

## Validate changes

Run commands from the repository root:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

Or run the full sequence with:

```bash
npm run check
```

If a command cannot run because a required local service or dependency is unavailable, report that explicitly
instead of claiming the change passed. Do not configure tests to use a real Gemini key or a non-test database.

## Commit and pull request

- Use clear Conventional Commit messages, such as `docs: explain API architecture` or
  `fix: handle expired pitch sessions`.
- Keep commits coherent and meaningful; do not split one change into artificial commits to reach a target
  count.
- Summarize the behavior changed, list the validation commands and their results, and note any limitations.
- Do not push or publish changes without the repository owner's authorization.
