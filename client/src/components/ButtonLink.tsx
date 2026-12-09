import type { ReactNode } from 'react';
import { Link } from 'react-router';

type Variant = 'primary' | 'secondary';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-gold-400 text-navy-950 hover:bg-gold-500 shadow-card',
  secondary: 'border border-navy-600 text-ink-50 hover:bg-navy-700',
};

interface ButtonLinkProps {
  to: string;
  variant?: Variant;
  children: ReactNode;
}

/** A link styled as a button. Use `to="#id"` for in-page anchors. */
export function ButtonLink({ to, variant = 'primary', children }: ButtonLinkProps) {
  const className = `inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors duration-150 ${VARIANT_CLASSES[variant]}`;

  if (to.startsWith('#')) {
    return (
      <a href={to} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={className}>
      {children}
    </Link>
  );
}
