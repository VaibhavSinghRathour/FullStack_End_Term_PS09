import { ApiError } from '../lib/apiError.js';
import { PitchDeckExtraction, type PitchDeckExtractionDocument } from '../models/PitchDeckExtraction.js';
import { Startup, type PitchDeckMeta, type StartupDocument } from '../models/Startup.js';
import { isFundingWithinValuation } from '../services/dealMath.js';
import { computeProfileStatus } from './profileStatus.js';
import { MAX_STARTUPS_PER_FOUNDER } from './startupFields.js';
import { objectIdSchema, type CreateStartupInput, type UpdateStartupInput } from './startupSchemas.js';

/** Same response whether the startup doesn't exist or belongs to someone else (no existence leak). */
const notFound = () => new ApiError(404, 'STARTUP_NOT_FOUND', 'Startup not found');

function assertFundingWithinValuation(funding?: number | null, valuation?: number | null): void {
  if (!isFundingWithinValuation(funding, valuation)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Some fields are invalid', [
      { field: 'fundingRequirementRupees', message: 'Funding requirement cannot exceed the valuation' },
    ]);
  }
}

/** Atomically marks an extraction draft as used by this founder. Prevents re-use and races (409). */
async function claimExtraction(ownerId: string, extractionId: string): Promise<PitchDeckExtractionDocument> {
  const claimed = await PitchDeckExtraction.findOneAndUpdate(
    { _id: extractionId, owner: ownerId, consumedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { consumedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (claimed) return claimed;

  const existing = await PitchDeckExtraction.exists({ _id: extractionId, owner: ownerId });
  if (existing) {
    throw new ApiError(
      409,
      'EXTRACTION_ALREADY_USED',
      'This pitch deck draft was already used or has expired',
    );
  }
  throw new ApiError(404, 'EXTRACTION_NOT_FOUND', 'Pitch deck extraction not found');
}

function deckMetaFrom(extraction: PitchDeckExtractionDocument): PitchDeckMeta {
  return {
    deckId: extraction.deck.deckId,
    originalName: extraction.deck.originalName,
    sizeBytes: extraction.deck.sizeBytes,
    pageCount: extraction.deck.pageCount,
    textChars: extraction.deck.textChars,
    extractionStatus: extraction.status,
    uploadedAt: extraction.createdAt,
  };
}

export async function createStartup(founderId: string, input: CreateStartupInput): Promise<StartupDocument> {
  const { confirmed: _confirmed, deckExtractionId, ...profile } = input;
  assertFundingWithinValuation(profile.fundingRequirementRupees, profile.proposedValuationRupees);

  if ((await Startup.countDocuments({ founder: founderId })) >= MAX_STARTUPS_PER_FOUNDER) {
    throw new ApiError(
      422,
      'STARTUP_LIMIT_REACHED',
      `You can have at most ${String(MAX_STARTUPS_PER_FOUNDER)} startups`,
    );
  }

  const extraction = deckExtractionId ? await claimExtraction(founderId, deckExtractionId) : null;
  try {
    return await Startup.create({
      ...profile,
      founder: founderId,
      ...computeProfileStatus(profile),
      source: extraction ? 'PDF_EXTRACTION' : 'MANUAL',
      pitchDeck: extraction ? deckMetaFrom(extraction) : null,
      confirmedAt: new Date(),
    });
  } catch (err) {
    // Release the draft so the founder can retry if saving failed.
    if (extraction) await PitchDeckExtraction.updateOne({ _id: extraction._id }, { consumedAt: null });
    throw err;
  }
}

export async function listOwnStartups(founderId: string): Promise<StartupDocument[]> {
  return Startup.find({ founder: founderId }).sort({ createdAt: -1 }).limit(MAX_STARTUPS_PER_FOUNDER);
}

/** Every lookup includes the founder in the query, so other founders' ids simply don't match. */
export async function getOwnStartup(founderId: string, startupId: string): Promise<StartupDocument> {
  if (!objectIdSchema.safeParse(startupId).success) throw notFound();
  const startup = await Startup.findOne({ _id: startupId, founder: founderId });
  if (!startup) throw notFound();
  return startup;
}

export async function updateOwnStartup(
  founderId: string,
  startupId: string,
  changes: UpdateStartupInput,
): Promise<StartupDocument> {
  const current = await getOwnStartup(founderId, startupId);
  const merged = { ...current.toObject(), ...changes };
  assertFundingWithinValuation(merged.fundingRequirementRupees, merged.proposedValuationRupees);

  // Optimistic concurrency: only apply if nobody changed the document since we read it.
  const updated = await Startup.findOneAndUpdate(
    { _id: current._id, founder: founderId, updatedAt: current.updatedAt },
    { $set: { ...changes, ...computeProfileStatus(merged) } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) {
    throw new ApiError(409, 'EDIT_CONFLICT', 'This startup was changed elsewhere. Reload and try again.');
  }
  return updated;
}

export async function deleteOwnStartup(founderId: string, startupId: string): Promise<void> {
  if (!objectIdSchema.safeParse(startupId).success) throw notFound();
  const result = await Startup.deleteOne({ _id: startupId, founder: founderId });
  if (result.deletedCount === 0) throw notFound();
}
