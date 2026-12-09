import { ButtonLink } from '../../components/ButtonLink';
import { Alert } from '../../components/ui/Alert';
import { Spinner } from '../../components/ui/Spinner';
import type { StartupState } from './useStartup';

/** Loading / not-found / error view shared by the startup detail and edit pages. */
export function StartupLoadState({ state, onRetry }: { state: StartupState; onRetry: () => void }) {
  if (state.kind === 'loading') {
    return (
      <div className="py-12 text-center text-ink-300">
        <Spinner label="Loading startup…" />
      </div>
    );
  }
  if (state.kind === 'error' && state.error.code === 'STARTUP_NOT_FOUND') {
    return (
      <div className="space-y-4">
        <Alert tone="info" title="Startup not found">
          It may have been deleted, or it belongs to another account.
        </Alert>
        <ButtonLink to="/dashboard" variant="secondary">
          Back to dashboard
        </ButtonLink>
      </div>
    );
  }
  if (state.kind === 'error') {
    return (
      <Alert tone="error" title="Couldn't load this startup">
        {state.error.message}{' '}
        <button type="button" className="underline" onClick={onRetry}>
          Try again
        </button>
      </Alert>
    );
  }
  return null;
}
