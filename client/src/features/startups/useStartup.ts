import { useEffect, useState } from 'react';
import { toApiError, type ApiErrorInfo } from '../../lib/apiError';
import { getStartup } from './startupApi';
import type { Startup } from './startupTypes';

export type StartupState =
  { kind: 'loading' } | { kind: 'error'; error: ApiErrorInfo } | { kind: 'ready'; startup: Startup };

/** Loads one of the current founder's startups, with loading/error states and a retry function. */
export function useStartup(id: string | undefined) {
  const [state, setState] = useState<StartupState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getStartup(id).then(
      (startup) => {
        if (active) setState({ kind: 'ready', startup });
      },
      (err: unknown) => {
        if (active) setState({ kind: 'error', error: toApiError(err) });
      },
    );
    return () => {
      active = false;
    };
  }, [id, attempt]);

  function reload() {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }

  return { state, reload };
}
