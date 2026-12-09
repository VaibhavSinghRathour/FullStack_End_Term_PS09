export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-gold-400 text-navy-950 hover:bg-gold-500 shadow-card',
  secondary: 'border border-navy-600 text-ink-50 hover:bg-navy-700',
  danger: 'border border-coral-400/50 text-coral-400 hover:bg-coral-400/10',
  ghost: 'text-ink-300 hover:text-ink-50 hover:bg-navy-700',
};

export function buttonClasses(variant: ButtonVariant = 'primary'): string {
  return `inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]}`;
}
