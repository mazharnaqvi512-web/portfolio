/**
 * Public origin of the deployed site, no trailing slash. Drives canonical
 * URLs, og:url, the sitemap and robots.txt (scripts/postbuild.mjs reads
 * BASE_URL from this file). To move the site to another domain, change this
 * one line and follow "Changing the domain" in DEPLOY.md.
 */
const BASE_URL = 'https://syedmazhar.com';

export const SITE_CONFIG = {
  baseUrl: BASE_URL,
  /** public/og-image.png — absolute because social crawlers need a full URL. */
  defaultOgImage: `${BASE_URL}/og-image.png`,
} as const;
