import { Component, ElementRef, effect, inject, model, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { NAVIGATION_ITEMS } from '../../core/config/navigation-config';
import { SOCIAL_LINKS } from '../../core/config/social-config';
import type { SocialLink } from '../../core/models/social-link.model';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ThemeSwitch } from '../../shared/components/theme-switch/theme-switch';
import { ButtonDirective } from '../../shared/directives/button.directive';

/**
 * A side panel on the browser's own modal <dialog>. showModal() gives the accessibility a drawer
 * needs for free: focus moves into the panel and stays there, the page behind becomes inert,
 * Escape closes it (through the dialog's `close` event, which updates `visible`), and focus
 * returns to the menu button afterwards. A click on the backdrop lands on the <dialog> element
 * itself, because the panel's content fills it, so that click closes it too. The slide-in and the
 * scroll lock live in src/styles.scss.
 */
@Component({
  selector: 'app-mobile-navigation',
  imports: [RouterLink, RouterLinkActive, ButtonDirective, ThemeSwitch],
  template: `
    <!-- The click handler only catches clicks on the backdrop, which is not a control; keyboard
    users close the panel with Escape (built into <dialog>) or the Close button. -->
    <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -->
    <dialog
      #dialog
      class="mobile-nav m-0 ml-auto h-dvh max-h-none w-full max-w-xs border-0 border-l border-border bg-surface p-0 text-text-primary backdrop:bg-black/50"
      aria-labelledby="mobile-nav-title"
      (close)="visible.set(false)"
      (click)="onDialogClick($event)"
    >
      <div class="flex h-full flex-col overflow-y-auto p-6">
        <div class="mb-6 flex items-center justify-between">
          <h2 id="mobile-nav-title" class="text-body-lg font-semibold">Menu</h2>
          <button
            type="button"
            class="rounded-md p-2 text-body leading-none text-text-secondary hover:bg-surface-hover hover:text-text-primary"
            aria-label="Close menu"
            (click)="close()"
          >
            <i class="pi pi-times" aria-hidden="true"></i>
          </button>
        </div>

        <nav class="flex flex-col gap-1" aria-label="Primary">
          @for (item of navItems; track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="text-accent"
              [routerLinkActiveOptions]="{ exact: item.route === '/' }"
              (click)="close()"
              class="rounded-md px-3 py-2 text-body font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary"
            >
              {{ item.label }}
            </a>
          }
        </nav>

        <div class="mt-6 flex flex-col gap-4 border-t border-border pt-6">
          <app-theme-switch name="theme-mobile" />

          <div class="flex gap-5">
            @for (link of socialLinks; track link.platform) {
              <a
                [href]="link.url"
                target="_blank"
                rel="noopener noreferrer"
                [attr.aria-label]="link.label"
                (click)="trackSocialClick(link)"
                class="text-h4 leading-none text-text-secondary hover:text-accent"
              >
                <i [class]="link.icon"></i>
              </a>
            }
          </div>

          <a appButton routerLink="/contact" (click)="onHireMeClick()" class="w-full">Hire Me</a>
        </div>
      </div>
    </dialog>
  `,
})
export class MobileNavigation {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly visible = model(false);

  protected readonly navItems = NAVIGATION_ITEMS.filter((item) => item.visible);
  protected readonly socialLinks = SOCIAL_LINKS;

  constructor() {
    // Only ever created in the browser (the header defers it until the menu is first opened).
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.visible() && !dialog.open) {
        dialog.showModal();
      } else if (!this.visible() && dialog.open) {
        dialog.close();
      }
    });
  }

  protected close(): void {
    this.visible.set(false);
  }

  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.close();
    }
  }

  protected onHireMeClick(): void {
    this.analyticsService.trackEvent('hire_me_clicked');
    this.close();
  }

  protected trackSocialClick(link: SocialLink): void {
    if (link.platform === 'github' || link.platform === 'linkedin') {
      this.analyticsService.trackExternalLink(link.platform);
    }
  }
}
