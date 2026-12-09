import { ButtonLink } from '../components/ButtonLink';
import { Logo } from '../components/Logo';

interface MessagePageProps {
  title: string;
  description: string;
}

/** Simple centred page for "coming soon" and "not found" messages. */
export function MessagePage({ title, description }: MessagePageProps) {
  return (
    <main className="bg-arena grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-navy-600 bg-navy-800/70 p-6 text-center shadow-card sm:p-8">
        <div className="flex justify-center">
          <Logo />
        </div>
        <h1 className="mt-6 font-display text-2xl font-semibold">{title}</h1>
        <p className="mt-3 text-ink-300">{description}</p>
        <div className="mt-6 flex justify-center">
          <ButtonLink to="/" variant="secondary">
            Back to home
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
