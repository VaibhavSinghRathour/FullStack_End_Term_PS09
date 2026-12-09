import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { PitchSession } from '../models/PitchSession.js';
import { privateNotesFor } from './privateNotes.js';

function createSessionWithTurns() {
  return new PitchSession({
    founder: new Types.ObjectId(),
    startup: new Types.ObjectId(),
    startupName: 'DemoCo',
    profileText: 'Name: DemoCo',
    turns: [
      {
        round: 1,
        investorId: 'aanya',
        question: 'What is your CAC?',
        topic: 'unit economics',
        answer: '₹420 per merchant via field partners.',
        askedAt: new Date('2026-01-01T00:00:00.000Z'),
        answeredAt: new Date('2026-01-01T00:01:00.000Z'),
        evaluationStatus: 'DONE',
        evaluation: {
          score: 8,
          strengths: ['Specific CAC'],
          concerns: [],
          interestChange: 1,
          note: 'Strong unit economics.',
        },
      },
      {
        round: 2,
        investorId: 'aanya',
        question: 'How long is payback?',
        topic: 'payback',
        answer: 'Roughly four months.',
        askedAt: new Date('2026-01-01T00:02:00.000Z'),
        answeredAt: new Date('2026-01-01T00:03:00.000Z'),
        evaluationStatus: 'FAILED',
        evaluation: null,
      },
      {
        round: 2,
        investorId: 'marcus',
        question: 'Can you scale outside India?',
        topic: 'global scale',
        answer: null,
        askedAt: new Date('2026-01-01T00:04:00.000Z'),
        answeredAt: null,
        evaluationStatus: 'PENDING',
        evaluation: null,
      },
      {
        round: 3,
        investorId: 'kenji',
        question: 'What happens if the API goes down?',
        topic: 'reliability',
        answer: 'We queue offline events locally.',
        askedAt: new Date('2026-01-01T00:05:00.000Z'),
        answeredAt: new Date('2026-01-01T00:06:00.000Z'),
        evaluationStatus: 'DONE',
        evaluation: {
          score: 6,
          strengths: [],
          concerns: ['No SLA metrics'],
          interestChange: 0,
          note: 'Needs clearer reliability targets.',
        },
      },
    ],
  });
}

describe('privateNotesFor', () => {
  it('collects only the requested investor’s answered turns and computes average score', () => {
    const session = createSessionWithTurns();
    const notes = privateNotesFor(session, 'aanya');
    expect(notes.answered).toBe(2);
    expect(notes.averageScore).toBe(8);
    expect(notes.text).toContain('You asked: What is your CAC?');
    expect(notes.text).toContain('score 8/10; strengths: Specific CAC; concerns: none');
    expect(notes.text).toContain(
      'You asked: How long is payback?\nYour private view: no evaluation recorded',
    );
    expect(notes.text).not.toContain('reliability');
  });

  it('ignores unanswered questions and returns null averageScore when none answered', () => {
    const session = createSessionWithTurns();
    const notes = privateNotesFor(session, 'marcus');
    expect(notes).toEqual({
      text: '(You asked no questions that were answered.)',
      answered: 0,
      averageScore: null,
    });
  });

  it('handles investors with empty strengths cleanly', () => {
    const session = createSessionWithTurns();
    const notes = privateNotesFor(session, 'kenji');
    expect(notes.answered).toBe(1);
    expect(notes.averageScore).toBe(6);
    expect(notes.text).toContain('strengths: none; concerns: No SLA metrics');
  });
});
