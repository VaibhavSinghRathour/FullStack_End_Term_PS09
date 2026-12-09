import { useId, useState, type ChangeEvent } from 'react';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { toApiError } from '../../lib/apiError';
import { formatBytes } from '../../lib/format';
import { MAX_DECK_BYTES, validateDeckFile } from './deckFile';
import { uploadPitchDeck } from './startupApi';
import type { Extraction } from './startupTypes';

type Phase = { kind: 'idle' } | { kind: 'uploading'; percent: number } | { kind: 'extracting' };

export function DeckUpload({ onExtracted }: { onExtracted: (extraction: Extraction) => void }) {
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0] ?? null;
    setError(chosen ? validateDeckFile(chosen) : null);
    setFile(chosen);
  }

  async function handleUpload() {
    if (!file || validateDeckFile(file)) return;
    setError(null);
    setPhase({ kind: 'uploading', percent: 0 });
    try {
      const extraction = await uploadPitchDeck(file, (percent) => {
        setPhase(percent >= 100 ? { kind: 'extracting' } : { kind: 'uploading', percent });
      });
      onExtracted(extraction);
    } catch (err) {
      setError(toApiError(err).message);
      setPhase({ kind: 'idle' });
    }
  }

  const busy = phase.kind !== 'idle';

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-dashed border-navy-600 bg-navy-900 p-4 sm:p-6">
        <label htmlFor={inputId} className="text-sm font-medium text-ink-50">
          Pitch deck (PDF, up to {formatBytes(MAX_DECK_BYTES)}, 100 pages)
        </label>
        <input
          id={inputId}
          type="file"
          accept="application/pdf,.pdf"
          disabled={busy}
          onChange={handleChange}
          aria-invalid={!!error}
          className="mt-3 block w-full min-w-0 text-sm text-ink-300 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-700 file:px-3 file:py-2 file:text-ink-50"
        />
        {file && !error && (
          <p className="mt-2 truncate text-xs text-ink-500">
            {file.name} · {formatBytes(file.size)}
          </p>
        )}
        <p className="mt-3 text-xs text-ink-500">
          Text-based PDFs only (scanned images can't be read). Your deck is processed in memory and not
          stored.
        </p>
      </div>

      {error && <Alert tone="error" title={error} />}

      {phase.kind === 'uploading' && (
        <div>
          <div className="flex justify-between text-xs text-ink-300">
            <span>Uploading…</span>
            <span>{phase.percent}%</span>
          </div>
          <div
            className="mt-1 h-2 overflow-hidden rounded-full bg-navy-700"
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={phase.percent}
          >
            <div
              className="h-full bg-gold-400 transition-all"
              style={{ width: `${String(phase.percent)}%` }}
            />
          </div>
        </div>
      )}
      {phase.kind === 'extracting' && (
        <div className="text-sm text-ink-300">
          <Spinner label="Reading your deck and drafting a profile… this can take up to a minute." />
        </div>
      )}

      <Button
        onClick={() => void handleUpload()}
        disabled={!file || !!error}
        busy={busy}
        className="w-full sm:w-auto"
      >
        Upload and extract
      </Button>
    </div>
  );
}
