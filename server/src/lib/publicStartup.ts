import type { StartupDocument, StartupFields } from '../models/Startup.js';
import { impliedEquityBasisPoints } from '../services/dealMath.js';
import { MONEY_FIELDS, TEXT_FIELDS } from '../startups/startupFields.js';

/**
 * Serializes a startup for its OWNER. Explicit whitelist; derived financial numbers come only from
 * dealMath. (Host/admin views, if ever added, must use their own serializer.)
 */
function pick<K extends keyof StartupFields>(
  source: StartupFields,
  keys: readonly K[],
): Pick<StartupFields, K> {
  const out = {} as Pick<StartupFields, K>;
  for (const key of keys) out[key] = source[key];
  return out;
}

/**
 * Serializes a {@link StartupDocument} for its owning founder.
 *
 * Uses an explicit field whitelist and derives `impliedEquityBasisPoints` strictly via
 * {@link impliedEquityBasisPoints} (`dealMath.ts`). Host/admin views, if added later, must use
 * a separate serializer.
 *
 * @param startup - Hydrated startup document owned by the requesting founder.
 * @returns Public-safe startup representation with ISO-8601 timestamps.
 */
export function toStartupResponse(startup: StartupDocument) {
  return {
    id: startup.id,
    ...pick(startup, TEXT_FIELDS),
    ...pick(startup, MONEY_FIELDS),
    profitabilityStatus: startup.profitabilityStatus,
    stage: startup.stage,
    source: startup.source,
    profileStatus: startup.profileStatus,
    missingFields: startup.missingFields,
    pitchDeck: startup.pitchDeck
      ? {
          originalName: startup.pitchDeck.originalName,
          sizeBytes: startup.pitchDeck.sizeBytes,
          pageCount: startup.pitchDeck.pageCount,
          extractionStatus: startup.pitchDeck.extractionStatus,
          uploadedAt: startup.pitchDeck.uploadedAt.toISOString(),
        }
      : null,
    derived: {
      impliedEquityBasisPoints: impliedEquityBasisPoints(
        startup.fundingRequirementRupees,
        startup.proposedValuationRupees,
      ),
    },
    confirmedAt: startup.confirmedAt.toISOString(),
    createdAt: startup.createdAt.toISOString(),
    updatedAt: startup.updatedAt.toISOString(),
  };
}

export type StartupResponse = ReturnType<typeof toStartupResponse>;
