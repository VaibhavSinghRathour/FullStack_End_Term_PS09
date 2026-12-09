import { useState } from 'react';
import { INVESTOR_ACCENT } from '../../components/investorAccent';
import { Button } from '../../components/ui/Button';
import { INVESTORS } from '../../data/investors';
import { CounterForm } from './CounterForm';
import type { CounterPayload } from './offerApi';
import type { Offer } from './offerTypes';
import { TermsSummary } from './TermsSummary';

const STATUS: Record<Offer['status'], { label: string; tone: string }> = {
  OPEN: { label: 'Offer on the table', tone: 'border-gold-400/40 text-gold-400' },
  ACCEPTED: { label: 'Deal agreed', tone: 'border-teal-400/40 text-teal-400' },
  REJECTED: { label: 'You rejected this', tone: 'border-coral-400/40 text-coral-400' },
  CLOSED: { label: 'Closed — another deal was agreed', tone: 'border-navy-600 text-ink-500' },
  PASSED: { label: 'Passed', tone: 'border-navy-600 text-ink-500' },
};

interface OfferCardProps {
  offer: Offer;
  maxCounters: number;
  /** True while any request is in flight, so buttons cannot be double-pressed. */
  busy: boolean;
  onAccept: (offerId: string) => Promise<void>;
  onReject: (offerId: string) => Promise<void>;
  onCounter: (offerId: string, payload: CounterPayload) => Promise<Record<string, string> | undefined>;
}

type Mode = 'idle' | 'confirm-accept' | 'confirm-reject' | 'counter';

export function OfferCard({ offer, maxCounters, busy, onAccept, onReject, onCounter }: OfferCardProps) {
  const [mode, setMode] = useState<Mode>('idle');
  const investor = INVESTORS.find((i) => i.id === offer.investorId);
  const status = STATUS[offer.status];
  const open = offer.status === 'OPEN' && offer.terms !== null;
  const countersLeft = maxCounters - offer.countersUsed;

  async function act(action: () => Promise<void>) {
    await action();
    setMode('idle');
  }

  return (
    <li
      className="min-w-0 rounded-2xl border border-navy-600 bg-navy-800/70 p-4 sm:p-6"
      aria-label={`${investor?.name ?? ''} — ${status.label}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={`font-display text-lg font-semibold ${INVESTOR_ACCENT[offer.investorId].text}`}>
            {investor?.flag} {investor?.name}
          </p>
          <p className="text-xs text-ink-500">{investor?.archetype}</p>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-xs ${status.tone}`}>{status.label}</span>
      </div>

      <p className="mt-3 break-words text-sm italic text-ink-300">“{offer.explanation}”</p>

      {offer.terms && (
        <div className="mt-4">
          <TermsSummary terms={offer.terms} />
        </div>
      )}

      {offer.counters.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-navy-600 pt-3">
          <p className="text-xs uppercase tracking-wide text-ink-500">Your counteroffers</p>
          <ul className="space-y-2 text-sm">
            {offer.counters.map((counter, i) => (
              <li key={counter.id} className="break-words">
                <span className={counter.outcome === 'ACCEPTED' ? 'text-teal-400' : 'text-coral-400'}>
                  #{i + 1} {counter.outcome === 'ACCEPTED' ? 'accepted' : 'rejected'}
                </span>{' '}
                <span className="text-ink-300">“{counter.response}”</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open && offer.terms && (
        <div className="mt-4 space-y-3">
          {mode === 'idle' && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                disabled={busy}
                onClick={() => {
                  setMode('confirm-accept');
                }}
              >
                Accept offer
              </Button>
              <Button
                variant="secondary"
                disabled={busy || countersLeft <= 0}
                onClick={() => {
                  setMode('counter');
                }}
              >
                {countersLeft > 0 ? `Counteroffer (${String(countersLeft)} left)` : 'No counteroffers left'}
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setMode('confirm-reject');
                }}
              >
                Reject
              </Button>
            </div>
          )}
          {mode === 'confirm-accept' && (
            <Confirm
              text="Accept these terms? This closes your deal and the other offers."
              action="Yes, accept"
              busy={busy}
              onConfirm={() => act(() => onAccept(offer.id))}
              onCancel={() => {
                setMode('idle');
              }}
            />
          )}
          {mode === 'confirm-reject' && (
            <Confirm
              text="Reject this offer? You can't undo it."
              action="Yes, reject"
              danger
              busy={busy}
              onConfirm={() => act(() => onReject(offer.id))}
              onCancel={() => {
                setMode('idle');
              }}
            />
          )}
          {mode === 'counter' && (
            <CounterForm
              offerId={offer.id}
              current={offer.terms}
              onSubmit={async (payload) => {
                const fieldErrors = await onCounter(offer.id, payload);
                if (!fieldErrors) setMode('idle');
                return fieldErrors;
              }}
              onCancel={() => {
                setMode('idle');
              }}
            />
          )}
        </div>
      )}
    </li>
  );
}

function Confirm(props: {
  text: string;
  action: string;
  danger?: boolean;
  busy: boolean;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-navy-600 bg-navy-900 p-3">
      <p className="text-sm text-ink-50">{props.text}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          variant={props.danger ? 'danger' : 'primary'}
          busy={props.busy}
          onClick={() => void props.onConfirm()}
        >
          {props.action}
        </Button>
        <Button variant="secondary" disabled={props.busy} onClick={props.onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
