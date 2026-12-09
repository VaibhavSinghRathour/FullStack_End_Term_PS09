import { describe, expect, it } from 'vitest';
import { buttonClasses } from './buttonClasses';

describe('buttonClasses', () => {
  it('defaults to primary styling with gold accent', () => {
    const classes = buttonClasses();
    expect(classes).toContain('bg-gold-400');
    expect(classes).toContain('text-navy-950');
  });

  it('applies distinct design-token classes for each variant', () => {
    expect(buttonClasses('secondary')).toContain('border-navy-600');
    expect(buttonClasses('danger')).toContain('text-coral-400');
    expect(buttonClasses('ghost')).toContain('text-ink-300');
  });
});
