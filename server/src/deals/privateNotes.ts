import type { PitchSessionDocument } from '../models/PitchSession.js';
import type { InvestorId } from '../pitch/pitchRules.js';

export interface PrivateNotes {
  text: string;
  answered: number;
  /** Average of this investor's own private scores (1–10), or null when none were recorded. */
  averageScore: number | null;
}

/** This investor's OWN private evaluations of the founder's answers. Used only inside prompts. */
export function privateNotesFor(session: PitchSessionDocument, investorId: InvestorId): PrivateNotes {
  const turns = session.turns.filter((t) => t.investorId === investorId && t.answer !== null);
  const scores = turns.flatMap((t) => (t.evaluation ? [t.evaluation.score] : []));
  const lines = turns.map((t) => {
    const e = t.evaluation;
    const verdict = e
      ? `score ${String(e.score)}/10; strengths: ${e.strengths.join('; ') || 'none'}; concerns: ${e.concerns.join('; ') || 'none'}`
      : 'no evaluation recorded';
    return `You asked: ${t.question}\nYour private view: ${verdict}`;
  });
  return {
    text: lines.length ? lines.join('\n\n') : '(You asked no questions that were answered.)',
    answered: turns.length,
    averageScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
  };
}
