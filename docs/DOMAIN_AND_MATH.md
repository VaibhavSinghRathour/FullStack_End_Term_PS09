# Domain Rules & Financial Math (`dealMath.ts`)

Per [`rules.md`](../rules.md) (#1, #2, #12), **the server is the single source of truth for every financial number**. Neither Gemini nor the React client performs valuation, equity, repayment, or royalty calculations.

## 1. Units & Integer Representation

- **Money:** All monetary values are stored and transmitted as **integer rupees** (`0` to `MAX_RUPEES = 10_000_000_000_000`, i.e., ₹10 lakh crore).
- **Percentages & rates:** Stored as **integer basis points** (`100 bps = 1.00%`, `10_000 bps = 100.00%`).
- **BigInt precision:** `dealMath.ts` performs `a * b / c` calculations using `BigInt` with half-up rounding (`mulDivRound`) to avoid IEEE-754 floating-point drift on large rupee amounts.

## 2. Core Formulas (`server/src/services/dealMath.ts`)

### Unit Conversion (`toRupees`)

Supported extraction units in `AMOUNT_UNITS`:

| Unit       | Multiplier      |
| ---------- | --------------- |
| `rupees`   | `1`             |
| `thousand` | `1,000`         |
| `lakh`     | `100,000`       |
| `crore`    | `10,000,000`    |
| `million`  | `1,000,000`     |
| `billion`  | `1,000,000,000` |

### Startup Implied Equity (`impliedEquityBasisPoints`)

When `fundingRequirementRupees > 0`, `proposedValuationRupees > 0`, and `funding <= valuation`:

```text
impliedEquityBasisPoints = roundHalfUp((fundingRupees * 10_000) / valuationRupees)
```

### Equity Offer Valuation (`impliedValuationRupees` & `remainingEquityBasisPoints`)

```text
impliedValuationRupees = roundHalfUp((equityAmountRupees * 10_000) / equityBp)
founderRetainsBp       = max(0, 10_000 - equityBp)
```

### Debt Repayment (`debtRepayment`)

Uses simple (non-compounding) annual interest:

```text
interestRupees           = roundHalfUp((principalRupees * interestBp * termMonths) / (10_000 * 12))
totalRepaymentRupees     = principalRupees + interestRupees
monthlyInstallmentRupees = ceil(totalRepaymentRupees / termMonths)
```

Rounding the monthly installment up ensures `monthlyInstallmentRupees * termMonths >= totalRepaymentRupees`.

### Royalty Terms (`royaltyCapRupees` & `estimatedMonthlyRoyaltyRupees`)

```text
royaltyCapRupees              = roundHalfUp((amountRupees * 15_000) / 10_000)   // 150% cap
estimatedMonthlyRoyaltyRupees = roundHalfUp((annualRevenueRupees * royaltyBp) / (10_000 * 12))
```

## 3. Startup Profile Completeness

`computeProfileStatus` (`server/src/startups/profileStatus.ts`) marks a startup `COMPLETE` only when every field in `REQUIRED_FOR_COMPLETE` (`server/src/startups/startupFields.ts`) is non-null, non-undefined, and non-empty string:

- `name`, `industry`, `description`, `problem`, `solution`, `targetCustomers`
- `businessModel`, `revenueModel`, `stage`
- `fundingRequirementRupees`, `proposedValuationRupees`

Numeric `0` is treated as present. `fundingRequirementRupees <= proposedValuationRupees` is enforced on both create and update.

## 4. Pitch Session Rules (`server/src/pitch/pitchRules.ts`)

| Round | Title                   | Question Quota |
| ----- | ----------------------- | -------------- |
| `1`   | Business Understanding  | `4`            |
| `2`   | Financial Understanding | `3`            |
| `3`   | Challenge Round         | `3`            |

- **Total limit:** `MAX_TOTAL_QUESTIONS = 10`
- **Per-investor limit:** `MAX_QUESTIONS_PER_INVESTOR = 3`
- **Answer length:** `10` to `2000` characters (`ANSWER_MIN_CHARS` / `ANSWER_MAX_CHARS`).
- **Speaker selection (`investorSelection.ts`):** Selects randomly without replacement among investors who have not yet asked in the current round and remain below `MAX_QUESTIONS_PER_INVESTOR`.

## 5. Offer & Counteroffer Bounds (`server/src/deals/dealRules.ts`)

- **Minimum ask share:** `MIN_FUNDING_PERCENT_OF_ASK = 25%` of startup's `fundingRequirementRupees` (capped at `100%` of the ask and each investor's private `INVESTOR_BUDGET_RUPEES`).
- **Equity:** `1%` – `49%` (`100` – `4900` bps).
- **Debt interest:** `1%` – `36%` per year (`100` – `3600` bps); term `6` – `120` months.
- **Royalty:** `1%` – `20%` of revenue (`100` – `2000` bps); term `12` – `120` months; payout capped at `150%`.
- **Mixed deals:** Equity and debt components must each account for at least `10%` (`MIXED_MIN_PART_PERCENT`) of total investment.
- **Offer gating:** Investors with `0` answered turns or private `averageScore < 4` (`MIN_AVERAGE_SCORE_TO_OFFER`) automatically pass without calling Gemini.
- **Counteroffers:** Up to `MAX_COUNTERS_PER_OFFER = 2` per offer, keeping the same deal type.
- **Atomic deal closure:** Accepting an offer claims `PitchSession.dealOfferId` conditionally (`dealOfferId: null`), moves that offer `OPEN -> ACCEPTED`, and sets all other `OPEN` offers for the session to `CLOSED`.
