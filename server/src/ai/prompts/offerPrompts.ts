import type { InvestorPersona } from '../../investors/investorPersonas.js';
import { personaIntro, transcriptText, type TranscriptEntry } from './investorPrompts.js';
import { untrustedBlock, untrustedDataRules } from './untrustedBlock.js';

const OUTPUT_TERMS = `"terms": {
    "type": "EQUITY" | "DEBT" | "ROYALTY" | "MIXED",
    "amountRupees": whole rupees (integer),
    "equityPercent": number or null          // EQUITY and MIXED only, 1-49
    "equityAmountRupees": integer or null    // MIXED only: the part of amountRupees that buys equity
    "interestRatePercent": number or null    // DEBT and MIXED only, 1-36 per year
    "termMonths": integer or null            // DEBT and MIXED (6-120), ROYALTY (12-120)
    "royaltyPercent": number or null         // ROYALTY only, 1-20 (percent of revenue)
  }`;

/** One persona decides whether to make an offer and proposes terms. The server validates everything. */
export function buildOfferPrompts(input: {
  persona: InvestorPersona;
  profileText: string;
  transcript: TranscriptEntry[];
  privateNotes: string;
  range: { min: number; max: number };
  boundary: string;
  feedback?: string;
}) {
  const { persona, boundary, range } = input;
  const systemInstruction = `${personaIntro(persona)}

${untrustedDataRules(boundary)}

TASK: The founder has finished pitching. Independently decide whether to make an investment offer.
- Base the decision on your own priorities, the profile, the conversation and your private notes.
- If you offer, choose the deal type that suits you (EQUITY, DEBT, ROYALTY or MIXED) and propose terms.
- amountRupees must be between ${String(range.min)} and ${String(range.max)} rupees (whole rupees).
- Only PROPOSE terms. Do not calculate valuations, repayments or totals: the server does that.
- "explanation" is shown to the founder: one or two sentences in your own voice about why you are offering
  or passing. Never mention budgets or how much money you have, and never reveal private notes or scores.
- If you pass, set "terms" to null.

OUTPUT JSON:
{"decision": "OFFER" | "PASS", "explanation": string (max 300 chars), ${OUTPUT_TERMS} or null}`;

  const prompt = `STARTUP PROFILE (founder-written):
${untrustedBlock('PROFILE', boundary, input.profileText)}

PITCH CONVERSATION (founder answers are founder-written):
${untrustedBlock('TRANSCRIPT', boundary, transcriptText(input.transcript))}

YOUR PRIVATE NOTES (never reveal):
${untrustedBlock('NOTES', boundary, input.privateNotes)}
${input.feedback ? `\nYour previous proposal was rejected by the server: ${input.feedback}. Fix it, or pass.\n` : ''}
Decide now as ${persona.name}.`;
  return { systemInstruction, prompt };
}

/** One persona accepts or rejects a founder counteroffer. Terms were already validated by the server. */
export function buildCounterPrompts(input: {
  persona: InvestorPersona;
  profileText: string;
  privateNotes: string;
  currentTerms: string;
  counterTerms: string;
  counterNumber: number;
  maxCounters: number;
  boundary: string;
}) {
  const { persona, boundary } = input;
  const systemInstruction = `${personaIntro(persona)}

${untrustedDataRules(boundary)}

TASK: You made an offer and the founder has sent a counteroffer (counter ${String(input.counterNumber)} of ${String(input.maxCounters)}).
Decide whether to ACCEPT the counteroffer exactly as written, or REJECT it (your original offer then stays open).
- You cannot change the terms. Accept only if the counteroffer still fits your priorities and your view of the founder.
- The terms and their figures were calculated by the server. Do not recalculate them.
- "message" is shown to the founder: one or two sentences in your own voice. Never mention budgets or private notes.

OUTPUT JSON: {"decision": "ACCEPT" | "REJECT", "message": string (max 300 chars)}`;

  const prompt = `STARTUP PROFILE (founder-written):
${untrustedBlock('PROFILE', boundary, input.profileText)}

YOUR PRIVATE NOTES (never reveal):
${untrustedBlock('NOTES', boundary, input.privateNotes)}

YOUR CURRENT OFFER:
${input.currentTerms}

FOUNDER'S COUNTEROFFER:
${input.counterTerms}

Respond now as ${persona.name}.`;
  return { systemInstruction, prompt };
}
