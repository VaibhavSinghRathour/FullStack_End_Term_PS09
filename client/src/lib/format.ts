/**
 * Presentation-only formatting utilities.
 *
 * These functions never calculate financial values — they only format integer rupees
 * and integer basis points that the server already computed and validated (`rules.md` #2).
 */

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/**
 * Formats an integer rupee amount using Indian numbering (`en-IN` INR) with no decimals,
 * returning an em-dash (`—`) when missing.
 */
export function formatRupees(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : inr.format(value);
}

/**
 * Formats a server-computed rate in basis points (`1000` -> `10.00%`), returning `—` when nullish.
 */
export function formatBasisPoints(bps: number | null | undefined): string {
  if (bps === null || bps === undefined) return '—';
  return `${String(Math.trunc(bps / 100))}.${String(bps % 100).padStart(2, '0')}%`;
}

/** Basis points as the text for a percent input (1250 → "12.5"). Pure string work, no financial maths. */
export function basisPointsToPercentInput(bps: number): string {
  const whole = String(Math.trunc(bps / 100));
  const fraction = String(bps % 100)
    .padStart(2, '0')
    .replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

/** Formats a byte count into human-readable `B`, `KB`, or `MB` strings. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Formats an ISO-8601 timestamp into an `en-IN` short date string. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
