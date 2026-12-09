import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ButtonLink } from '../components/ButtonLink';
import { AppShell } from '../components/layout/AppShell';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { StartPitchCard } from '../features/pitch/StartPitchCard';
import { StartupDetails } from '../features/startups/StartupDetails';
import { StartupLoadState } from '../features/startups/StartupLoadState';
import { deleteStartup } from '../features/startups/startupApi';
import { FIELD_LABELS } from '../features/startups/startupFields';
import type { Startup } from '../features/startups/startupTypes';
import { useStartup } from '../features/startups/useStartup';
import { toApiError } from '../lib/apiError';
import { formatBasisPoints, formatBytes, formatDate, formatRupees } from '../lib/format';

export function StartupPage() {
  const { id } = useParams();
  const { state, reload } = useStartup(id);

  return (
    <AppShell>
      <Link to="/dashboard" className="text-sm text-ink-300 hover:text-ink-50">
        ← Dashboard
      </Link>
      <div className="mt-4">
        {state.kind === 'ready' ? (
          <StartupView startup={state.startup} />
        ) : (
          <StartupLoadState state={state} onRetry={reload} />
        )}
      </div>
    </AppShell>
  );
}

function StartupView({ startup }: { startup: Startup }) {
  const navigate = useNavigate();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteStartup(startup.id);
      void navigate('/dashboard', { replace: true });
    } catch (err) {
      setDeleteError(toApiError(err).message);
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words font-display text-2xl font-semibold sm:text-3xl">{startup.name}</h1>
          {startup.tagline && <p className="mt-1 text-ink-300">{startup.tagline}</p>}
        </div>
        <ButtonLink to={`/startups/${startup.id}/edit`} variant="secondary">
          Edit profile
        </ButtonLink>
      </div>

      {startup.profileStatus === 'INCOMPLETE' ? (
        <Alert tone="warning" title="Profile incomplete">
          Add these before entering the arena:{' '}
          {startup.missingFields.map((k) => FIELD_LABELS[k] ?? k).join(', ')}.
        </Alert>
      ) : (
        <Alert tone="success" title="Profile complete — ready to pitch." />
      )}

      <section className="grid gap-3 sm:grid-cols-3" aria-label="The ask">
        <Stat label="Asking for" value={formatRupees(startup.fundingRequirementRupees)} />
        <Stat label="Valuation" value={formatRupees(startup.proposedValuationRupees)} />
        <Stat label="Equity offered" value={formatBasisPoints(startup.derived.impliedEquityBasisPoints)} />
      </section>

      <StartPitchCard startupId={startup.id} profileComplete={startup.profileStatus === 'COMPLETE'} />

      <StartupDetails values={startup} />

      <section className="rounded-2xl border border-navy-600 bg-navy-800/70 p-4 text-sm text-ink-300 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-ink-50">Source</h2>
        <p className="mt-2">
          {startup.source === 'PDF_EXTRACTION'
            ? 'Drafted from a pitch deck and confirmed by you'
            : 'Entered manually'}{' '}
          on {formatDate(startup.confirmedAt)}.
        </p>
        {startup.pitchDeck && (
          <p className="mt-1 break-words">
            Deck: {startup.pitchDeck.originalName} · {startup.pitchDeck.pageCount} pages ·{' '}
            {formatBytes(startup.pitchDeck.sizeBytes)}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-coral-400/30 p-4 sm:p-6">
        <h2 className="font-display text-lg font-semibold">Delete startup</h2>
        <p className="mt-1 text-sm text-ink-300">This permanently removes the profile.</p>
        {deleteError && (
          <div className="mt-3">
            <Alert tone="error" title={deleteError} />
          </div>
        )}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          {confirmingDelete ? (
            <>
              <Button variant="danger" busy={deleting} onClick={() => void handleDelete()}>
                Yes, delete permanently
              </Button>
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => {
                  setConfirmingDelete(false);
                }}
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button
              variant="danger"
              onClick={() => {
                setConfirmingDelete(true);
              }}
            >
              Delete startup
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-navy-600 bg-navy-800/70 p-4">
      <p className="text-xs uppercase tracking-wide text-ink-500">{label}</p>
      <p className="mt-1 break-words font-mono text-lg text-gold-400">{value}</p>
    </div>
  );
}
