import { Link } from 'react-router';

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-xl" aria-label="Shark Tank Arena home">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="8" className="fill-navy-800" />
        <path d="M7 23c4-1 7-5 8-14 3 4 6 9 10 14z" className="fill-gold-400" />
      </svg>
      <span className="font-display text-base font-semibold tracking-tight sm:text-lg">
        Shark Tank <span className="text-gold-400">Arena</span>
      </span>
    </Link>
  );
}
