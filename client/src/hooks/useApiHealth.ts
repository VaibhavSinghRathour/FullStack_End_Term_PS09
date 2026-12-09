import { useEffect, useState } from 'react';
import { fetchHealth } from '../lib/api';

export type ApiHealthState = 'loading' | 'online' | 'offline';

/** Checks the backend health endpoint once on mount. */
export function useApiHealth(): ApiHealthState {
  const [state, setState] = useState<ApiHealthState>('loading');

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then(() => {
        setState('online');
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
