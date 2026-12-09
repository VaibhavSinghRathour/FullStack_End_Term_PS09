import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ButtonLink } from '../components/ButtonLink';
import { AppShell } from '../components/layout/AppShell';
import { StartupForm } from '../features/startups/StartupForm';
import { StartupLoadState } from '../features/startups/StartupLoadState';
import { updateStartup } from '../features/startups/startupApi';
import { formFromStartup, toPayload, type StartupFormValues } from '../features/startups/startupFormSchema';
import { useStartup } from '../features/startups/useStartup';
import { toApiError } from '../lib/apiError';

export function EditStartupPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state, reload } = useStartup(id);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(values: StartupFormValues) {
    if (!id) return;
    setServerError(null);
    try {
      await updateStartup(id, toPayload(values));
      void navigate(`/startups/${id}`);
    } catch (err) {
      const info = toApiError(err);
      setFieldErrors(info.fieldErrors);
      setServerError(info.message);
    }
  }

  return (
    <AppShell>
      <Link to={id ? `/startups/${id}` : '/dashboard'} className="text-sm text-ink-300 hover:text-ink-50">
        ← Back to profile
      </Link>
      <h1 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Edit profile</h1>
      <div className="mt-6">
        {state.kind === 'ready' ? (
          <StartupForm
            defaultValues={formFromStartup(state.startup)}
            submitLabel="Save changes"
            onSubmit={handleSubmit}
            serverError={serverError}
            serverFieldErrors={fieldErrors}
            secondaryAction={
              <ButtonLink to={`/startups/${state.startup.id}`} variant="secondary">
                Cancel
              </ButtonLink>
            }
          />
        ) : (
          <StartupLoadState state={state} onRetry={reload} />
        )}
      </div>
    </AppShell>
  );
}
