import { ApiError } from '../lib/apiError.js';
import { Offer, type CounterFields, type OfferDocument, type TermsFields } from '../models/Offer.js';
import { PitchSession } from '../models/PitchSession.js';
import { objectIdSchema } from '../startups/startupSchemas.js';

export const offerNotFound = () => new ApiError(404, 'OFFER_NOT_FOUND', 'Offer not found');

export async function getOwnOffer(founderId: string, offerId: string): Promise<OfferDocument> {
  if (!objectIdSchema.safeParse(offerId).success) throw offerNotFound();
  const offer = await Offer.findOne({ _id: offerId, founder: founderId });
  if (!offer) throw offerNotFound();
  return offer;
}

export interface AiUsageDelta {
  calls: number;
  inputTokens: number;
  outputTokens: number;
}

export const usageInc = (usage?: AiUsageDelta) => ({
  version: 1,
  'aiUsage.calls': usage?.calls ?? 0,
  'aiUsage.inputTokens': usage?.inputTokens ?? 0,
  'aiUsage.outputTokens': usage?.outputTokens ?? 0,
});

/**
 * Closes the deal on `offer` — the one place a deal is finalised.
 *
 * 1. Claim the pitch session (`dealOfferId` null → this offer). Only one claim can ever win, so two
 *    conflicting acceptances can never both succeed (409 DEAL_ALREADY_CLOSED).
 * 2. Move the offer OPEN → ACCEPTED, but only if nobody changed it since it was read (409 OFFER_CONFLICT).
 *    If this fails the claim is released.
 * 3. Close every other open offer for the pitch.
 */
export async function finalizeDeal(
  offer: OfferDocument,
  agreed: {
    terms: TermsFields;
    via: 'OFFER' | 'COUNTER';
    counter?: Omit<CounterFields, '_id'>;
    usage?: AiUsageDelta;
  },
): Promise<OfferDocument> {
  const claimed = await PitchSession.findOneAndUpdate(
    { _id: offer.session, founder: offer.founder, dealOfferId: null },
    { $set: { dealOfferId: offer._id } },
  );
  if (!claimed) {
    throw new ApiError(409, 'DEAL_ALREADY_CLOSED', 'A deal has already been agreed for this pitch');
  }

  const now = new Date();
  const accepted = await Offer.findOneAndUpdate(
    { _id: offer._id, founder: offer.founder, status: 'OPEN', version: offer.version },
    {
      $set: { status: 'ACCEPTED', terms: agreed.terms, agreedVia: agreed.via, decidedAt: now },
      ...(agreed.counter ? { $push: { counters: agreed.counter } } : {}),
      $inc: usageInc(agreed.usage),
    },
    { returnDocument: 'after' },
  );
  if (!accepted) {
    await PitchSession.updateOne(
      { _id: offer.session, dealOfferId: offer._id },
      { $set: { dealOfferId: null } },
    );
    throw new ApiError(
      409,
      'OFFER_CONFLICT',
      'This offer changed while you were working on it. Reload and try again.',
    );
  }

  await Offer.updateMany(
    { session: offer.session, status: 'OPEN', _id: { $ne: offer._id } },
    { $set: { status: 'CLOSED', decidedAt: now }, $inc: { version: 1 } },
  );
  return accepted;
}

export async function rejectOffer(founderId: string, offerId: string): Promise<OfferDocument> {
  const offer = await getOwnOffer(founderId, offerId);
  const rejected = await Offer.findOneAndUpdate(
    { _id: offer._id, founder: founderId, status: 'OPEN' },
    { $set: { status: 'REJECTED', decidedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  );
  if (!rejected) throw new ApiError(409, 'OFFER_NOT_OPEN', 'This offer is no longer open');
  return rejected;
}

export async function acceptOffer(founderId: string, offerId: string): Promise<OfferDocument> {
  const offer = await getOwnOffer(founderId, offerId);
  if (offer.status !== 'OPEN' || !offer.terms) {
    throw new ApiError(409, 'OFFER_NOT_OPEN', 'This offer is no longer open');
  }
  return finalizeDeal(offer, { terms: offer.terms, via: 'OFFER' });
}
