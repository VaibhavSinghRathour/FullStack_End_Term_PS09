import type { ReactNode } from 'react';
import { Logo } from '../../components/Logo';

/** Centered card layout shared by the login and registration pages. */
export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="bg-arena grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-navy-600 bg-navy-800/70 p-6 shadow-card sm:p-8">
        <Logo />
        <h1 className="mt-6 font-display text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-ink-300">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
