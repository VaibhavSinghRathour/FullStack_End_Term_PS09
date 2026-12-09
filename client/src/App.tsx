import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { AuthProvider } from './features/auth/AuthProvider';
import { RequireFounder } from './features/auth/RequireFounder';
import { DashboardPage } from './pages/DashboardPage';
import { EditStartupPage } from './pages/EditStartupPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MessagePage } from './pages/MessagePage';
import { NewStartupPage } from './pages/NewStartupPage';
import { OffersPage } from './pages/OffersPage';
import { PitchRoomPage } from './pages/PitchRoomPage';
import { RegisterPage } from './pages/RegisterPage';
import { StartupPage } from './pages/StartupPage';

const founder = (page: ReactNode) => <RequireFounder>{page}</RequireFounder>;

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={founder(<DashboardPage />)} />
        <Route path="/startups/new" element={founder(<NewStartupPage />)} />
        <Route path="/startups/:id" element={founder(<StartupPage />)} />
        <Route path="/startups/:id/edit" element={founder(<EditStartupPage />)} />
        <Route path="/pitch/:sessionId" element={founder(<PitchRoomPage />)} />
        <Route path="/pitch/:sessionId/offers" element={founder(<OffersPage />)} />
        <Route
          path="*"
          element={
            <MessagePage title="Page not found" description="This page doesn't exist. Let's get you back." />
          }
        />
      </Routes>
    </AuthProvider>
  );
}
