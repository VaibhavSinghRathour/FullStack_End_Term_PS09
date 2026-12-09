import type { DraftField } from './startupTypes';

/**
 * Shows where an AI-drafted value came from: found in the deck (with page), inferred, or missing.
 * Labels are text (not colour alone) so the meaning is accessible.
 */
export function FieldStatusBadge({ field }: { field: DraftField | undefined }) {
  if (!field) return null;
  if (field.status === 'explicit') {
    const page = field.pages.length > 0 ? ` p.${field.pages.join(', ')}` : '';
    return (
      <span
        className="rounded-full border border-teal-400/40 px-2 py-0.5 text-xs text-teal-400"
        title={field.evidence ? `Deck: “${field.evidence}”` : undefined}
      >
        Found in deck{page}
      </span>
    );
  }
  if (field.status === 'inferred') {
    return (
      <span className="rounded-full border border-gold-400/40 px-2 py-0.5 text-xs text-gold-400">
        Inferred — please check
      </span>
    );
  }
  return (
    <span className="rounded-full border border-coral-400/40 px-2 py-0.5 text-xs text-coral-400">
      Not in deck
    </span>
  );
}
