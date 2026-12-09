# UI Architecture & Design Tokens

The React client lives in `client/src/` and enforces strict visual, responsive, and accessibility standards defined in [`DESIGN.md`](../DESIGN.md) and [`rules.md`](../rules.md).

## 1. Directory Organization

- `client/src/pages/` — Route-level screens (`LandingPage`, `LoginPage`, `RegisterPage`, `DashboardPage`, `NewStartupPage`, `StartupPage`, `EditStartupPage`, `PitchRoomPage`, `OffersPage`, `MessagePage`).
- `client/src/features/` — Domain-sliced modules:
  - `auth/` — `AuthProvider`, `AuthContext`, `RequireFounder`, `AuthCard`, `authApi`, `authFormSchemas`.
  - `startups/` — `DeckUpload`, `StartupForm`, `ConfirmProfile`, `StartupDetails`, `FieldStatusBadge`, `StartupLoadState`, `startupApi`, `startupFields`, `startupFormSchema`, `deckFile`, `useStartup`.
  - `pitch/` — `StartPitchCard`, `InvestorPanel`, `AnswerForm`, `Transcript`, `pitchApi`, `pitchTypes`.
  - `offers/` — `OfferCard`, `CounterForm`, `TermsSummary`, `DealSummary`, `counterFields`, `offerApi`, `offerTypes`.
- `client/src/components/` — Shared layout and UI primitives (`AppShell`, `SiteHeader`, `SiteFooter`, `Hero`, `InvestorsSection`, `HowItWorksSection`, `InvestorCard`, `ButtonLink`, `ApiStatusBadge`, `Logo`, `SectionHeading`, `form/FormField`, `ui/Alert`, `ui/Button`, `ui/Spinner`, `ui/buttonClasses`).
- `client/src/data/` — Public-only catalogue data (`investors.ts`, `rounds.ts`).
- `client/src/lib/` — Axios client + Zod envelope parser (`api.ts`), error normalizer (`apiError.ts`), and display-only formatters (`format.ts`).

## 2. Design Token Enforcement

[`client/src/index.css`](../client/src/index.css) clears Tailwind's default palette with `--color-*: initial` inside `@theme`, so only approved design tokens compile:

### Surfaces & Ink

| Token      | Hex       | Intended Use                  |
| ---------- | --------- | ----------------------------- |
| `navy-950` | `#070B14` | Root page background          |
| `navy-900` | `#0B1220` | Section panels, site header   |
| `navy-800` | `#111A2E` | Card containers               |
| `navy-700` | `#1A2540` | Hover states, form inputs     |
| `navy-600` | `#26324F` | 1px dividers and card borders |
| `ink-50`   | `#F5F7FB` | Primary headings & body text  |
| `ink-300`  | `#A9B3C7` | Secondary text & descriptions |
| `ink-500`  | `#6B7690` | Muted metadata & captions     |

### Semantic & Investor Accents

- **Brand & semantic:** `gold-400` (`#F5C451`), `gold-500` (`#E0A82E`), `teal-400` (`#2DD4BF`), `coral-400` (`#F87171`), `sky-400` (`#60A5FA`).
- **Investor tokens:** `investor-aanya` (`#FB923C`), `investor-marcus` (`#818CF8`), `investor-kenji` (`#C084FC`), `investor-eleanor` (`#34D399`), `investor-camila` (`#F472B6`).

In [`client/src/components/investorAccent.ts`](../client/src/components/investorAccent.ts), full Tailwind class strings (`bg-investor-aanya`, `text-investor-aanya`, `bg-investor-aanya/15`) are listed statically rather than interpolated so Vite/Tailwind retains them in production bundles.

## 3. UI & Accessibility Standards

- **Four data states:** Every async screen (`DashboardPage`, `StartupPage`, `PitchRoomPage`, `OffersPage`) renders explicit loading (`Spinner`), empty, error (`Alert` with retry), and success states.
- **Keyboard & focus:** `:focus-visible` uses a 2px `gold-400` outline; reduced-motion users receive collapsed animation/transition durations via `@media (prefers-reduced-motion: reduce)`.
- **360px responsiveness:** Layouts avoid horizontal overflow (`overflow-x: hidden`, `min-w-0`, `break-words`) and stack action groups cleanly on narrow viewports.
- **Display formatting:** `format.ts` formats pre-computed server integers in `en-IN` INR (`₹1,23,45,678`) and basis-point strings (`10.00%`) without performing financial arithmetic on the client.
