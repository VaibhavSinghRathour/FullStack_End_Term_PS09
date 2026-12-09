import { z } from 'zod';
import { objectIdSchema } from '../startups/startupSchemas.js';
import { ANSWER_MAX_CHARS, ANSWER_MIN_CHARS } from './pitchRules.js';

export const startPitchSchema = z.strictObject({ startupId: objectIdSchema });

export const submitAnswerSchema = z.strictObject({
  turnId: objectIdSchema,
  answer: z
    .string({ error: 'Answer is required' })
    .trim()
    .min(ANSWER_MIN_CHARS, `Answer must be at least ${String(ANSWER_MIN_CHARS)} characters`)
    .max(ANSWER_MAX_CHARS, `Answer must be at most ${String(ANSWER_MAX_CHARS)} characters`),
});

export const listSessionsQuerySchema = z.object({ startupId: objectIdSchema.optional() });
