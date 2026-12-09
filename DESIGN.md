# Shark Tank Arena — Design System

## 1. Design principles

- **Boardroom, not casino.** Calm, confident, premium. Money and decisions are serious.
- **One focal point per screen.** On the pitch screen, the active investor's question is the hero.
- **Quiet chrome, loud content.** Surfaces recede; questions, numbers and offers stand out.
- **Motion explains, never decorates.** Animations signal state changes (who is speaking, offer arrived).

## 2. Foundation

Dark navy/charcoal base with layered surfaces. Text contrast meets WCAG AA (≥ 4.5:1 for body text).

## 3. Typography

| Role    | Class                               | Use                 |
| ------- | ----------------------------------- | ------------------- |
| Display | `font-display text-4xl sm:text-6xl` | Landing hero        |
| H1      | `font-display text-3xl`             | Page titles         |
| H2      | `font-display text-xl`              | Section titles      |
| Body    | `font-sans text-base`               | Paragraphs, answers |
| Small   | `font-sans text-sm`                 | Meta, captions      |
| Numeric | `font-mono tabular-nums`            | Money, counters     |

Fonts use system stacks (no external font downloads): `--font-sans`, `--font-display`, `--font-mono`.

## 4. Spacing & layout

- Tailwind's 4px spacing scale. Page gutter `px-4 sm:px-6 lg:px-8`. Max content width `max-w-6xl`.
- Cards: `p-5 sm:p-6`, gap `gap-4 sm:gap-6`.
- Minimum supported width **360px** — no horizontal scrolling.

## 5. Surfaces & elevation

| Layer      | Token      | Use                   |
| ---------- | ---------- | --------------------- |
| Background | `navy-950` | App background        |
| Base       | `navy-900` | Sections, header      |
| Card       | `navy-800` | Cards, panels         |
| Raised     | `navy-700` | Hover, inputs         |
| Border     | `navy-600` | 1px borders, dividers |

Shadows: `shadow-card` (resting), `shadow-glow` (active investor / primary CTA focus).

## 6. Components (initial)

- **Button / primary** — `bg-gold-400 text-navy-950 hover:bg-gold-500`, `rounded-xl`, visible focus ring `ring-gold-400`.
- **Button / secondary** — `border border-navy-600 text-ink-50 hover:bg-navy-700`.
- **Card** — `bg-navy-800/70 border border-navy-600 rounded-2xl shadow-card`.
- **Investor card** — card + 3px top accent bar in the investor's accent token; active state adds `shadow-glow`.
- **Badge** — `rounded-full px-3 py-1 text-xs` with tinted background `bg-<token>/15 text-<token>`.

## 7. Motion

| Token             | Value                         | Use                             |
| ----------------- | ----------------------------- | ------------------------------- |
| `--ease-out-soft` | `cubic-bezier(0.22,1,0.36,1)` | Entrances                       |
| Durations         | 150ms / 250ms / 400ms         | Hover / state change / entrance |

Respect `prefers-reduced-motion`: disable non-essential animation.

## 8. States (every data screen)

Loading (skeleton or spinner + label), Empty (explanation + next action), Error (message + retry),
Success (content).

## 9. Accessibility

- All interactive elements keyboard-reachable with visible focus rings.
- Color is never the only signal (pair with icon/text).
- Emoji flags have `aria-label`s or adjacent text.

## 10. Design tokens (the ONLY allowed colors)

Defined in `client/src/index.css` under `@theme`. Tailwind's default palette is **disabled**
(`--color-*: initial`), so only these tokens compile. Opacity modifiers (e.g. `bg-gold-400/15`) are allowed.

### Neutrals

| Token      | Hex       |
| ---------- | --------- |
| `navy-950` | `#070B14` |
| `navy-900` | `#0B1220` |
| `navy-800` | `#111A2E` |
| `navy-700` | `#1A2540` |
| `navy-600` | `#26324F` |
| `ink-50`   | `#F5F7FB` |
| `ink-300`  | `#A9B3C7` |
| `ink-500`  | `#6B7690` |

### Brand & semantic

| Token       | Hex       | Meaning                    |
| ----------- | --------- | -------------------------- |
| `gold-400`  | `#F5C451` | Primary accent, money, CTA |
| `gold-500`  | `#E0A82E` | Primary hover              |
| `teal-400`  | `#2DD4BF` | Success, accepted, online  |
| `coral-400` | `#F87171` | Danger, withdrawn, errors  |
| `sky-400`   | `#60A5FA` | Info                       |

### Investor accents

| Token              | Hex       | Investor         |
| ------------------ | --------- | ---------------- |
| `investor-aanya`   | `#FB923C` | Aanya Mehra      |
| `investor-marcus`  | `#818CF8` | Marcus Reed      |
| `investor-kenji`   | `#C084FC` | Kenji Watanabe   |
| `investor-eleanor` | `#34D399` | Eleanor Whitmore |
| `investor-camila`  | `#F472B6` | Camila Costa     |

### Other tokens

| Token         | Value                                                                         |
| ------------- | ----------------------------------------------------------------------------- |
| `radius-xl`   | `0.875rem`                                                                    |
| `radius-2xl`  | `1.25rem`                                                                     |
| `shadow-card` | `0 1px 0 0 rgb(255 255 255 / 0.04) inset, 0 12px 32px -12px rgb(0 0 0 / 0.6)` |
| `shadow-glow` | `0 0 0 1px rgb(245 196 81 / 0.45), 0 0 32px -4px rgb(245 196 81 / 0.35)`      |

Plain `white`, `black`, `transparent` and `current` are permitted only for overlays/outlines.
