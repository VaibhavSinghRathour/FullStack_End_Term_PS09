import { describe, expect, it } from 'vitest';
import { INVESTOR_PERSONAS } from '../../investors/investorPersonas.js';
import { getRound } from '../../pitch/pitchRules.js';
import {
  buildEvaluationPrompts,
  buildQuestionPrompts,
  personaIntro,
  transcriptText,
} from './investorPrompts.js';

describe('personaIntro', () => {
  it('identifies a single fictional investor persona', () => {
    const intro = personaIntro(INVESTOR_PERSONAS.kenji);
    expect(intro).toContain('You are Kenji Watanabe');
    expect(intro).toContain('fictional investor from Japan');
    expect(intro).toContain('Product Perfectionist');
  });
});

describe('transcriptText', () => {
  it('returns an explicit placeholder when no questions have been asked', () => {
    expect(transcriptText([])).toBe('(No questions have been asked yet.)');
  });

  it('truncates founder answers at 700 characters and marks unanswered questions', () => {
    const longAnswer = 'x'.repeat(900);
    const formatted = transcriptText([
      { investorName: 'Aanya Mehra', round: 1, question: 'Why now?', answer: longAnswer },
      { investorName: 'Marcus Reed', round: 1, question: 'How big?', answer: null },
    ]);

    expect(formatted).toContain(`Founder answered: ${'x'.repeat(700)}`);
    expect(formatted).not.toContain('x'.repeat(701));
    expect(formatted).toContain('Founder answered: (not answered yet)');
  });
});

describe('buildQuestionPrompts & buildEvaluationPrompts', () => {
  it('wraps untrusted blocks with boundary nonces and constrains JSON shape', () => {
    const q = buildQuestionPrompts({
      persona: INVESTOR_PERSONAS.camila,
      round: getRound(1),
      profileText: 'Name: GlowSkin',
      transcript: [],
      boundary: 'qbound1',
    });
    expect(q.systemInstruction).toContain('Round 1 — "Business Understanding"');
    expect(q.systemInstruction).toContain('at most 60 words');
    expect(q.prompt).toContain('<<<PROFILE_qbound1_START>>>');
    expect(q.prompt).toContain('<<<TRANSCRIPT_qbound1_START>>>');

    const ev = buildEvaluationPrompts({
      persona: INVESTOR_PERSONAS.camila,
      round: getRound(1),
      profileText: 'Name: GlowSkin',
      question: 'Why do customers love your brand?',
      answer: 'Our repeat purchase rate is 48% within 60 days.',
      boundary: 'ebound2',
    });
    expect(ev.systemInstruction).toContain('score 1-10'.replace('score ', 'score: integer '));
    expect(ev.prompt).toContain('<<<ANSWER_ebound2_START>>>');
    expect(ev.prompt).toContain('YOUR QUESTION: Why do customers love your brand?');
  });
});
