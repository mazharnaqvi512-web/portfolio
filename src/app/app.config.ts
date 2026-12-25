import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // Root-provided: GithubService and ProjectsService (optionally, when
    // environment.contentFromApi is set) both need it, and ProjectsService is
    // reachable from the eager Home route via FeaturedProjects — route-
    // scoping it the way GithubService's route used to wouldn't work there.
    provideHttpClient(withFetch()),
    provideClientHydration(withEventReplay()),
  ],
};
