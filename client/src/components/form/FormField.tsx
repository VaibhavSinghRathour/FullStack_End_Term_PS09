import type { ReactNode } from 'react';

export const inputClass =
  'w-full min-w-0 rounded-xl border border-navy-600 bg-navy-900 px-3 py-2.5 text-sm text-ink-50 ' +
  'placeholder:text-ink-500 transition-colors focus:border-gold-400 focus:outline-none ' +
  'aria-[invalid=true]:border-coral-400';

interface FormFieldProps {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  badge?: ReactNode;
  children: ReactNode;
}

/** Label + control + hint/error, wired up for screen readers via ids. */
export function FormField({ id, label, hint, error, badge, children }: FormFieldProps) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-ink-50">
          {label}
        </label>
        {badge}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-coral-400">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
