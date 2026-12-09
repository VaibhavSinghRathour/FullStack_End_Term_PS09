import type { ApiHealthState } from '../hooks/useApiHealth';

const STATUS: Record<ApiHealthState, { label: string; dot: string; text: string }> = {
  loading: { label: 'Checking API…', dot: 'bg-ink-500 animate-pulse', text: 'text-ink-500' },
  online: { label: 'API online', dot: 'bg-teal-400', text: 'text-teal-400' },
  degraded: { label: 'API online · database offline', dot: 'bg-gold-400', text: 'text-gold-400' },
  offline: { label: 'API offline', dot: 'bg-coral-400', text: 'text-coral-400' },
};

export function ApiStatusBadge({ state }: { state: ApiHealthState }) {
  const status = STATUS[state];
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-2 rounded-full border border-navy-600 px-3 py-1 text-xs ${status.text}`}
    >
      <span className={`size-2 rounded-full ${status.dot}`} aria-hidden="true" />
      {status.label}
    </span>
  );
}
