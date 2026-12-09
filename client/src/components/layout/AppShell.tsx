import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../features/auth/authContext';
import { Logo } from '../Logo';
import { Button } from '../ui/Button';

/** Layout for signed-in pages: compact header with Dashboard + Log out. */
export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
      void navigate('/', { replace: true });
    }
  }

  return (
    <div className="bg-arena min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-navy-600/60 bg-navy-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Logo />
          <nav aria-label="Account" className="flex min-w-0 items-center gap-1 sm:gap-3">
            <Link
              to="/dashboard"
              className="whitespace-nowrap rounded-lg px-2 py-1 text-sm text-ink-300 hover:text-ink-50"
            >
              Dashboard
            </Link>
            {user && (
              <span className="hidden max-w-40 truncate text-sm text-ink-500 sm:inline">{user.fullName}</span>
            )}
            <Button
              variant="ghost"
              busy={busy}
              onClick={() => void handleLogout()}
              className="whitespace-nowrap"
            >
              Log out
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
    </div>
  );
}
