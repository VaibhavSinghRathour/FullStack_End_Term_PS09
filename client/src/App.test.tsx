import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { fetchCurrentUser, loginRequest } from './features/auth/authApi';
import { fetchHealth } from './lib/api';

vi.mock('./lib/api', () => ({ fetchHealth: vi.fn(), api: {}, parseEnvelope: vi.fn() }));
vi.mock('./features/auth/authApi', () => ({
  fetchCurrentUser: vi.fn(),
  loginRequest: vi.fn(),
  registerRequest: vi.fn(),
  logoutRequest: vi.fn(),
}));
const mockedFetchHealth = vi.mocked(fetchHealth);
const mockedCurrentUser = vi.mocked(fetchCurrentUser);
const mockedLogin = vi.mocked(loginRequest);

beforeEach(() => {
  mockedCurrentUser.mockReset().mockResolvedValue(null);
  mockedLogin.mockReset();
  mockedFetchHealth.mockReset().mockResolvedValue({
    status: 'ok',
    service: 'shark-tank-arena-api',
    database: 'connected',
    uptimeSeconds: 1,
    timestamp: new Date().toISOString(),
  });
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Landing page', () => {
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

  it('shows the founder registration form', async () => {
    renderAt('/register');
    expect(await screen.findByRole('heading', { name: 'Create your founder account' })).toBeInTheDocument();
  });

  it('redirects anonymous visitors from founder pages to log in', async () => {
    renderAt('/dashboard');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('shows Dashboard instead of Log in on the landing page when signed in', async () => {
    mockedCurrentUser.mockResolvedValue({
      id: 'u1',
      fullName: 'Test Founder',
      email: 'founder@example.com',
      role: 'FOUNDER',
      status: 'ACTIVE',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    renderAt('/');
    expect(await screen.findByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
  });
});

describe('Login', () => {
  it('validates input before calling the API', async () => {
    renderAt('/login');
    fireEvent.click(await screen.findByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(mockedLogin).not.toHaveBeenCalled();
  });
});
