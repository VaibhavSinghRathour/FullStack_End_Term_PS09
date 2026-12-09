# Investor Personas & Prompt Pipeline

Shark Tank Arena features **five original fictional investors** whose public display attributes live in [`client/src/data/investors.ts`](../client/src/data/investors.ts) and whose server-only questioning strategies and private budgets live in [`server/src/investors/investorPersonas.ts`](../server/src/investors/investorPersonas.ts) and [`server/src/deals/dealRules.ts`](../server/src/deals/dealRules.ts).

## 1. The Five Fictional Investors

| ID        | Name             | Origin         | Archetype                | Core Focus                                        |
| --------- | ---------------- | -------------- | ------------------------ | ------------------------------------------------- |
| `aanya`   | Aanya Mehra      | India          | Strategic Operator       | Unit economics, gross margin, Indian execution    |
| `marcus`  | Marcus Reed      | United States  | Aggressive Visionary     | Hyper-growth, AI & SaaS, global market scale      |
| `kenji`   | Kenji Watanabe   | Japan          | Product Perfectionist    | Product craft, engineering depth, feasibility     |
| `eleanor` | Eleanor Whitmore | United Kingdom | Calculated Negotiator    | Valuation discipline, runway, downside protection |
| `camila`  | Camila Costa     | Brazil         | Consumer Market Maverick | Brand love, customer experience, retention        |

### Round-by-Round Focus Angles

1. **Round 1 — Business Understanding (4 questions):**
   - Aanya probes customer pain and real acquisition channels in India.
   - Marcus challenges market ceiling and why the 10x version matters now.
   - Kenji inspects how the product actually works and what is technically novel.
   - Eleanor asks for evidence of demand and competitive defensibility.
   - Camila explores target customer identity and brand pull.
2. **Round 2 — Financial Understanding (3 questions):**
   - Aanya checks CAC, LTV, gross margin, and path to profitability.
   - Marcus assesses growth rate and how the raise accelerates scale.
   - Kenji probes engineering cost and prioritization.
   - Eleanor audits valuation assumptions, burn rate, and use of funds.
   - Camila examines willingness to pay, pricing, and repeat purchase.
3. **Round 3 — Challenge Round (3 questions):**
   - Aanya tests distribution, regulation, and working-capital execution risks.
   - Marcus challenges defensibility against well-funded incumbents globally.
   - Kenji asks what breaks as usage scales.
   - Eleanor probes financial downside if growth stalls.
   - Camila evaluates brand risk and shifting consumer habits.

## 2. Single-Persona Prompt Calls

Per [`rules.md`](../rules.md) (#4), **every Gemini call speaks as one persona only**:

1. **Question generation (`buildQuestionPrompts`):** Takes the frozen startup profile (`buildProfileText`), the running transcript (answers capped at `700` characters each), and the current round metadata. Returns strictly `{ question, topic }`.
2. **Private answer evaluation (`buildEvaluationPrompts`):** Evaluates the founder's answer to that investor's own question. Returns strictly `{ score: 1..10, strengths: string[<=3], concerns: string[<=3], interestChange: -2..2, note }`.
3. **Offer decision (`buildOfferPrompts`):** Runs independently in parallel (`Promise.allSettled`) across all five investors after pitch completion, supplying only that investor's `privateNotesFor` summary and allowed rupee range. Returns `{ decision: "OFFER" | "PASS", explanation, terms }`.
4. **Counteroffer response (`buildCounterPrompts`):** Evaluates a founder's server-validated counteroffer against the investor's existing offer and private notes. Returns `{ decision: "ACCEPT" | "REJECT", message }`.

## 3. Deck Extraction Prompt (`deckExtractionPrompt.ts`)

- Wraps `[Page N]` blocks inside `<<<DECK_<boundary>_START>>>` … `<<<DECK_<boundary>_END>>>` with fake markers neutralized.
- Requires verbatim `evidence` quotes and explicit `currency` / `unit` / `period` tuples so `verifyExtraction.ts` and `dealMath.ts` perform all verification and rupee conversion deterministically.
