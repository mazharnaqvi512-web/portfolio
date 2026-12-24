import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { environment } from '../../../environments/environment';
import { AiAssistantLauncher } from '../../features/ai-assistant/components/ai-assistant-launcher/ai-assistant-launcher';
import { Footer } from '../footer/footer';
import { Header } from '../header/header';

/** Header, page, footer, and the AI assistant when its feature flag is on. */
@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Header, Footer, AiAssistantLauncher],
  template: `
    <div class="flex min-h-dvh flex-col bg-background text-text-primary">
      <app-header />
      <main class="flex-1">
        <router-outlet />
      </main>
      <!-- Prerendered, but hydrated only when scrolled into view (incremental hydration). -->
      @defer (on immediate; hydrate on viewport) {
        <app-footer />
      }
    </div>
    @if (aiAssistantEnabled) {
      <!-- Deferred so the assistant's code is its own chunk: never fetched while the feature is
           switched off, and fetched after the page is idle when it is on. -->
      @defer (on idle) {
        <app-ai-assistant-launcher />
      }
    }
  `,
})
export class MainLayout {
  protected readonly aiAssistantEnabled = environment.featureFlags.aiAssistant;
}
