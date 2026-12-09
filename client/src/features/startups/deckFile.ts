import { formatBytes } from '../../lib/format';

/** Mirrors the server limit; the server re-checks size, type and the PDF signature. */
export const MAX_DECK_BYTES = 15 * 1024 * 1024;

export function validateDeckFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith('.pdf') || (file.type !== '' && file.type !== 'application/pdf')) {
    return 'Please choose a PDF file.';
  }
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_DECK_BYTES) return `PDF must be ${formatBytes(MAX_DECK_BYTES)} or smaller.`;
  return null;
}
