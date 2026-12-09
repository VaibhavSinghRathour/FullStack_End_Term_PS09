import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ApiError } from '../lib/apiError.js';

export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
export const DECK_FIELD = 'deck';

/**
 * Files are held in MEMORY only (never written to disk), so there are no temp files to leak or clean up
 * and the client-supplied filename is never used as a path.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES, files: 1, fields: 5, parts: 6, fieldSize: 1024 },
  fileFilter: (_req, file, accept) => {
    const isPdfName = /\.pdf$/i.test(file.originalname);
    const isPdfMime = file.mimetype === 'application/pdf';
    if (!isPdfName || !isPdfMime) {
      accept(new ApiError(415, 'UNSUPPORTED_FILE_TYPE', 'Only PDF files (.pdf) are accepted'));
      return;
    }
    accept(null, true);
  },
}).single(DECK_FIELD);

/** Runs multer and converts its errors into our standard API errors. */
export function receiveDeck(req: Request, res: Response, next: NextFunction): void {
  upload(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new ApiError(413, 'FILE_TOO_LARGE', 'PDF must be 15 MB or smaller'));
        return;
      }
      next(
        new ApiError(
          400,
          'UPLOAD_ERROR',
          `Upload rejected: send exactly one PDF in the "${DECK_FIELD}" field`,
        ),
      );
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

const PDF_SIGNATURE = Buffer.from('%PDF-', 'latin1');

/** Throws unless the upload exists and its bytes actually start with the PDF signature. */
export function assertPdfUpload(file: Express.Multer.File | undefined): asserts file is Express.Multer.File {
  if (!file) throw new ApiError(400, 'NO_FILE', `Attach a PDF in the "${DECK_FIELD}" field`);
  if (file.size === 0) throw new ApiError(400, 'EMPTY_FILE', 'The uploaded file is empty');
  if (!file.buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)) {
    throw new ApiError(415, 'INVALID_PDF_SIGNATURE', 'The file is not a real PDF (missing PDF signature)');
  }
}

/**
 * Display-only label derived from the client's filename: no directories, no control characters,
 * limited charset and length. It is NEVER used to build a filesystem path.
 */
export function safeDisplayName(originalName: string): string {
  const base = originalName.split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[^\w.\- ()]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  return cleaned === '' || cleaned === '.pdf' ? 'pitch-deck.pdf' : cleaned;
}
