import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AppShell } from '../components/layout/AppShell';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { ConfirmProfile } from '../features/startups/ConfirmProfile';
import { DeckUpload } from '../features/startups/DeckUpload';
import { StartupForm } from '../features/startups/StartupForm';
import { createStartup } from '../features/startups/startupApi';
import {
  EMPTY_FORM,
  formFromDraft,
  toPayload,
  type StartupFormValues,
} from '../features/startups/startupFormSchema';
import type { Extraction } from '../features/startups/startupTypes';
import { toApiError } from '../lib/apiError';

type Step = 'choose' | 'upload' | 'form' | 'confirm';

const FAILURE_MESSAGES: Record<string, string> = {
  NO_TEXT: "We couldn't find readable text in this PDF (it may be scanned images).",
  AI_NOT_CONFIGURED: 'AI extraction is not configured on this server.',
  AI_RATE_LIMITED: 'The AI service is busy right now.',
  AI_TIMEOUT: 'The AI took too long to respond.',
};

function extractionNotice(extraction: Extraction): { tone: 'warning' | 'info'; title: string } | null {
  if (extraction.status === 'EXTRACTED') {
    return { tone: 'info', title: 'Draft ready — review every field. Nothing is saved until you confirm.' };
  }
  const reason =
    FAILURE_MESSAGES[extraction.status === 'NO_TEXT' ? 'NO_TEXT' : (extraction.failureCode ?? '')] ??
    "We couldn't draft a profile from this deck.";
  return {
    tone: 'warning',
    title: `${reason} Please fill in the form manually — your deck will still be attached.`,
  };
}

export function NewStartupPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('choose');
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [values, setValues] = useState<StartupFormValues>(EMPTY_FORM);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function handleExtracted(result: Extraction) {
    setExtraction(result);
    setValues(result.draft ? formFromDraft(result.draft) : EMPTY_FORM);
    setStep('form');
  }

  async function handleConfirm() {
    setSaveError(null);
    try {
      const startup = await createStartup(
        toPayload(values),
        extraction ? { deckExtractionId: extraction.id } : {},
      );
      void navigate(`/startups/${startup.id}`, { replace: true });
    } catch (err) {
      const info = toApiError(err);
      if (Object.keys(info.fieldErrors).length > 0) {
        setFieldErrors(info.fieldErrors);
        setStep('form');
      }
      setSaveError(info.message);
    }
  }

  const notice = extraction ? extractionNotice(extraction) : null;

  return (
    <AppShell>
      <Link to="/dashboard" className="text-sm text-ink-300 hover:text-ink-50">
        ← Dashboard
      </Link>
      <h1 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">
        {step === 'confirm' ? 'Confirm your profile' : 'Create a startup'}
      </h1>

      <div className="mt-6">
        {step === 'choose' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceCard
              title="Upload a pitch deck"
              text="We'll read your PDF and draft a profile for you to review and edit."
              action="Upload PDF"
              onClick={() => {
                setStep('upload');
              }}
            />
            <ChoiceCard
              title="Fill in manually"
              text="No deck? Answer a few sections about your business instead."
              action="Start form"
              variant="secondary"
              onClick={() => {
                setExtraction(null);
                setValues(EMPTY_FORM);
                setStep('form');
              }}
            />
          </div>
        )}

        {step === 'upload' && (
          <div className="space-y-4">
            <DeckUpload onExtracted={handleExtracted} />
            <Button
              variant="ghost"
              onClick={() => {
                setStep('choose');
              }}
            >
              ← Back
            </Button>
          </div>
        )}

        {step === 'form' && (
          <div className="space-y-4">
            {notice && <Alert tone={notice.tone} title={notice.title} />}
            {extraction?.deck.truncated && (
              <Alert tone="warning" title="Only the first part of this long deck was read." />
            )}
            {extraction && extraction.warnings.length > 0 && (
              <Alert tone="warning" title="Things to double-check">
                <ul className="list-disc space-y-1 pl-5">
                  {extraction.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Alert>
            )}
            <StartupForm
              key={extraction?.id ?? 'manual'}
              defaultValues={values}
              draft={extraction?.draft}
              serverFieldErrors={fieldErrors}
              submitLabel="Review profile"
              onSubmit={(v) => {
                setValues(v);
                setSaveError(null);
                setStep('confirm');
              }}
            />
          </div>
        )}

        {step === 'confirm' && (
          <ConfirmProfile
            payload={toPayload(values)}
            fromDeck={extraction?.status === 'EXTRACTED'}
            error={saveError}
            onBack={() => {
              setStep('form');
            }}
            onConfirm={handleConfirm}
          />
        )}
      </div>
    </AppShell>
  );
}

interface ChoiceCardProps {
  title: string;
  text: string;
  action: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

function ChoiceCard({ title, text, action, onClick, variant = 'primary' }: ChoiceCardProps) {
  return (
    <div className="flex flex-col rounded-2xl border border-navy-600 bg-navy-800/70 p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <p className="mt-2 flex-1 text-sm text-ink-300">{text}</p>
      <Button variant={variant} onClick={onClick} className="mt-5 w-full sm:w-auto">
        {action}
      </Button>
    </div>
  );
}
