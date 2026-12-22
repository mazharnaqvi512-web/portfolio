import { Directive, computed, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'outlined';
export type ButtonSize = 'normal' | 'small';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md border font-semibold transition-colors duration-[var(--transition-fast)] disabled:cursor-not-allowed disabled:opacity-60';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover',
  outlined: 'border-accent bg-transparent text-accent hover:bg-accent-subtle',
};

const SIZES: Record<ButtonSize, string> = {
  normal: 'px-5 py-2.5 text-small',
  small: 'px-3.5 py-1.5 text-caption',
};

/**
 * The site's button look, for both links and buttons: `<a appButton routerLink="/contact">`.
 * Colors come from the design tokens in src/tailwind.css, so they follow the theme; text on the
 * accent uses --color-on-accent, which flips with it (white on the dark-mode accent fails contrast).
 * Classes the element already has are kept: Angular merges them with this host binding.
 */
@Directive({
  selector: 'a[appButton], button[appButton]',
  host: { '[class]': 'classes()' },
})
export class ButtonDirective {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('normal');

  protected readonly classes = computed(
    () => `${BASE} ${VARIANTS[this.variant()]} ${SIZES[this.size()]}`,
  );
}
