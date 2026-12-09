import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ButtonLink } from '../components/ButtonLink';
import { INVESTOR_ACCENT } from '../components/investorAccent';
import { AppShell } from '../components/layout/AppShell';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { INVESTORS } from '../data/investors';
import { AnswerForm } from '../features/pitch/AnswerForm';
import { InvestorPanel } from '../features/pitch/InvestorPanel';
import {
  endPitchSession,
  getPitchSession,
  requestNextQuestion,
  submitPitchAnswer,
} from '../features/pitch/pitchApi';
import type { PitchSession } from '../features/pitch/pitchTypes';
import { Transcript } from '../features/pitch/Transcript';
import { toApiError, type ApiErrorInfo } from '../lib/apiError';

export function PitchRoomPage() {
  const { sessionId = '' } = useParams();
  const [session, setSession] = useState<PitchSession | null>(null);
  const [loadError, setLoadError] = useState<ApiErrorInfo | null>(null);
  const [aiError, setAiError] = useState<ApiErrorInfo | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Load (or reload) the session.
  useEffect(() => {
    let active = true;
    getPitchSession(sessionId).then(
      (s) => {
        if (active) setSession(s);
      },
      (err: unknown) => {
        if (active) setLoadError(toApiError(err));
      },
    );
    return () => {
      active = false;
    };
  }, [sessionId, attempt]);

  // Whenever no question is open, ask the server for the next one. The server picks the investor.
  const needsQuestion = session?.phase === 'AWAITING_QUESTION' && !aiError;
  useEffect(() => {
    if (!needsQuestion) return;
    let active = true;
    requestNextQuestion(sessionId).then(
      (s) => {
        if (active) setSession(s);
      },
      (err: unknown) => {
        if (!active) return;
        const info = toApiError(err);
        // Someone else (another tab) moved the pitch on — just reload it.
        if (info.code === 'SESSION_CONFLICT' || info.code === 'SESSION_COMPLETED') setAttempt((n) => n + 1);
        else setAiError(info);
      },
    );
    return () => {
      active = false;
    };
  }, [needsQuestion, sessionId]);

  async function handleAnswer(answer: string) {
    if (!session?.activeQuestion) return;
    setAnswerError(null);
    try {
      setSession(await submitPitchAnswer(session.id, session.activeQuestion.turnId, answer));
    } catch (err) {
      const info = toApiError(err);
      setAnswerError(info.fieldErrors.answer ?? info.message);
      if (info.status === 409) setAttempt((n) => n + 1);
    }
  }

  return (
    <AppShell>
      <Link
        to={session ? `/startups/${session.startupId}` : '/dashboard'}
        className="text-sm text-ink-300 hover:text-ink-50"
      >
        ← Back to startup
      </Link>
      <div className="mt-4">
        {!session && !loadError && (
          <div className="py-12 text-center text-ink-300">
            <Spinner label="Entering the pitch room…" />
          </div>
        )}
        {!session && loadError && (
          <Alert
            tone="error"
            title={loadError.code === 'SESSION_NOT_FOUND' ? 'Pitch not found' : "Couldn't load this pitch"}
          >
            {loadError.message}{' '}
            <ButtonLink to="/dashboard" variant="ghost">
              Back to dashboard
            </ButtonLink>
          </Alert>
        )}
        {session && (
          <PitchRoom
            session={session}
            aiError={aiError}
            answerError={answerError}
            onRetry={() => {
              setAiError(null);
            }}
            onAnswer={handleAnswer}
            onEnded={setSession}
          />
        )}
      </div>
    </AppShell>
  );
}

interface PitchRoomProps {
  session: PitchSession;
  aiError: ApiErrorInfo | null;
  answerError: string | null;
  onRetry: () => void;
  onAnswer: (answer: string) => Promise<void>;
  onEnded: (session: PitchSession) => void;
}

function PitchRoom({ session, aiError, answerError, onRetry, onAnswer, onEnded }: PitchRoomProps) {
  const active = session.activeQuestion;
  const investor = active ? INVESTORS.find((i) => i.id === active.investorId) : undefined;
  const round = session.rounds.find((r) => r.number === session.currentRound);
  const total = session.limits.maxTotalQuestions;
  const completed = session.phase === 'COMPLETED';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-300">Pitching {session.startupName}</p>
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">
            {completed
              ? 'Pitch complete'
              : `Round ${String(session.currentRound)} of ${String(session.rounds.length)}`}
          </h1>
          {!completed && round && <p className="text-sm text-gold-400">{round.title}</p>}
        </div>
        <div className="text-right text-sm text-ink-300" aria-live="polite">
          Question <span className="font-mono text-ink-50">{session.questionsAsked}</span> / {total}
        </div>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-navy-700"
        role="progressbar"
        aria-label="Questions answered"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={session.questionsAnswered}
      >
        <div
          className="h-full bg-gold-400 transition-all"
          style={{ width: `${String((session.questionsAnswered / total) * 100)}%` }}
        />
      </div>

      <InvestorPanel
        activeId={completed ? null : (active?.investorId ?? null)}
        questionsByInvestor={session.questionsByInvestor}
        maxPerInvestor={session.limits.maxQuestionsPerInvestor}
      />

      {completed ? (
        <CompletedPanel session={session} />
      ) : (
        <section className="rounded-2xl border border-navy-600 bg-navy-800/70 p-4 sm:p-6" aria-live="polite">
          {aiError && (
            <Alert tone="error" title="The investors are having trouble responding">
              {aiError.message}{' '}
              <button type="button" className="underline" onClick={onRetry}>
                Try again
              </button>
            </Alert>
          )}
          {!aiError && !active && (
            <div className="py-6 text-center text-ink-300">
              <Spinner label="The next investor is preparing a question…" />
            </div>
          )}
          {active && investor && (
            <div className="space-y-4">
              <div>
                <p className={`text-sm font-semibold ${INVESTOR_ACCENT[investor.id].text}`}>
                  {investor.flag} {investor.name}{' '}
                  <span className="font-normal text-ink-500">· {investor.archetype}</span>
                </p>
                <p className="mt-2 break-words text-lg text-ink-50">“{active.question}”</p>
              </div>
              {answerError && <Alert tone="error" title={answerError} />}
              <AnswerForm key={active.turnId} turnId={active.turnId} onSubmit={onAnswer} />
            </div>
          )}
        </section>
      )}

      <Transcript session={session} defaultOpen={completed} />

      {!completed && <EndPitchButton sessionId={session.id} onEnded={onEnded} />}
    </div>
  );
}

function CompletedPanel({ session }: { session: PitchSession }) {
  return (
    <section className="space-y-4 rounded-2xl border border-navy-600 bg-navy-800/70 p-4 sm:p-6">
      <Alert
        tone="success"
        title={
          session.endReason === 'FOUNDER_ENDED'
            ? 'You ended the pitch early.'
            : 'You answered every question!'
        }
      >
        You answered {session.questionsAnswered} of {session.questionsAsked} questions. The investors have
        made their private notes and will now decide whether to make you an offer.
      </Alert>
      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink to={`/pitch/${session.id}/offers`}>See investor offers</ButtonLink>
        <ButtonLink to={`/startups/${session.startupId}`} variant="secondary">
          Back to startup
        </ButtonLink>
      </div>
    </section>
  );
}

function EndPitchButton({ sessionId, onEnded }: { sessionId: string; onEnded: (s: PitchSession) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function end() {
    setBusy(true);
    try {
      onEnded(await endPitchSession(sessionId));
    } catch (err) {
      setError(toApiError(err).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {error && <Alert tone="error" title={error} />}
      {confirming ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button variant="danger" busy={busy} onClick={() => void end()}>
            Yes, end the pitch
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setConfirming(false);
            }}
          >
            Keep pitching
          </Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          onClick={() => {
            setConfirming(true);
          }}
        >
          End pitch early
        </Button>
      )}
    </div>
  );
}
