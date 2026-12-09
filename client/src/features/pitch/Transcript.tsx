import { INVESTOR_ACCENT } from '../../components/investorAccent';
import { INVESTORS } from '../../data/investors';
import type { PitchSession } from './pitchTypes';

const nameOf = (id: string) => INVESTORS.find((i) => i.id === id)?.name ?? id;

/** Collapsible record of every question and answer so far. */
export function Transcript({
  session,
  defaultOpen = false,
}: {
  session: PitchSession;
  defaultOpen?: boolean;
}) {
  const entries = session.transcript;
  return (
    <details open={defaultOpen} className="group rounded-2xl border border-navy-600 bg-navy-800/70">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 font-medium sm:px-6">
        <span>Conversation transcript ({entries.length})</span>
        <span className="text-ink-500 transition-transform group-open:rotate-180" aria-hidden="true">
          ▾
        </span>
      </summary>
      <div className="border-t border-navy-600 p-4 sm:px-6">
        {entries.length === 0 ? (
          <p className="text-sm text-ink-500">No questions yet.</p>
        ) : (
          <ol className="space-y-4">
            {entries.map((entry, index) => (
              <li key={entry.turnId} className="min-w-0 text-sm">
                <p className="text-xs text-ink-500">
                  Q{index + 1} · Round {entry.round}
                </p>
                <p className="mt-1 break-words">
                  <span className={`font-semibold ${INVESTOR_ACCENT[entry.investorId].text}`}>
                    {nameOf(entry.investorId)}:
                  </span>{' '}
                  <span className="text-ink-50">{entry.question}</span>
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-ink-300">
                  <span className="font-semibold text-ink-50">You:</span>{' '}
                  {entry.answer ?? <span className="italic text-ink-500">Not answered</span>}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </details>
  );
}
