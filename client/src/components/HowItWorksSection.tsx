import { PITCH_STEPS } from '../data/rounds';
import { SectionHeading } from './SectionHeading';

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="scroll-mt-20 border-y border-navy-600/60 bg-navy-900"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title="Three rounds. One investor at a time."
          description="Investors take turns asking questions — never all at once. Answer well and offers follow."
        />
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PITCH_STEPS.map((step, index) => (
            <li
              key={step.title}
              className="rounded-2xl border border-navy-600 bg-navy-800/70 p-5 shadow-card"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-full bg-gold-400/15 font-mono text-sm text-gold-400">
                  {index + 1}
                </span>
                <span className="text-xs font-medium uppercase tracking-wider text-ink-500">
                  {step.label}
                </span>
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-ink-300">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
