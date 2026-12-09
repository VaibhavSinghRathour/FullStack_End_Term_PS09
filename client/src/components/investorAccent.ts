import type { InvestorId } from '../data/investors';

interface AccentClasses {
  bar: string;
  text: string;
  soft: string;
}

/**
 * Full class strings (not built dynamically) so Tailwind can detect them at build time.
 * Colours come from the investor tokens in DESIGN.md section 10.
 */
export const INVESTOR_ACCENT: Record<InvestorId, AccentClasses> = {
  aanya: { bar: 'bg-investor-aanya', text: 'text-investor-aanya', soft: 'bg-investor-aanya/15' },
  marcus: { bar: 'bg-investor-marcus', text: 'text-investor-marcus', soft: 'bg-investor-marcus/15' },
  kenji: { bar: 'bg-investor-kenji', text: 'text-investor-kenji', soft: 'bg-investor-kenji/15' },
  eleanor: { bar: 'bg-investor-eleanor', text: 'text-investor-eleanor', soft: 'bg-investor-eleanor/15' },
  camila: { bar: 'bg-investor-camila', text: 'text-investor-camila', soft: 'bg-investor-camila/15' },
};
