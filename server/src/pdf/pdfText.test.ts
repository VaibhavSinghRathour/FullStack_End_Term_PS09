import { describe, expect, it } from 'vitest';
import { makePdf } from '../test/makePdf.js';
import { extractPdfText } from './pdfText.js';

const encrypted = () =>
  Buffer.from(
    makePdf([['secret']])
      .toString('latin1')
      .replace(
        '/Root 1 0 R',
        '/Root 1 0 R /Encrypt << /Filter /Standard /V 1 /R 2 /O (aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa) ' +
          '/U (bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb) /P -4 >> /ID [<0123456789abcdef0123456789abcdef> <0123456789abcdef0123456789abcdef>]',
      ),
    'latin1',
  );

describe('extractPdfText', () => {
  it('extracts normalized text page by page', async () => {
    const result = await extractPdfText(
      makePdf([['Acme Farms', 'Farm to table   marketplace'], ['Raising Rs 50 lakh']]),
    );
    expect(result.pageCount).toBe(2);
    expect(result.pages).toEqual([
      { page: 1, text: 'Acme Farms Farm to table marketplace' },
      { page: 2, text: 'Raising Rs 50 lakh' },
    ]);
    expect(result.hasText).toBe(true);
    expect(result.truncated).toBe(false);
  });

  it('reports image-only / scanned decks as having no text', async () => {
    const result = await extractPdfText(makePdf([[], [], []]));
    expect(result.pageCount).toBe(3);
    expect(result.hasText).toBe(false);
    expect(result.textChars).toBe(0);
  });

  it('treats almost-empty decks (a stray page number) as no text', async () => {
    const result = await extractPdfText(makePdf([['1'], ['2']]));
    expect(result.hasText).toBe(false);
  });

  it('truncates text beyond the character limit and flags it', async () => {
    // Several short lines per page (pdf.js ignores text placed outside the visible page area).
    const page = Array.from({ length: 6 }, () => 'word '.repeat(10).trim());
    const result = await extractPdfText(makePdf([page, page, page]), { maxChars: 400 });
    expect(result.textChars).toBe(400);
    expect(result.pages.map((p) => p.text).join('').length).toBe(400);
    expect(result.truncated).toBe(true);
  });

  it('rejects decks with too many pages', async () => {
    await expect(extractPdfText(makePdf([['a'], ['b'], ['c']]), { maxPages: 2 })).rejects.toMatchObject({
      status: 422,
      code: 'PDF_TOO_MANY_PAGES',
    });
  });

  it('rejects malformed PDFs', async () => {
    await expect(extractPdfText(Buffer.from('%PDF-1.4\nthis is not really a pdf'))).rejects.toMatchObject({
      status: 422,
      code: 'PDF_MALFORMED',
    });
    await expect(extractPdfText(makePdf([['hello world']]).subarray(0, 120))).rejects.toMatchObject({
      code: 'PDF_MALFORMED',
    });
  });

  it('rejects password-protected PDFs', async () => {
    await expect(extractPdfText(encrypted())).rejects.toMatchObject({ status: 422, code: 'PDF_ENCRYPTED' });
  });
});
