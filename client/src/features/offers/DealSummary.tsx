import { ButtonLink } from '../../components/ButtonLink';
import { INVESTOR_ACCENT } from '../../components/investorAccent';
import { Alert } from '../../components/ui/Alert';
import { INVESTORS } from '../../data/investors';
import type { Offer } from './offerTypes';
import { TermsSummary } from './TermsSummary';

/** The final agreed deal. All figures come from the server. */
export function DealSummary({ deal, startupId }: { deal: Offer; startupId: string }) {
  const investor = INVESTORS.find((i) => i.id === deal.investorId);
  return (
    <section
      className="space-y-4 rounded-2xl border border-teal-400/40 bg-navy-800/70 p-4 sm:p-6"
      aria-label="Final deal"
    >
      <Alert tone="success" title="Deal agreed!">
        {deal.agreedVia === 'COUNTER'
          ? 'The investor accepted your counteroffer.'
          : 'You accepted the investor’s offer.'}
      </Alert>
      <p className={`font-display text-xl font-semibold ${INVESTOR_ACCENT[deal.investorId].text}`}>
        {investor?.flag} {investor?.name}
      </p>
      {deal.terms && <TermsSummary terms={deal.terms} />}
      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink to={`/startups/${startupId}`}>Back to startup</ButtonLink>
        <ButtonLink to="/dashboard" variant="secondary">
          Dashboard
        </ButtonLink>
      </div>
    </section>
  );
}
