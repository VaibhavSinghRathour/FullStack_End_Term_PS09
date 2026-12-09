import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ButtonLink } from '../components/ButtonLink';
import { AppShell } from '../components/layout/AppShell';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../features/auth/authContext';
import { listMyStartups } from '../features/startups/startupApi';
import type { Startup } from '../features/startups/startupTypes';
import { toApiError } from '../lib/apiError';
import { formatDate, formatRupees } from '../lib/format';

type State =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; startups: Startup[] };

export function DashboardPage() {
  const { user } = useAuth();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    listMyStartups().then(
      (startups) => {
        if (active) setState({ kind: 'ready', startups });
      },
      (err: unknown) => {
        if (active) setState({ kind: 'error', message: toApiError(err).message });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-ink-300">
            Welcome{user ? `, ${user.fullName.split(' ')[0] ?? ''}` : ''}
          </p>
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">Your startups</h1>
        </div>
        <ButtonLink to="/startups/new">New startup</ButtonLink>
      </div>

      <div className="mt-6">
        {state.kind === 'loading' && (
          <div className="py-12 text-center text-ink-300">
            <Spinner label="Loading your startups…" />
          </div>
        )}
        {state.kind === 'error' && (
          <Alert tone="error" title="Couldn't load your startups">
            {state.message}{' '}
            <button type="button" className="underline" onClick={retry}>
              Try again
            </button>
          </Alert>
        )}
        {state.kind === 'ready' && state.startups.length === 0 && (
          <div className="rounded-2xl border border-dashed border-navy-600 p-8 text-center">
            <h2 className="font-display text-lg font-semibold">No startups yet</h2>
            <p className="mt-2 text-sm text-ink-300">
              Upload your pitch deck or fill in a short form to build the profile the investors will grill you
              on.
            </p>
            <div className="mt-5 flex justify-center">
              <ButtonLink to="/startups/new">Create your first startup</ButtonLink>
            </div>
          </div>
        )}
        {state.kind === 'ready' && state.startups.length > 0 && (
          <ul className="grid gap-3">
            {state.startups.map((s) => (
              <li key={s.id}>
                <Link
                  to={`/startups/${s.id}`}
                  className="block rounded-2xl border border-navy-600 bg-navy-800/70 p-4 transition-colors hover:border-gold-400/60 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="min-w-0 truncate font-display text-lg font-semibold">{s.name}</h2>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs ${
                        s.profileStatus === 'COMPLETE'
                          ? 'border-teal-400/40 text-teal-400'
                          : 'border-gold-400/40 text-gold-400'
                      }`}
                    >
                      {s.profileStatus === 'COMPLETE' ? 'Ready to pitch' : 'Incomplete'}
                    </span>
                  </div>
                  {s.tagline && <p className="mt-1 line-clamp-2 text-sm text-ink-300">{s.tagline}</p>}
                  <p className="mt-3 text-xs text-ink-500">
                    Ask {formatRupees(s.fundingRequirementRupees)} · Created {formatDate(s.createdAt)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
