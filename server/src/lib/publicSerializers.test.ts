import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Offer } from '../models/Offer.js';
import { PitchDeckExtraction } from '../models/PitchDeckExtraction.js';
import { PitchSession } from '../models/PitchSession.js';
import { Startup } from '../models/Startup.js';
import { User } from '../models/User.js';
import { toExtractionResponse } from './publicExtraction.js';
import { describeTerms, toNegotiationResponse, toOfferResponse } from './publicOffer.js';
import { toPitchSessionResponse, toPitchSessionSummary } from './publicPitch.js';
import { toStartupResponse } from './publicStartup.js';
import { toPublicUser } from './publicUser.js';

describe('public serializers', () => {
  it('toPublicUser omits passwordHash and tokenVersion', () => {
    const user = new User({
      fullName: 'Asha Founder',
      email: 'asha@example.com',
      passwordHash: '$2b$12$secret',
      role: 'FOUNDER',
      status: 'ACTIVE',
      tokenVersion: 7,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    });

    const serialized = toPublicUser(user) as unknown as Record<string, unknown>;
    expect(serialized).toMatchObject({
      fullName: 'Asha Founder',
      email: 'asha@example.com',
      role: 'FOUNDER',
      status: 'ACTIVE',
    });
    expect('passwordHash' in serialized).toBe(false);
    expect('tokenVersion' in serialized).toBe(false);
  });

  it('toStartupResponse computes impliedEquityBasisPoints and omits founder internals', () => {
    const startup = new Startup({
      founder: new Types.ObjectId(),
      name: 'SolarBox',
      fundingRequirementRupees: 2_500_000,
      proposedValuationRupees: 25_000_000,
      profileStatus: 'INCOMPLETE',
      missingFields: ['industry'],
      confirmedAt: new Date('2026-01-01T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const serialized = toStartupResponse(startup) as unknown as Record<string, unknown>;
    expect(serialized.derived).toEqual({ impliedEquityBasisPoints: 1000 });
    expect('founder' in serialized).toBe(false);
  });

  it('toExtractionResponse omits raw deck text, aiModel, and usage', () => {
    const doc = new PitchDeckExtraction({
      owner: new Types.ObjectId(),
      deck: {
        deckId: 'd1',
        originalName: 'pitch.pdf',
        sizeBytes: 2048,
        pageCount: 5,
        textChars: 1200,
        truncated: false,
      },
      status: 'EXTRACTED',
      extractedText: 'SECRET-RAW-TEXT',
      aiModel: 'gemini-3.5-flash-lite',
      usage: { inputTokens: 100, outputTokens: 50 },
      warnings: [],
      expiresAt: new Date('2026-01-02T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const serialized = toExtractionResponse(doc) as unknown as Record<string, unknown>;
    expect(serialized.used).toBe(false);
    expect('extractedText' in serialized).toBe(false);
    expect('aiModel' in serialized).toBe(false);
    expect('usage' in serialized).toBe(false);
  });

  it('toPitchSessionResponse and summary never expose evaluations, interest, profileText, or aiUsage', () => {
    const session = new PitchSession({
      founder: new Types.ObjectId(),
      startup: new Types.ObjectId(),
      startupName: 'SolarBox',
      profileText: 'SECRET-PROFILE-TEXT',
      status: 'IN_PROGRESS',
      turns: [
        {
          round: 1,
          investorId: 'aanya',
          question: 'What is your margin?',
          topic: 'margins',
          answer: null,
          askedAt: new Date('2026-01-01T00:00:00.000Z'),
          answeredAt: null,
          evaluation: {
            score: 9,
            strengths: ['PRIVATE-STRENGTH'],
            concerns: [],
            interestChange: 2,
            note: 'PRIVATE-NOTE',
          },
          evaluationStatus: 'DONE',
        },
      ],
      aiUsage: { calls: 1, inputTokens: 50, outputTokens: 20 },
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const full = toPitchSessionResponse(session) as unknown as Record<string, unknown>;
    expect(full.phase).toBe('AWAITING_ANSWER');
    expect('profileText' in full).toBe(false);
    expect('investorInterest' in full).toBe(false);
    expect('aiUsage' in full).toBe(false);
    const json = JSON.stringify(full);
    expect(json).not.toContain('PRIVATE-NOTE');
    expect(json).not.toContain('PRIVATE-STRENGTH');

    const summary = toPitchSessionSummary(session);
    expect(summary.questionsAsked).toBe(1);
  });

  it('describeTerms, toOfferResponse, and toNegotiationResponse compute derived fields safely', () => {
    const terms = describeTerms(
      {
        type: 'EQUITY',
        amountRupees: 5_000_000,
        equityBp: 1000,
        equityAmountRupees: 5_000_000,
        debtAmountRupees: null,
        interestBp: null,
        termMonths: null,
        royaltyBp: null,
      },
      null,
    );
    expect(terms.derived.impliedValuationRupees).toBe(50_000_000);
    expect(terms.derived.founderRetainsBp).toBe(9000);

    const offer = new Offer({
      session: new Types.ObjectId(),
      startup: new Types.ObjectId(),
      founder: new Types.ObjectId(),
      investorId: 'aanya',
      status: 'OPEN',
      explanation: 'Strong team and unit economics.',
      terms: {
        type: 'EQUITY',
        amountRupees: 5_000_000,
        equityBp: 1000,
        equityAmountRupees: 5_000_000,
        debtAmountRupees: null,
        interestBp: null,
        termMonths: null,
        royaltyBp: null,
      },
      askRupees: 5_000_000,
      annualRevenueRupees: null,
      aiUsage: { calls: 1, inputTokens: 10, outputTokens: 5 },
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const serializedOffer = toOfferResponse(offer) as unknown as Record<string, unknown>;
    expect('aiUsage' in serializedOffer).toBe(false);

    expect(toNegotiationResponse([], null, false).status).toBe('PITCH_NOT_FINISHED');
    expect(toNegotiationResponse([offer], null, true).status).toBe('NOT_STARTED');
  });
});
