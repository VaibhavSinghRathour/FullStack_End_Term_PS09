import type { LlmClient, LlmRequest } from '../ai/llmClient.js';

type Json = Record<string, unknown>;

/** Default offers by investor (valid for a ₹50 lakh ask): one of each deal type, and one pass. */
export const DEFAULT_OFFERS: Record<string, Json> = {
  'Aanya Mehra': {
    decision: 'OFFER',
    explanation: 'Solid fundamentals. I will back this with equity.',
    terms: { type: 'EQUITY', amountRupees: 5_000_000, equityPercent: 10 },
  },
  'Marcus Reed': {
    decision: 'OFFER',
    explanation: 'Growth is real. A loan keeps you in control.',
    terms: { type: 'DEBT', amountRupees: 5_000_000, interestRatePercent: 12, termMonths: 36 },
  },
  'Kenji Watanabe': {
    decision: 'OFFER',
    explanation: 'Good product. Pay me back from revenue.',
    terms: { type: 'ROYALTY', amountRupees: 4_000_000, royaltyPercent: 5, termMonths: 60 },
  },
  'Eleanor Whitmore': {
    decision: 'OFFER',
    explanation: 'A balanced structure protects both of us.',
    terms: {
      type: 'MIXED',
      amountRupees: 5_000_000,
      equityAmountRupees: 3_000_000,
      equityPercent: 8,
      interestRatePercent: 10,
      termMonths: 24,
    },
  },
  'Camila Costa': { decision: 'PASS', explanation: 'Not the brand for me right now.', terms: null },
};

const NAMES = Object.keys(DEFAULT_OFFERS);
const investorOf = (request: LlmRequest) =>
  NAMES.find((n) => request.systemInstruction.includes(`You are ${n}`)) ?? '';

interface Options {
  fail?: (request: LlmRequest, callIndex: number) => Error | null;
  /** Override an investor's offer decision (name → JSON). */
  offers?: Record<string, Json>;
  /** Decide a counteroffer; default accepts. */
  counter?: (investor: string) => { decision: 'ACCEPT' | 'REJECT'; message: string };
}

// Canned, all different, so a demo pitch doesn't read like the same question on a loop.
const DEMO_QUESTIONS = [
  'Who is your first paying customer, and how did you win them?',
  'What problem do customers feel so strongly that they pay to fix it?',
  'How do you make money on each order, and what does it cost you to serve it?',
  'Who are your closest competitors and why would a customer switch to you?',
  'What are your monthly revenue and expenses today?',
  'How will you use the funding in the next 12 months?',
  'What is your biggest risk, and what is your plan if it happens?',
  'How big is the market, and how did you work that out?',
  'What makes your product hard for a bigger company to copy?',
  'Why is the valuation you are asking for fair?',
];

/**
 * A fake AI that plays the investors for questions, private evaluations, offers and counteroffers.
 * It never calls Gemini.
 */
export function investorLlm(options: Options = {}) {
  const calls: LlmRequest[] = [];
  let questionsAsked = 0;
  const client: LlmClient = {
    model: 'fake-model',
    generateJson(request) {
      const index = calls.push(request) - 1;
      const error = options.fail?.(request, index);
      if (error) return Promise.reject(error);
      const system = request.systemInstruction;
      let body: unknown;
      if (system.includes('Ask the founder exactly ONE question')) {
        body = {
          question: `${DEMO_QUESTIONS[questionsAsked++ % DEMO_QUESTIONS.length] ?? ''} (question ${String(questionsAsked)})`,
          topic: 'pitch',
        };
      } else if (system.includes('Privately evaluate')) {
        body = {
          score: 7,
          strengths: ['Clear answer'],
          concerns: ['PRIVATE-CONCERN-MARKER'],
          interestChange: 1,
          note: 'PRIVATE-NOTE-MARKER',
        };
      } else if (system.includes('Independently decide whether to make an investment offer')) {
        const name = investorOf(request);
        body = options.offers?.[name] ?? DEFAULT_OFFERS[name];
      } else {
        body = options.counter?.(investorOf(request)) ?? {
          decision: 'ACCEPT',
          message: 'Agreed, let us do it.',
        };
      }
      return Promise.resolve({ text: JSON.stringify(body), inputTokens: 10, outputTokens: 5 });
    },
  };
  return { client, calls };
}
