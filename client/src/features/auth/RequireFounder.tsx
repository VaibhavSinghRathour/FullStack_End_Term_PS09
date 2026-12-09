import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Alert } from '../../components/ui/Alert';
import { Spinner } from '../../components/ui/Spinner';
import { useAuth } from './authContext';

/** Route guard: only logged-in FOUNDERs see the children. The server enforces this too. */
export function RequireFounder({ children }: { children: ReactNode }) {
  const { status, user, refresh } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="grid min-h-dvh place-items-center text-ink-300">
        <Spinner label="Checking your session…" />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Alert tone="error" title="We couldn't check your session">
          <button type="button" className="underline" onClick={() => void refresh()}>
            Try again
          </button>
        </Alert>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== 'FOUNDER') {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Alert tone="info" title="Founder area">
          Startup profiles are only available to founder accounts.
        </Alert>
      </div>
    );
  }
  return children;
}
