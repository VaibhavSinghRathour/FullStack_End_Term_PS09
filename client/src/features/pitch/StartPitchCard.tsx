import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { toApiError } from '../../lib/apiError';
import { listPitchSessions, startPitch } from './pitchApi';
import type { PitchSummary } from './pitchTypes';

/** Start a new pitch, or resume the unfinished one, for a startup. */
export function StartPitchCard({
  startupId,
  profileComplete,
}: {
  startupId: string;
  profileComplete: boolean;
}) {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<PitchSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    listPitchSessions(startupId).then(
      (list) => {
        if (active) setSessions(list);
      },
      () => {
        if (active) setSessions([]);
      },
    );
    return () => {
      active = false;
    };
  }, [startupId]);

  const unfinished = sessions?.find((s) => s.status === 'IN_PROGRESS');
  const finished = sessions?.filter((s) => s.status === 'COMPLETED') ?? [];

  async function handleStart() {
    setBusy(true);
    setError(null);
    try {
      const { session } = await startPitch(startupId);
      void navigate(`/pitch/${session.id}`);
    } catch (err) {
      setError(toApiError(err).message);
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-gold-400/40 bg-navy-800/70 p-4 sm:p-6">
      <h2 className="font-display text-lg font-semibold">Pitch room</h2>
      <p className="mt-1 text-sm text-ink-300">
        Three rounds, up to 10 questions from five investors — one at a time.
      </p>
      {error && (
        <div className="mt-3">
          <Alert tone="error" title={error} />
        </div>
      )}
      {!profileComplete && (
        <p className="mt-3 text-sm text-gold-400">
          Complete the missing profile details to enter the pitch room.
        </p>
      )}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button onClick={() => void handleStart()} busy={busy} disabled={!profileComplete && !unfinished}>
          {unfinished ? `Resume pitch (${String(unfinished.questionsAsked)} asked)` : 'Enter the pitch room'}
        </Button>
        {finished[0] && (
          <Link to={`/pitch/${finished[0].id}/offers`} className="text-sm text-gold-400 hover:underline">
            View offers from your last pitch
          </Link>
        )}
      </div>
    </section>
  );
}
