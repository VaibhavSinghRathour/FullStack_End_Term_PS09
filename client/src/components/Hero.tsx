import { ButtonLink } from './ButtonLink';

const HIGHLIGHTS = [
  { value: '5', label: 'AI investors' },
  { value: '3', label: 'Pitch rounds' },
  { value: '1', label: 'Deal to win' },
];

export function Hero() {
  return (
    <section className="bg-arena">
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-14 text-center sm:px-6 sm:pb-24 sm:pt-24 lg:px-8">
        <p className="mx-auto inline-flex animate-fade-up items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1 text-xs font-medium text-gold-400">
          <span className="size-1.5 rounded-full bg-gold-400" aria-hidden="true" />
          AI-powered startup investment simulation
        </p>

        <h1 className="mx-auto mt-6 max-w-3xl animate-fade-up font-display text-4xl font-semibold leading-[1.1] tracking-tight [animation-delay:80ms] sm:text-6xl">
          Pitch your startup. <span className="text-gold-400">Win the room.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl animate-fade-up text-base text-ink-300 [animation-delay:160ms] sm:text-lg">
          Face five AI investors with very different instincts. Defend your numbers across three rounds of
          questioning, then negotiate equity, debt or royalty deals — and see who is still at the table.
        </p>

        <div className="mt-8 flex animate-fade-up flex-col items-stretch justify-center gap-3 [animation-delay:240ms] sm:flex-row sm:items-center">
          <ButtonLink to="/register">Start your pitch</ButtonLink>
          <ButtonLink to="#investors" variant="secondary">
            Meet the investors
          </ButtonLink>
        </div>

        <dl className="mx-auto mt-12 grid max-w-md animate-fade-up grid-cols-3 gap-3 [animation-delay:320ms]">
          {HIGHLIGHTS.map((item) => (
            <div key={item.label} className="rounded-xl border border-navy-600 bg-navy-800/60 px-2 py-3">
              <dt className="text-xs text-ink-500">{item.label}</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink-50">{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
