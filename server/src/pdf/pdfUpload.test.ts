import { describe, expect, it } from 'vitest';
import { assertPdfUpload, safeDisplayName } from './pdfUpload.js';

const file = (buffer: Buffer) => ({ buffer, size: buffer.length }) as Express.Multer.File;

describe('assertPdfUpload', () => {
  it('accepts bytes that start with the PDF signature', () => {
    expect(() => {
      assertPdfUpload(file(Buffer.from('%PDF-1.7\n...')));
    }).not.toThrow();
  });

  it('rejects a missing or empty file', () => {
    expect(() => {
      assertPdfUpload(undefined);
    }).toThrow(expect.objectContaining({ code: 'NO_FILE' }) as Error);
    expect(() => {
      assertPdfUpload(file(Buffer.alloc(0)));
    }).toThrow(expect.objectContaining({ code: 'EMPTY_FILE' }) as Error);
  });

  it('rejects files renamed to .pdf that are not PDFs (signature check)', () => {
    for (const content of [
      '<html><script>alert(1)</script>',
      'PK\u0003\u0004zip',
      'MZ executable',
      ' %PDF-1.4',
    ]) {
      expect(() => {
        assertPdfUpload(file(Buffer.from(content)));
      }).toThrow(expect.objectContaining({ status: 415, code: 'INVALID_PDF_SIGNATURE' }) as Error);
    }
  });
});

describe('safeDisplayName', () => {
  it('strips directories and dangerous characters', () => {
    expect(safeDisplayName('../../etc/passwd.pdf')).toBe('passwd.pdf');
    expect(safeDisplayName('C:\\Windows\\System32\\evil.pdf')).toBe('evil.pdf');
    // "/" inside "</script>" is treated as a path separator, so only the last segment remains.
    expect(safeDisplayName('<script>alert(1)</script>.pdf')).toBe('script_.pdf');
    expect(safeDisplayName('<img src=x onerror=alert(1)>.pdf')).toBe('_img src_x onerror_alert(1)_.pdf');
    expect(safeDisplayName('deck\u0000\u202e.pdf')).toBe('deck_.pdf');
  });

  it('limits length and falls back to a default name', () => {
    expect(safeDisplayName(`${'a'.repeat(300)}.pdf`).length).toBe(100);
    expect(safeDisplayName('')).toBe('pitch-deck.pdf');
    expect(safeDisplayName('.pdf')).toBe('pitch-deck.pdf');
  });
});
