import type { ReactNode } from 'react';

type Tone = 'error' | 'warning' | 'info' | 'success';

const TONES: Record<Tone, string> = {
  error: 'border-coral-400/40 bg-coral-400/10 text-coral-400',
  warning: 'border-gold-400/40 bg-gold-400/10 text-gold-400',
  info: 'border-sky-400/40 bg-sky-400/10 text-sky-400',
  success: 'border-teal-400/40 bg-teal-400/10 text-teal-400',
};

export function Alert({ tone, title, children }: { tone: Tone; title?: string; children?: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm ${TONES[tone]}`}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? 'mt-1 text-ink-300' : 'text-ink-300'}>{children}</div>}
    </div>
  );
}
