import { formatRupees } from '../../lib/format';
import {
  FORM_SECTIONS,
  MONEY_KEYS,
  PROFITABILITY_LABELS,
  STAGE_LABELS,
  type ProfileKey,
} from './startupFields';

type Values = Partial<Record<ProfileKey, string | number | null>>;

function display(key: string, value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null;
  if ((MONEY_KEYS as readonly string[]).includes(key)) return formatRupees(Number(value));
  if (key === 'stage') return STAGE_LABELS[value as keyof typeof STAGE_LABELS];
  if (key === 'profitabilityStatus') return PROFITABILITY_LABELS[value as keyof typeof PROFITABILITY_LABELS];
  return String(value);
}

/** Read-only, sectioned view of a profile. Empty fields are shown as "Not provided". */
export function StartupDetails({ values, highlight = [] }: { values: Values; highlight?: string[] }) {
  return (
    <div className="space-y-4">
      {FORM_SECTIONS.map((section) => (
        <section key={section.title} className="rounded-2xl border border-navy-600 bg-navy-800/70 p-4 sm:p-6">
          <h2 className="font-display text-lg font-semibold">{section.title}</h2>
          <dl className="mt-3 grid gap-3">
            {section.fields.map((field) => {
              const text = display(field.key, values[field.key]);
              const flagged = highlight.includes(field.key);
              return (
                <div key={field.key} className="min-w-0">
                  <dt className="text-xs uppercase tracking-wide text-ink-500">
                    {field.label}
                    {flagged && (
                      <span className="ml-2 normal-case tracking-normal text-coral-400">
                        · needed to pitch
                      </span>
                    )}
                  </dt>
                  <dd
                    className={`mt-0.5 whitespace-pre-line break-words text-sm ${text ? 'text-ink-50' : 'text-ink-500 italic'}`}
                  >
                    {text ?? 'Not provided'}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
