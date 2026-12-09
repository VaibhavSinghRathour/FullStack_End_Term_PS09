import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { fetchHealth } from './lib/api';

vi.mock('./lib/api', () => ({ fetchHealth: vi.fn() }));
const mockedFetchHealth = vi.mocked(fetchHealth);

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Landing page', () => {
  beforeEach(() => {
    mockedFetchHealth.mockReset();
  });

  it('shows the brand headline and all five fictional investors', async () => {
    mockedFetchHealth.mockResolvedValue({
      status: 'ok',
      service: 'shark-tank-arena-api',
      database: 'connected',
      uptimeSeconds: 1,
      timestamp: new Date().toISOString(),
    });
    renderAt('/');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Pitch your startup.');
    for (const name of ['Aanya Mehra', 'Marcus Reed', 'Kenji Watanabe', 'Eleanor Whitmore', 'Camila Costa']) {
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    }
    expect(await screen.findByText('API online')).toBeInTheDocument();
  });

  it('shows a degraded state when the API is up but the database is down', async () => {
    mockedFetchHealth.mockResolvedValue({
      status: 'degraded',
      service: 'shark-tank-arena-api',
      database: 'disconnected',
      uptimeSeconds: 1,
      timestamp: new Date().toISOString(),
    });
    renderAt('/');

    expect(await screen.findByText('API online · database offline')).toBeInTheDocument();
  });

  it('shows a loading state, then offline when the API is unreachable', async () => {
    mockedFetchHealth.mockRejectedValue(new Error('network down'));
    renderAt('/');

    expect(screen.getByText('Checking API…')).toBeInTheDocument();
    expect(await screen.findByText('API offline')).toBeInTheDocument();
  });
});

describe('Routing', () => {
  it('shows a not-found page for unknown routes', () => {
    renderAt('/nowhere');
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('shows a coming-soon page for registration (built in Phase 2)', () => {
    renderAt('/register');
    expect(screen.getByRole('heading', { name: /coming soon/i })).toBeInTheDocument();
  });
});
