import { Route, Routes } from 'react-router';
import { LandingPage } from './pages/LandingPage';
import { MessagePage } from './pages/MessagePage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      {/* Founder accounts are built in Phase 2. */}
      <Route
        path="/register"
        element={
          <MessagePage
            title="Founder sign-up is coming soon"
            description="Accounts are being built next. Soon you'll be able to register, create your startup and step into the arena."
          />
        }
      />
      <Route
        path="/login"
        element={
          <MessagePage
            title="Log in is coming soon"
            description="Founder accounts are being built next. Check back shortly."
          />
        }
      />
      <Route
        path="*"
        element={
          <MessagePage title="Page not found" description="This page doesn't exist. Let's get you back." />
        }
      />
    </Routes>
  );
}
