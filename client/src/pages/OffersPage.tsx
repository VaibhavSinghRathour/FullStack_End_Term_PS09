import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ButtonLink } from '../components/ButtonLink';
import { AppShell } from '../components/layout/AppShell';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { DealSummary } from '../features/offers/DealSummary';
import {
  acceptOffer,
  counterOffer,
  generateOffers,
  getNegotiation,
  rejectOffer,
  type CounterPayload,
} from '../features/offers/offerApi';
import type { Negotiation } from '../features/offers/offerTypes';
import { OfferCard } from '../features/offers/OfferCard';
import { getPitchSession } from '../features/pitch/pitchApi';
import { toApiError, type ApiErrorInfo } from '../lib/apiError';

export function OffersPage() {
  const { sessionId = '' } = useParams();
  const [negotiation, setNegotiation] = useState<Negotiation | null>(null);
  const [startupId, setStartupId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<ApiErrorInfo | null>(null);
  const [generateError, setGenerateError] = useState<ApiErrorInfo | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Load the negotiation (and the startup id for the "back" links).
  useEffect(() => {
    let active = true;
    getNegotiation(sessionId).then(
      (n) => {
        if (active) setNegotiation(n);
      },
      (err: unknown) => {
        if (active) setLoadError(toApiError(err));
      },
    );
    getPitchSession(sessionId).then(
      (s) => {
        if (active) setStartupId(s.startupId);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [sessionId, attempt]);

  // When the pitch is finished but investors haven't decided yet, ask them (once).
  const needsOffers = negotiation?.status === 'NOT_STARTED' && !generateError;
  useEffect(() => {
    if (!needsOffers) return;
    let active = true;
    generateOffers(sessionId).then(
      (n) => {
        if (active) setNegotiation(n);
      },
      (err: unknown) => {
        if (active) setGenerateError(toApiError(err));
      },
    );
    return () => {
      active = false;
    };
  }, [needsOffers, sessionId]);

  /** Runs one action, then shows the fresh negotiation. A 409 means something changed: reload. */
  async function run(action: () => Promise<Negotiation>): Promise<boolean> {
    setActionError(null);
    setBusy(true);
    try {
      setNegotiation(await action());
      return true;
    } catch (err) {
      const info = toApiError(err);
      setActionError(info.message);
      if (info.status === 409) setAttempt((n) => n + 1);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCounter(
    offerId: string,
    payload: CounterPayload,
  ): Promise<Record<string, string> | undefined> {
    setActionError(null);
    setBusy(true);
    try {
      const result = await counterOffer(offerId, payload);
      setNegotiation(result.negotiation);
      return undefined;
    } catch (err) {
      const info = toApiError(err);
      if (Object.keys(info.fieldErrors).length > 0) return info.fieldErrors;
      setActionError(info.message);
      if (info.status === 409) setAttempt((n) => n + 1);
      return { _form: info.message };
    } finally {
      setBusy(false);
    }
  }

  const backTo = startupId ? `/startups/${startupId}` : '/dashboard';

  return (
    <AppShell>
      <Link to={backTo} className="text-sm text-ink-300 hover:text-ink-50">
        ← Back to startup
      </Link>
      <h1 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Investor offers</h1>

      <div className="mt-6 space-y-5">
        {!negotiation && !loadError && (
          <div className="py-12 text-center text-ink-300">
            <Spinner label="Loading offers…" />
          </div>
        )}
        {loadError && (
          <Alert
            tone="error"
            title={loadError.code === 'SESSION_NOT_FOUND' ? 'Pitch not found' : "Couldn't load the offers"}
          >
            {loadError.message}
          </Alert>
        )}
        {actionError && <Alert tone="error" title={actionError} />}

        {negotiation?.status === 'PITCH_NOT_FINISHED' && (
          <Alert tone="info" title="Finish your pitch first">
            The investors make their decisions once you've answered their questions or ended the pitch.{' '}
            <ButtonLink to={`/pitch/${sessionId}`} variant="ghost">
              Back to the pitch room
            </ButtonLink>
          </Alert>
        )}

        {negotiation?.status === 'NOT_STARTED' &&
          (generateError ? (
            <Alert tone="error" title="The investors couldn't decide yet">
              {generateError.message}{' '}
              <button
                type="button"
                className="underline"
                onClick={() => {
                  setGenerateError(null);
                }}
              >
                Try again
              </button>
            </Alert>
          ) : (
            <div className="py-12 text-center text-ink-300" aria-live="polite">
              <Spinner label="The investors are deciding whether to make you an offer…" />
            </div>
          ))}

        {negotiation?.status === 'DEAL' && negotiation.deal && (
          <DealSummary deal={negotiation.deal} startupId={startupId ?? ''} />
        )}

        {negotiation?.status === 'NO_DEAL' && (
          <Alert tone="warning" title="No deal this time">
            No investor has an open offer. You can pitch again from your startup page.
          </Alert>
        )}

        {negotiation && negotiation.offers.length > 0 && negotiation.status !== 'NOT_STARTED' && (
          <OfferList negotiation={negotiation} busy={busy} run={run} onCounter={handleCounter} />
        )}
      </div>
    </AppShell>
  );
}

function OfferList(props: {
  negotiation: Negotiation;
  busy: boolean;
  run: (action: () => Promise<Negotiation>) => Promise<boolean>;
  onCounter: (offerId: string, payload: CounterPayload) => Promise<Record<string, string> | undefined>;
}) {
  const { negotiation, busy, run, onCounter } = props;
  const made = negotiation.offers.filter((o) => o.status !== 'PASSED');
  const passed = negotiation.offers.filter((o) => o.status === 'PASSED');
  const rank = (status: string) => ['OPEN', 'ACCEPTED', 'REJECTED', 'CLOSED'].indexOf(status);
  const sorted = [...made].sort((a, b) => rank(a.status) - rank(b.status));

  const card = (offer: Negotiation['offers'][number]) => (
    <OfferCard
      key={offer.id}
      offer={offer}
      maxCounters={negotiation.limits.maxCounters}
      busy={busy}
      onAccept={async (id) => {
        await run(() => acceptOffer(id));
      }}
      onReject={async (id) => {
        await run(() => rejectOffer(id));
      }}
      onCounter={onCounter}
    />
  );

  return (
    <>
      {sorted.length > 0 ? (
        <ul className="space-y-4" aria-label="Offers">
          {sorted.map(card)}
        </ul>
      ) : (
        <Alert tone="info" title="No investor made an offer." />
      )}
      {passed.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink-300">Investors who passed</h2>
          <ul className="space-y-4" aria-label="Investors who passed">
            {passed.map(card)}
          </ul>
        </section>
      )}
    </>
  );
}
