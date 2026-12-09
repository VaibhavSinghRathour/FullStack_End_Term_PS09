import { useEffect, useState } from 'react';
import { fetchHealth } from '../lib/api';

/** `degraded` = the API responds but its database is unavailable. */
export type ApiHealthState = 'loading' | 'online' | 'degraded' | 'offline';

/** Checks the backend health endpoint once on mount. */
export function useApiHealth(): ApiHealthState {
  const [state, setState] = useState<ApiHealthState>('loading');

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then((health) => {
        setState(health.status === 'ok' ? 'online' : 'degraded');
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('offline');
      });
    return () => {
      controller.abort();
    };
  }, []);

  return state;
}
