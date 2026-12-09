import { useAuth } from '../features/auth/authContext';
import { ButtonLink } from './ButtonLink';
import { Logo } from './Logo';

export function SiteHeader() {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-navy-600/60 bg-navy-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-4">
          <a
            href="#investors"
            className="hidden rounded-lg px-2 py-1 text-sm text-ink-300 hover:text-ink-50 sm:inline"
          >
            Investors
          </a>
          <a
            href="#how-it-works"
            className="hidden rounded-lg px-2 py-1 text-sm text-ink-300 hover:text-ink-50 sm:inline"
          >
            How it works
          </a>
          {user ? (
            <ButtonLink to="/dashboard" variant="secondary">
              Dashboard
            </ButtonLink>
          ) : (
            <ButtonLink to="/login" variant="secondary">
              Log in
            </ButtonLink>
          )}
        </nav>
      </div>
    </header>
  );
}
