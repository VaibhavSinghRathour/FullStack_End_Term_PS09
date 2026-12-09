import { formatBasisPoints, formatRupees } from '../../lib/format';
import { DEAL_TYPE_LABELS, type Terms } from './offerTypes';

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3">
      <dt className="text-ink-500">{label}</dt>
      <dd className={`text-right ${strong ? 'font-mono text-gold-400' : 'text-ink-50'}`}>{value}</dd>
    </div>
  );
}

/** Read-only terms. Every figure shown was calculated by the server; nothing is computed here. */
export function TermsSummary({ terms }: { terms: Terms }) {
  const d = terms.derived;
  return (
    <dl className="space-y-1.5 text-sm">
      <Row label="Deal type" value={DEAL_TYPE_LABELS[terms.type]} />
      <Row label="Investment" value={formatRupees(terms.amountRupees)} strong />
      {terms.equityBp !== null && (
        <>
          <Row
            label="Equity for"
            value={`${formatBasisPoints(terms.equityBp)} (${formatRupees(terms.equityAmountRupees)})`}
          />
          <Row label="Implied valuation" value={formatRupees(d.impliedValuationRupees)} />
          <Row label="You keep" value={formatBasisPoints(d.founderRetainsBp)} />
        </>
      )}
      {terms.interestBp !== null && (
        <>
          <Row
            label="Loan"
            value={`${formatRupees(terms.debtAmountRupees)} at ${formatBasisPoints(terms.interestBp)} a year, ${String(terms.termMonths)} months`}
          />
          <Row label="Total repayment" value={formatRupees(d.totalRepaymentRupees)} />
          <Row label="Monthly instalment" value={formatRupees(d.monthlyInstallmentRupees)} />
        </>
      )}
      {terms.royaltyBp !== null && (
        <>
          <Row
            label="Royalty"
            value={`${formatBasisPoints(terms.royaltyBp)} of revenue, up to ${String(terms.termMonths)} months`}
          />
          <Row label="Stops at" value={`${formatRupees(d.royaltyCapRupees)} paid`} />
          <Row label="Est. per month today" value={formatRupees(d.estimatedMonthlyRoyaltyRupees)} />
        </>
      )}
    </dl>
  );
}
