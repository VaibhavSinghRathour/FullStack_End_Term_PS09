import type { PublicInvestor } from '../data/investors';
import { INVESTOR_ACCENT } from './investorAccent';

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2);
}

export function InvestorCard({ investor }: { investor: PublicInvestor }) {
  const accent = INVESTOR_ACCENT[investor.id];

  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-navy-600 bg-navy-800/70 p-5 shadow-card transition-transform duration-250 hover:-translate-y-1">
      <span className={`absolute inset-x-0 top-0 h-[3px] ${accent.bar}`} aria-hidden="true" />

      <div className="flex items-center gap-3">
        <div
          className={`grid size-11 shrink-0 place-items-center rounded-full font-display text-sm font-semibold ${accent.soft} ${accent.text}`}
          aria-hidden="true"
        >
          {initials(investor.name)}
        </div>
        <div className="min-w-0">
          <h3 className="font-display text-base leading-snug font-semibold break-words">{investor.name}</h3>
          <p className="text-xs text-ink-500">
            <span aria-hidden="true">{investor.flag}</span> {investor.country}
          </p>
        </div>
      </div>

      <p className={`mt-4 text-sm font-medium ${accent.text}`}>{investor.archetype}</p>
      <p className="mt-1 text-sm text-ink-300">{investor.personality}</p>

      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${investor.name} focus areas`}>
        {investor.focus.map((area) => (
          <li key={area} className="rounded-full bg-navy-700 px-2.5 py-1 text-xs text-ink-300">
            {area}
          </li>
        ))}
      </ul>
    </article>
  );
}
