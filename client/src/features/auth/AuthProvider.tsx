import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchCurrentUser, loginRequest, logoutRequest, registerRequest, type User } from './authApi';
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext';

/** Holds the current user. The session itself lives in an httpOnly cookie the browser JS cannot read. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const apply = useCallback((current: User | null) => {
    setUser(current);
    setStatus(current ? 'authenticated' : 'anonymous');
  }, []);
  const fail = useCallback(() => {
    setUser(null);
    setStatus('error');
  }, []);

  const refresh = useCallback(async () => {
    setStatus('loading');
    await fetchCurrentUser().then(apply, fail);
  }, [apply, fail]);

  useEffect(() => {
    fetchCurrentUser().then(apply, fail);
  }, [apply, fail]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      refresh,
      login: async (input) => {
        setUser(await loginRequest(input));
        setStatus('authenticated');
      },
      register: async (input) => {
        setUser(await registerRequest(input));
        setStatus('authenticated');
      },
      logout: async () => {
        await logoutRequest().catch(() => undefined);
        setUser(null);
        setStatus('anonymous');
      },
    }),
    [status, user, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
