import { INVESTORS } from '../data/investors';
import { InvestorCard } from './InvestorCard';
import { SectionHeading } from './SectionHeading';

export function InvestorsSection() {
  return (
    <section
      id="investors"
      aria-labelledby="investors-title"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <SectionHeading
        id="investors-title"
        eyebrow="The panel"
        title="Five investors. Five ways to say no."
        description="Each investor has a distinct philosophy, so the same answer can win one over and lose another. All five are original fictional characters."
      />
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {INVESTORS.map((investor) => (
          <li key={investor.id}>
            <InvestorCard investor={investor} />
          </li>
        ))}
      </ul>
    </section>
  );
}
