import { describe, expect, it } from 'vitest';
import { MAX_DECK_BYTES, validateDeckFile } from './deckFile';

const fileOf = (name: string, size: number, type = 'application/pdf') => {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('validateDeckFile', () => {
  it('accepts a normal PDF', () => {
    expect(validateDeckFile(fileOf('deck.pdf', 1000))).toBeNull();
  });

  it('rejects non-PDF files by extension or type', () => {
    expect(validateDeckFile(fileOf('deck.pptx', 1000))).toMatch(/PDF/);
    expect(validateDeckFile(fileOf('deck.pdf', 1000, 'image/png'))).toMatch(/PDF/);
  });

  it('rejects empty and oversized files', () => {
    expect(validateDeckFile(fileOf('deck.pdf', 0))).toMatch(/empty/);
    expect(validateDeckFile(fileOf('deck.pdf', MAX_DECK_BYTES + 1))).toMatch(/15\.0 MB/);
  });
});
