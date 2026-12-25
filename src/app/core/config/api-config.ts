import { InjectionToken, inject } from '@angular/core';

import { environment } from '../../../environments/environment';

/** Empty string means no backend is configured — features fall back to their static/mailto behavior. A token (not a direct import) so tests can override it. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});

/**
 * Where the content services (projects, experience, case studies, blog) load from. Empty, the default,
 * means the data bundled with the site. Kept apart from API_BASE_URL on purpose: the contact form and the
 * AI assistant need the backend, but the content does not. Loaded from the bundle it is prerendered into
 * every page, costs no request, and still shows when the backend is down or restarting. It switches to
 * the backend only when environment.contentFromApi is also true.
 */
export const CONTENT_API_BASE_URL = new InjectionToken<string>('CONTENT_API_BASE_URL', {
  providedIn: 'root',
  factory: () => (environment.contentFromApi ? inject(API_BASE_URL) : ''),
});
