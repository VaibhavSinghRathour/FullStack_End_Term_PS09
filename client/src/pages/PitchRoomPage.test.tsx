import { AxiosError, AxiosHeaders } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../features/auth/authContext';
import { getPitchSession, requestNextQuestion, submitPitchAnswer } from '../features/pitch/pitchApi';
import type { PitchSession } from '../features/pitch/pitchTypes';
import { PitchRoomPage } from './PitchRoomPage';

vi.mock('../features/pitch/pitchApi', () => ({
  getPitchSession: vi.fn(),
  requestNextQuestion: vi.fn(),
  submitPitchAnswer: vi.fn(),
  endPitchSession: vi.fn(),
}));
const mockedGet = vi.mocked(getPitchSession);
const mockedNext = vi.mocked(requestNextQuestion);
const mockedAnswer = vi.mocked(submitPitchAnswer);

const auth: AuthContextValue = {
  status: 'authenticated',
  user: {
    id: 'u1',
    fullName: 'Test Founder',
    email: 'founder@example.com',
    role: 'FOUNDER',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  refresh: vi.fn(),
};

const base: PitchSession = {
  id: 's1',
  startupId: 'st1',
  startupName: 'Acme Farms',
  status: 'IN_PROGRESS',
  endReason: null,
  phase: 'AWAITING_QUESTION',
  currentRound: 1,
  rounds: [
    { number: 1, title: 'Business Understanding' },
    { number: 2, title: 'Financial Understanding' },
    { number: 3, title: 'Challenge Round' },
  ],
  limits: { maxTotalQuestions: 10, maxQuestionsPerInvestor: 3 },
  questionsAsked: 0,
  questionsAnswered: 0,
  questionsByInvestor: { aanya: 0, marcus: 0, kenji: 0, eleanor: 0, camila: 0 },
  activeQuestion: null,
  transcript: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  completedAt: null,
};

const asked: PitchSession = {
  ...base,
  phase: 'AWAITING_ANSWER',
  questionsAsked: 1,
  questionsByInvestor: { ...base.questionsByInvestor, marcus: 1 },
  activeQuestion: { turnId: 't1', round: 1, investorId: 'marcus', question: 'How big can this get?' },
  transcript: [
    {
      turnId: 't1',
      round: 1,
      investorId: 'marcus',
      question: 'How big can this get?',
      answer: null,
      askedAt: '2026-01-01T00:00:00.000Z',
      answeredAt: null,
    },
  ],
};

function renderRoom() {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/pitch/s1']}>
        <Routes>
          <Route path="/pitch/:sessionId" element={<PitchRoomPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function apiFailure(status: number, code: string, message: string) {
  return new AxiosError('fail', 'ERR', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { success: false, error: { code, message, details: null } },
  });
}

describe('PitchRoomPage', () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedNext.mockReset();
    mockedAnswer.mockReset();
  });

  it('fetches the next question, highlights the speaking investor and submits an answer', async () => {
    mockedGet.mockResolvedValue(base);
    mockedNext.mockResolvedValue(asked);
    mockedAnswer.mockResolvedValue({
      ...asked,
      status: 'COMPLETED',
      phase: 'COMPLETED',
      endReason: 'FOUNDER_ENDED',
      questionsAnswered: 1,
      activeQuestion: null,
    });
    renderRoom();

    expect(await screen.findByText('“How big can this get?”')).toBeInTheDocument();
    expect(screen.getByText('Round 1 of 3')).toBeInTheDocument();
    expect(screen.getByText('Business Understanding')).toBeInTheDocument();
    const speaking = screen.getAllByRole('listitem').find((li) => li.getAttribute('aria-current') === 'true');
    expect(speaking).toHaveTextContent('Marcus');

    fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(await screen.findByText(/at least 10 characters/)).toBeInTheDocument();
    expect(mockedAnswer).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Your answer'), {
      target: { value: 'We can serve every restaurant in India within five years.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }));

    await waitFor(() => {
      expect(mockedAnswer).toHaveBeenCalledWith(
        's1',
        't1',
        'We can serve every restaurant in India within five years.',
      );
    });
    expect(await screen.findByRole('heading', { name: 'Pitch complete' })).toBeInTheDocument();
  });

  it('shows AI errors with a working retry', async () => {
    mockedGet.mockResolvedValue(base);
    mockedNext
      .mockRejectedValueOnce(apiFailure(429, 'AI_RATE_LIMITED', 'The investors need a moment.'))
      .mockResolvedValueOnce(asked);
    renderRoom();

    expect(await screen.findByText(/The investors need a moment/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('“How big can this get?”')).toBeInTheDocument();
    expect(mockedNext).toHaveBeenCalledTimes(2);
  });

  it('resumes an open question without asking for a new one', async () => {
    mockedGet.mockResolvedValue(asked);
    renderRoom();
    expect(await screen.findByText('“How big can this get?”')).toBeInTheDocument();
    expect(mockedNext).not.toHaveBeenCalled();
  });

  it('shows a not-found state', async () => {
    mockedGet.mockRejectedValue(apiFailure(404, 'SESSION_NOT_FOUND', 'Pitch session not found'));
    renderRoom();
    expect(await screen.findByText('Pitch not found')).toBeInTheDocument();
  });
});
