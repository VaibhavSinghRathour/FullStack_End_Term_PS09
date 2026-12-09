import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../features/auth/authContext';
import { createStartup, uploadPitchDeck } from '../features/startups/startupApi';
import type { Extraction, Startup } from '../features/startups/startupTypes';
import { NewStartupPage } from './NewStartupPage';

vi.mock('../features/startups/startupApi', () => ({ createStartup: vi.fn(), uploadPitchDeck: vi.fn() }));
const mockedCreate = vi.mocked(createStartup);
const mockedUpload = vi.mocked(uploadPitchDeck);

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

function renderPage() {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/startups/new']}>
        <Routes>
          <Route path="/startups/new" element={<NewStartupPage />} />
          <Route path="/startups/:id" element={<h1>Saved startup page</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

const savedStartup = { id: 's1' } as Startup;

const extraction: Extraction = {
  id: 'e1',
  status: 'EXTRACTED',
  failureCode: null,
  deck: { originalName: 'deck.pdf', sizeBytes: 1000, pageCount: 3, textChars: 900, truncated: false },
  draft: {
    name: { value: 'Deck Co', status: 'explicit', confidence: 'high', pages: [1], evidence: 'Deck Co' },
    problem: { value: 'Slow invoices', status: 'inferred', confidence: 'low', pages: [], evidence: null },
    competitors: { value: null, status: 'missing', confidence: null, pages: [], evidence: null },
  },
  warnings: ['Revenue was in USD and was not converted.'],
  used: false,
  expiresAt: '2026-01-02T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('NewStartupPage', () => {
  beforeEach(() => {
    mockedCreate.mockReset();
    mockedUpload.mockReset();
  });

  it('manual flow: validates, requires explicit confirmation, then saves', async () => {
    mockedCreate.mockResolvedValue(savedStartup);
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Start form' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review profile' }));
    expect(await screen.findByText('Startup name must be at least 2 characters')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Startup name'), { target: { value: 'Acme' } });
    fireEvent.change(screen.getByLabelText('Funding requirement (₹)'), { target: { value: '500000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review profile' }));

    expect(await screen.findByRole('heading', { name: 'Confirm your profile' })).toBeInTheDocument();
    expect(screen.getByText(/Some details investors will ask about are missing/)).toBeInTheDocument();

    const save = screen.getByRole('button', { name: 'Save startup' });
    expect(save).toBeDisabled();
    expect(mockedCreate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(save);

    expect(await screen.findByRole('heading', { name: 'Saved startup page' })).toBeInTheDocument();
    expect(mockedCreate).toHaveBeenCalledTimes(1);
    const [payload, options] = mockedCreate.mock.calls[0] ?? [];
    expect(payload).toMatchObject({ name: 'Acme', fundingRequirementRupees: 500_000, industry: null });
    expect(options).toEqual({});
  });

  it('deck flow: pre-fills the editable draft with source badges and links the extraction', async () => {
    mockedUpload.mockResolvedValue(extraction);
    mockedCreate.mockResolvedValue(savedStartup);
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Upload PDF' }));
    const input = screen.getByLabelText(/Pitch deck \(PDF/);
    fireEvent.change(input, {
      target: { files: [new File(['%PDF-1.4'], 'deck.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Upload and extract' }));

    expect(await screen.findByDisplayValue('Deck Co')).toBeInTheDocument();
    expect(screen.getByText('Found in deck p.1')).toBeInTheDocument();
    expect(screen.getByText('Inferred — please check')).toBeInTheDocument();
    expect(screen.getAllByText('Not in deck').length).toBeGreaterThan(0);
    expect(screen.getByText('Revenue was in USD and was not converted.')).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Startup name'), { target: { value: 'Deck Co Edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review profile' }));
    await screen.findByRole('heading', { name: 'Confirm your profile' });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Save startup' }));

    await waitFor(() => {
      expect(mockedCreate).toHaveBeenCalledTimes(1);
    });
    const [payload, options] = mockedCreate.mock.calls[0] ?? [];
    expect(payload).toMatchObject({ name: 'Deck Co Edited', problem: 'Slow invoices' });
    expect(options).toEqual({ deckExtractionId: 'e1' });
  });

  it('falls back to the manual form when the deck has no readable text', async () => {
    mockedUpload.mockResolvedValue({ ...extraction, status: 'NO_TEXT', draft: null, warnings: [] });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Upload PDF' }));
    fireEvent.change(screen.getByLabelText(/Pitch deck \(PDF/), {
      target: { files: [new File(['%PDF-1.4'], 'scan.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Upload and extract' }));

    expect(await screen.findByText(/couldn't find readable text/)).toBeInTheDocument();
    expect(screen.getByLabelText('Startup name')).toHaveValue('');
  });

  it('shows the server error when the upload is rejected', async () => {
    mockedUpload.mockRejectedValue(new Error('boom'));
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Upload PDF' }));
    fireEvent.change(screen.getByLabelText(/Pitch deck \(PDF/), {
      target: { files: [new File(['%PDF-1.4'], 'deck.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Upload and extract' }));

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
  });

  it('blocks non-PDF files before uploading', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Upload PDF' }));
    fireEvent.change(screen.getByLabelText(/Pitch deck \(PDF/), {
      target: { files: [new File(['x'], 'deck.docx', { type: 'application/msword' })] },
    });
    expect(screen.getByText('Please choose a PDF file.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload and extract' })).toBeDisabled();
    expect(mockedUpload).not.toHaveBeenCalled();
  });
});
