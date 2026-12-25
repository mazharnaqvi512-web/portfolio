import type { Environment } from '../app/core/models/environment.model';

/**
 * Default environment — used as-is by the build target's default
 * configuration ("production"). Swapped for environment.development.ts
 * during `ng serve` / dev builds via angular.json's fileReplacements.
 * Only public configuration belongs here — never secrets (see spec section 55).
 */
export const environment: Environment = {
  production: true,
  // portfolio-api on Railway. Called directly rather than through a Netlify proxy:
  // behind a proxy the backend would see the proxy's address for every visitor, and
  // its per-visitor rate limit would turn into one limit shared by everyone. Its CORS
  // setting allows https://syedmazhar.com. Only the contact form (and the assistant,
  // when switched on) use it; content stays bundled because contentFromApi is false.
  apiBaseUrl: 'https://portfolio-api-production-39406ded.up.railway.app',
  contentFromApi: false,
  githubUsername: '',
  featureFlags: {
    // aiAssistant stays off: the backend is hosted, but it has no Anthropic API key
    // yet, so POST /api/ai/chat answers 503 (see portfolio-api). blog is off
    // until the first article exists (hides the nav link; the page would
    // otherwise be an empty state). testimonials/analytics/booking have no
    // feature behind them yet (or, for analytics, no provider chosen yet).
    aiAssistant: false,
    githubIntegration: true,
    blog: false,
    testimonials: false,
    analytics: false,
    booking: false,
  },
};
