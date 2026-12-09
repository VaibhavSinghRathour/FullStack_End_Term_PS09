import { INVESTOR_ACCENT } from '../../components/investorAccent';
import { INVESTORS, type InvestorId } from '../../data/investors';

const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0] ?? '')
    .join('');

interface InvestorPanelProps {
  activeId: InvestorId | null;
  questionsByInvestor: Record<InvestorId, number>;
  maxPerInvestor: number;
}

/** The five investors across the top; the one currently speaking is highlighted. */
export function InvestorPanel({ activeId, questionsByInvestor, maxPerInvestor }: InvestorPanelProps) {
  return (
    <ul className="grid grid-cols-5 gap-1.5 sm:gap-3" aria-label="Investors">
      {INVESTORS.map((investor) => {
        const active = investor.id === activeId;
        const accent = INVESTOR_ACCENT[investor.id];
        return (
          <li
            key={investor.id}
            aria-current={active ? 'true' : undefined}
            className={`flex min-w-0 flex-col items-center rounded-xl border px-1 py-2 text-center transition-all sm:rounded-2xl sm:p-3 ${
              active
                ? 'border-gold-400 bg-navy-700 shadow-glow'
                : `border-navy-600 bg-navy-800/70 ${activeId ? 'opacity-60' : ''}`
            }`}
          >
            <span
              className={`grid size-9 place-items-center rounded-full font-display text-sm font-semibold sm:size-12 sm:text-base ${accent.soft} ${accent.text}`}
              aria-hidden="true"
            >
              {initials(investor.name)}
            </span>
            <span className="mt-1.5 w-full truncate text-xs font-medium text-ink-50 sm:text-sm">
              <span aria-hidden="true">{investor.flag} </span>
              {investor.name.split(' ')[0]}
            </span>
            <span className="hidden truncate text-xs text-ink-500 sm:block sm:w-full">
              {investor.archetype}
            </span>
            <span className="mt-0.5 text-xs text-ink-500">
              {questionsByInvestor[investor.id]}/{maxPerInvestor}
              <span className="sr-only"> questions asked</span>
            </span>
            {active && <span className="sr-only">is asking a question</span>}
          </li>
        );
      })}
    </ul>
  );
}
