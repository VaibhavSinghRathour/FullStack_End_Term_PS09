import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { ApiError } from '../lib/apiError.js';

export const MAX_PDF_PAGES = 100;
/** Hard cap on text sent onward (≈ 15k tokens). Longer decks are truncated and flagged. */
export const MAX_TEXT_CHARS = 60_000;
/** Below this many non-space characters we treat the deck as scanned/image-only. */
export const MIN_MEANINGFUL_CHARS = 30;
const EXTRACTION_TIMEOUT_MS = 30_000;

export interface PdfPageText {
  page: number;
  text: string;
}

export interface PdfTextResult {
  pageCount: number;
  pages: PdfPageText[];
  textChars: number;
  truncated: boolean;
  hasText: boolean;
}

export interface PdfTextLimits {
  maxPages?: number;
  maxChars?: number;
}

function classifyPdfError(err: unknown): ApiError {
  const name = err instanceof Error ? err.name : '';
  if (name === 'PasswordException') {
    return new ApiError(422, 'PDF_ENCRYPTED', 'This PDF is password-protected. Upload an unlocked copy.');
  }
  if (name === 'InvalidPDFException' || name === 'FormatError') {
    return new ApiError(422, 'PDF_MALFORMED', 'This PDF appears to be damaged or malformed.');
  }
  if (err instanceof ApiError) return err;
  return new ApiError(422, 'PDF_UNREADABLE', 'We could not read this PDF. Try exporting it again.');
}

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * Extracts plain text page by page with pdf.js. Nothing is rendered and no embedded JavaScript, forms
 * (XFA) or fonts are executed/loaded — only text content is read.
 */
export async function extractPdfText(buffer: Buffer, limits: PdfTextLimits = {}): Promise<PdfTextResult> {
  const maxPages = limits.maxPages ?? MAX_PDF_PAGES;
  const maxChars = limits.maxChars ?? MAX_TEXT_CHARS;

  const task = getDocument({
    data: new Uint8Array(buffer),
    verbosity: 0,
    stopAtErrors: true,
    enableXfa: false,
    disableFontFace: true,
    useSystemFonts: false,
    disableAutoFetch: true,
  });

  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ApiError(422, 'PDF_TIMEOUT', 'This PDF took too long to process.'));
    }, EXTRACTION_TIMEOUT_MS);
  });

  try {
    return await Promise.race([readPages(), timeout]);
  } catch (err) {
    throw classifyPdfError(err);
  } finally {
    clearTimeout(timer);
    await task.destroy().catch(() => undefined);
  }

  async function readPages(): Promise<PdfTextResult> {
    const doc = await task.promise;
    if (doc.numPages > maxPages) {
      throw new ApiError(
        422,
        'PDF_TOO_MANY_PAGES',
        `Pitch decks can have at most ${String(maxPages)} pages (this one has ${String(doc.numPages)}).`,
      );
    }

    const pages: PdfPageText[] = [];
    let used = 0;
    let truncated = false;
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      if (used >= maxChars) {
        truncated = true;
        break;
      }
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const raw = content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
      let text = normalize(raw);
      if (used + text.length > maxChars) {
        text = text.slice(0, maxChars - used);
        truncated = true;
      }
      used += text.length;
      pages.push({ page: pageNumber, text });
    }

    const meaningful = pages.reduce((sum, p) => sum + p.text.replace(/\s/g, '').length, 0);
    return {
      pageCount: doc.numPages,
      pages,
      textChars: used,
      truncated,
      hasText: meaningful >= MIN_MEANINGFUL_CHARS,
    };
  }
}
