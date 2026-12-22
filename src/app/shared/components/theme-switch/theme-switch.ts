import { Component, inject, input } from '@angular/core';

import { ThemeService } from '../../../core/theme/theme';
import { THEME_OPTIONS } from '../../../layout/theme-options';

/**
 * Light / Dark / System as a segmented control. Underneath it is a plain radio group, so the
 * browser supplies the keyboard behaviour (Tab into it, arrow keys to move) and screen readers
 * announce it as one choice of three. `name` must differ per instance on a page, or two
 * switches would share one radio group.
 */
@Component({
  selector: 'app-theme-switch',
  template: `
    <fieldset class="inline-flex rounded-md border border-border bg-surface p-0.5">
      <legend class="sr-only">Theme</legend>
      @for (option of options; track option.value) {
        <label class="cursor-pointer">
          <input
            type="radio"
            class="peer sr-only"
            [name]="name()"
            [value]="option.value"
            [checked]="preference() === option.value"
            (change)="themeService.setPreference(option.value)"
          />
          <span
            class="block rounded-sm px-3 py-1 text-caption font-medium text-text-secondary transition-colors duration-[var(--transition-fast)] peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent hover:text-text-primary peer-checked:hover:text-on-accent"
            >{{ option.label }}</span
          >
        </label>
      }
    </fieldset>
  `,
})
export class ThemeSwitch {
  protected readonly themeService = inject(ThemeService);

  readonly name = input('theme');

  protected readonly options = THEME_OPTIONS;
  protected readonly preference = this.themeService.preference;
}
