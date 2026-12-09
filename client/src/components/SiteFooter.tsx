import { useApiHealth } from '../hooks/useApiHealth';
import { ApiStatusBadge } from './ApiStatusBadge';

export function SiteFooter() {
  const health = useApiHealth();

  return (
    <footer className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-xs text-ink-500">
          All investors are original fictional characters. AI feedback is a simulation for learning and
          practice — not financial advice.
        </p>
        <ApiStatusBadge state={health} />
      </div>
    </footer>
  );
}
