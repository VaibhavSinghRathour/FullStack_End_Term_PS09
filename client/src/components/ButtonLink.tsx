import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonClasses, type ButtonVariant } from './ui/buttonClasses';

interface ButtonLinkProps {
  to: string;
  variant?: ButtonVariant;
  children: ReactNode;
}

/** A link styled as a button. Use `to="#id"` for in-page anchors. */
export function ButtonLink({ to, variant = 'primary', children }: ButtonLinkProps) {
  const className = buttonClasses(variant);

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
