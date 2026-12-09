import { AxiosError, AxiosHeaders } from 'axios';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../features/auth/authContext';
import {
  acceptOffer,
  counterOffer,
  generateOffers,
  getNegotiation,
  rejectOffer,
} from '../features/offers/offerApi';
import type { Negotiation, Offer, Terms } from '../features/offers/offerTypes';
import { getPitchSession } from '../features/pitch/pitchApi';
import { OffersPage } from './OffersPage';

vi.mock('../features/offers/offerApi', () => ({
  getNegotiation: vi.fn(),
  generateOffers: vi.fn(),
  acceptOffer: vi.fn(),
  rejectOffer: vi.fn(),
  counterOffer: vi.fn(),
}));
vi.mock('../features/pitch/pitchApi', () => ({ getPitchSession: vi.fn() }));
const mocked = {
  get: vi.mocked(getNegotiation),
  generate: vi.mocked(generateOffers),
  accept: vi.mocked(acceptOffer),
  reject: vi.mocked(rejectOffer),
  counter: vi.mocked(counterOffer),
  session: vi.mocked(getPitchSession),
};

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

const nullDerived = {
  impliedValuationRupees: null,
  founderRetainsBp: null,
  interestRupees: null,
  totalRepaymentRupees: null,
  monthlyInstallmentRupees: null,
  royaltyCapRupees: null,
  estimatedMonthlyRoyaltyRupees: null,
};
const equityTerms: Terms = {
  type: 'EQUITY',
  amountRupees: 5_000_000,
  equityBp: 1000,
  equityAmountRupees: 5_000_000,
  debtAmountRupees: null,
  interestBp: null,
  termMonths: null,
  royaltyBp: null,
  derived: { ...nullDerived, impliedValuationRupees: 50_000_000, founderRetainsBp: 9000 },
};
const debtTerms: Terms = {
  type: 'DEBT',
  amountRupees: 5_000_000,
  equityBp: null,
  equityAmountRupees: null,
  debtAmountRupees: 5_000_000,
  interestBp: 1200,
  termMonths: 36,
  royaltyBp: null,
  derived: {
    ...nullDerived,
    totalRepaymentRupees: 6_800_000,
    monthlyInstallmentRupees: 188_889,
    interestRupees: 1_800_000,
  },
};

const offer = (over: Partial<Offer>): Offer => ({
  id: 'o1',
  sessionId: 's1',
  investorId: 'aanya',
  status: 'OPEN',
  explanation: 'Solid fundamentals.',
  terms: equityTerms,
  agreedVia: null,
  counters: [],
  countersUsed: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const aanya = offer({});
const marcus = offer({
  id: 'o2',
  investorId: 'marcus',
  explanation: 'A loan keeps you in control.',
  terms: debtTerms,
});
const camila = offer({
  id: 'o5',
  investorId: 'camila',
  status: 'PASSED',
  explanation: 'Not for me.',
  terms: null,
});

const negotiation = (over: Partial<Negotiation> = {}): Negotiation => ({
  status: 'NEGOTIATING',
  offersReady: true,
  limits: { maxCounters: 2 },
  deal: null,
  offers: [aanya, marcus, camila],
  ...over,
});

function renderPage() {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/pitch/s1/offers']}>
        <Routes>
          <Route path="/pitch/:sessionId/offers" element={<OffersPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function apiFailure(status: number, code: string, message: string, details: unknown = null) {
  return new AxiosError('fail', 'ERR', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { success: false, error: { code, message, details } },
  });
}

describe('OffersPage', () => {
  beforeEach(() => {
    for (const fn of Object.values(mocked)) fn.mockReset();
    mocked.session.mockResolvedValue({ startupId: 'st1' } as never);
  });

  it('asks the investors for offers, then shows offer cards with server-calculated figures', async () => {
    mocked.get.mockResolvedValue(negotiation({ status: 'NOT_STARTED', offersReady: false, offers: [] }));
    let finish: (n: Negotiation) => void = () => undefined;
    mocked.generate.mockReturnValue(
      new Promise<Negotiation>((resolve) => {
        finish = resolve;
      }),
    );
    renderPage();

    expect(await screen.findByText(/investors are deciding/i)).toBeInTheDocument();
    finish(negotiation());
    const offers = await screen.findByRole('list', { name: 'Offers' });
    expect(within(offers).getAllByRole('listitem')).toHaveLength(2);
    expect(within(offers).getAllByText('₹50,00,000', { selector: 'dd' }).length).toBeGreaterThan(0);
    expect(within(offers).getByText('₹5,00,00,000')).toBeInTheDocument(); // implied valuation from the server
    expect(within(offers).getByText('₹68,00,000')).toBeInTheDocument(); // total repayment from the server
    expect(within(offers).getByText('10.00% (₹50,00,000)')).toBeInTheDocument();
    const passed = screen.getByRole('list', { name: 'Investors who passed' });
    expect(within(passed).getByText('“Not for me.”')).toBeInTheDocument();
    expect(mocked.generate).toHaveBeenCalledTimes(1);
  });

  it('shows an error with a retry when the investors cannot decide', async () => {
    mocked.get.mockResolvedValue(negotiation({ status: 'NOT_STARTED', offersReady: false, offers: [] }));
    mocked.generate
      .mockRejectedValueOnce(apiFailure(429, 'AI_RATE_LIMITED', 'The investors need a moment.'))
      .mockResolvedValueOnce(negotiation());
    renderPage();

    expect(await screen.findByText('The investors need a moment.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('list', { name: 'Offers' })).toBeInTheDocument();
    expect(mocked.generate).toHaveBeenCalledTimes(2);
  });

  it('asks for confirmation before accepting, then shows the final deal summary', async () => {
    mocked.get.mockResolvedValue(negotiation());
    mocked.accept.mockResolvedValue(
      negotiation({
        status: 'DEAL',
        deal: { ...aanya, status: 'ACCEPTED', agreedVia: 'OFFER' },
        offers: [
          { ...aanya, status: 'ACCEPTED', agreedVia: 'OFFER' },
          { ...marcus, status: 'CLOSED' },
          camila,
        ],
      }),
    );
    renderPage();

    const [firstCard] = await screen.findAllByRole('listitem', { name: /Aanya Mehra/ });
    fireEvent.click(within(firstCard as HTMLElement).getByRole('button', { name: 'Accept offer' }));
    expect(mocked.accept).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, accept' }));

    expect(await screen.findByText('Deal agreed!')).toBeInTheDocument();
    expect(mocked.accept).toHaveBeenCalledWith('o1');
    expect(screen.getByText('You accepted the investor’s offer.')).toBeInTheDocument();
    expect(screen.getByText('Closed — another deal was agreed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept offer' })).not.toBeInTheDocument();
  });

  it('rejects an offer after confirmation', async () => {
    mocked.get.mockResolvedValue(negotiation());
    mocked.reject.mockResolvedValue(
      negotiation({ offers: [{ ...aanya, status: 'REJECTED' }, marcus, camila] }),
    );
    renderPage();

    const [firstCard] = await screen.findAllByRole('listitem', { name: /Aanya Mehra/ });
    fireEvent.click(within(firstCard as HTMLElement).getByRole('button', { name: 'Reject' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, reject' }));
    await waitFor(() => {
      expect(mocked.reject).toHaveBeenCalledWith('o1');
    });
    expect(await screen.findByText('You rejected this')).toBeInTheDocument();
  });

  it('validates the counteroffer form, sends numbers, and shows the investor’s reply', async () => {
    mocked.get.mockResolvedValue(negotiation());
    mocked.counter.mockResolvedValue({
      negotiation: negotiation({
        offers: [
          {
            ...aanya,
            countersUsed: 1,
            counters: [
              {
                id: 'c1',
                terms: equityTerms,
                outcome: 'REJECTED',
                response: 'Too rich for me.',
                createdAt: '2026-01-01T00:00:00.000Z',
              },
            ],
          },
          marcus,
          camila,
        ],
      }),
      outcome: 'REJECTED',
      response: 'Too rich for me.',
    });
    renderPage();

    const [firstCard] = await screen.findAllByRole('listitem', { name: /Aanya Mehra/ });
    fireEvent.click(within(firstCard as HTMLElement).getByRole('button', { name: 'Counteroffer (2 left)' }));
    expect(screen.getByLabelText('Equity (%)')).toHaveValue('10'); // starts from the current terms

    fireEvent.change(screen.getByLabelText('Equity (%)'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send counteroffer' }));
    expect(await screen.findByText('A percentage with up to 2 decimals')).toBeInTheDocument();
    expect(mocked.counter).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Equity (%)'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send counteroffer' }));
    await waitFor(() => {
      expect(mocked.counter).toHaveBeenCalledWith('o1', { amountRupees: 5_000_000, equityPercent: 8 });
    });
    expect(await screen.findByText(/Too rich for me\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Counteroffer (1 left)' })).toBeInTheDocument();
  });

  it('shows server-side field errors on the counteroffer form', async () => {
    mocked.get.mockResolvedValue(negotiation());
    mocked.counter.mockRejectedValue(
      apiFailure(400, 'VALIDATION_ERROR', 'Some fields are invalid', [
        { field: 'equityPercent', message: 'Equity must be 1%–49%' },
      ]),
    );
    renderPage();

    const [firstCard] = await screen.findAllByRole('listitem', { name: /Aanya Mehra/ });
    fireEvent.click(within(firstCard as HTMLElement).getByRole('button', { name: /Counteroffer/ }));
    fireEvent.change(screen.getByLabelText('Equity (%)'), { target: { value: '60' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send counteroffer' }));
    expect(await screen.findByText('Equity must be 1%–49%')).toBeInTheDocument();
  });

  it('shows the no-deal state and the finish-the-pitch state', async () => {
    mocked.get.mockResolvedValue(
      negotiation({ status: 'NO_DEAL', offers: [{ ...aanya, status: 'REJECTED' }, camila] }),
    );
    const { unmount } = renderPage();
    expect(await screen.findByText('No deal this time')).toBeInTheDocument();
    unmount();

    mocked.get.mockResolvedValue(
      negotiation({ status: 'PITCH_NOT_FINISHED', offersReady: false, offers: [] }),
    );
    renderPage();
    expect(await screen.findByText('Finish your pitch first')).toBeInTheDocument();
    expect(mocked.generate).not.toHaveBeenCalled();
  });

  it('shows a not-found state', async () => {
    mocked.get.mockRejectedValue(apiFailure(404, 'SESSION_NOT_FOUND', 'Pitch session not found'));
    renderPage();
    expect(await screen.findByText('Pitch not found')).toBeInTheDocument();
  });
});
