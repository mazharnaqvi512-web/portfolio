import { Component } from '@angular/core';

import { AboutPreview } from '../../components/about-preview/about-preview';
import { FeaturedProjects } from '../../components/featured-projects/featured-projects';
import { Hero } from '../../components/hero/hero';
import { SkillsPreview } from '../../components/skills-preview/skills-preview';
import { Stats } from '../../components/stats/stats';

/**
 * Composed from reusable section components only (spec section 3).
 *
 * The sections below the stats use incremental hydration: their prerendered HTML is there from
 * the start (and for crawlers), but their code loads and hydrates only when they scroll into
 * view, which keeps that work off the main thread while the page first becomes interactive.
 * `on immediate` covers client-side navigation to this page, where they render right away.
 */
@Component({
  selector: 'app-home-page',
  imports: [Hero, Stats, AboutPreview, FeaturedProjects, SkillsPreview],
  template: `
    <app-hero />
    <app-stats />
    @defer (on immediate; hydrate on viewport) {
      <app-about-preview />
    }
    @defer (on immediate; hydrate on viewport) {
      <app-featured-projects />
    }
    @defer (on immediate; hydrate on viewport) {
      <app-skills-preview />
    }
  `,
})
export class HomePage {}
