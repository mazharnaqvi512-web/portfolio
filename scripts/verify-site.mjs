#!/usr/bin/env node
/**
 * Checks a deployed copy of the site from the outside, the way a visitor, a search engine and a link
 * preview would see it. Run it after every deploy, and above all after changing the domain.
 *
 *   npm run verify:site -- https://example.com
 *   npm run verify:site -- https://example.com --old https://old-address.netlify.app
 *   npm run verify:site -- http://localhost:4400 --canonical-base https://example.com
 *
 * Needs no dependencies (Node 18+ has fetch). Exits 1 if any check fails.
 *
 *   --canonical-base  the origin the pages are expected to declare as their own (canonical, og:url,
 *                     sitemap, robots.txt). Defaults to the address being checked; set it to test a
 *                     local copy of a build that points at the real domain.
 *   --old             a previous address; it must redirect to the new one.
 */
import { pathToFileURL } from 'node:url';

const SECURITY_HEADERS = [
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
];
const PLACEHOLDERS = [/TODO_/, /example\.com/i];

const ENTITIES = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>' };
const decode = (text) => text.replace(/&(amp|quot|#39|lt|gt);/g, (entity) => ENTITIES[entity]);

function attributes(source) {
  const found = {};
  for (const match of source.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"/g)) {
    found[match[1].toLowerCase()] = decode(match[2]);
  }
  return found;
}

function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'gi'))].map((match) =>
    attributes(match[1]),
  );
}

function meta(html, key, value) {
  return tags(html, 'meta').find((tag) => tag[key] === value)?.content;
}

function parsePage(html) {
  const title = /<title>([^<]*)<\/title>/i.exec(html)?.[1];
  return {
    title: title === undefined ? undefined : decode(title).trim(),
    canonical: tags(html, 'link').find((tag) => tag.rel === 'canonical')?.href,
    description: meta(html, 'name', 'description'),
    robots: meta(html, 'name', 'robots'),
    ogTitle: meta(html, 'property', 'og:title'),
    ogUrl: meta(html, 'property', 'og:url'),
    ogImage: meta(html, 'property', 'og:image'),
    twitterCard: meta(html, 'name', 'twitter:card'),
    jsonLd: [
      ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
    ].map((m) => m[1]),
  };
}

/** True for a cache-control value that lets browsers keep a response for a day or more. */
export function isLongTermCache(value) {
  const maxAge = Number(/max-age=(\d+)/.exec(value)?.[1] ?? 0);
  return /immutable/.test(value) || maxAge >= 86400;
}

/** @returns {Promise<{ok: boolean, name: string, detail: string}[]>} */
export async function verifySite({ baseUrl, canonicalBase = baseUrl, oldBase }) {
  const base = new URL(baseUrl);
  const canonical = new URL(canonicalBase);
  const origin = canonical.origin;
  const results = [];
  const check = (name, ok, detail = '') =>
    results.push({ ok: Boolean(ok), name, detail: ok ? '' : detail });
  const at = (path) => new URL(path, base).href;

  const get = async (url, options = {}) => {
    try {
      return await fetch(url, { redirect: 'follow', ...options });
    } catch (error) {
      return { failed: String(error.cause?.code ?? error.message) };
    }
  };

  // --- sitemap: the list of pages to check, and a direct test of the configured domain ---
  const sitemapRes = await get(at('/sitemap.xml'));
  check(
    'sitemap.xml is served',
    sitemapRes.status === 200,
    `status ${sitemapRes.status ?? sitemapRes.failed}`,
  );
  const locations =
    sitemapRes.status === 200
      ? [...(await sitemapRes.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
          match[1].trim(),
        )
      : [];
  check('sitemap lists pages', locations.length > 0, 'no <loc> entries found');
  const foreign = locations.filter((location) => !location.startsWith(`${origin}/`));
  check(`every sitemap URL is on ${origin}`, foreign.length === 0, `e.g. ${foreign[0]}`);

  // --- robots.txt ---
  const robotsRes = await get(at('/robots.txt'));
  const robots = robotsRes.status === 200 ? await robotsRes.text() : '';
  check(
    'robots.txt is served',
    robotsRes.status === 200,
    `status ${robotsRes.status ?? robotsRes.failed}`,
  );
  check(
    'robots.txt points at the sitemap on the right domain',
    robots.includes(`Sitemap: ${origin}/sitemap.xml`),
    `got: ${robots.trim().split('\n').pop()}`,
  );
  check(
    'robots.txt does not block the whole site',
    !/^Disallow:\s*\/\s*$/m.test(robots),
    'contains "Disallow: /"',
  );

  // --- every page in the sitemap ---
  const checkedImages = new Set();
  for (const location of locations) {
    const path = new URL(location).pathname;
    const label = path;
    const res = await get(at(path));
    check(`${label} returns 200`, res.status === 200, `status ${res.status ?? res.failed}`);
    if (res.status !== 200) {
      continue;
    }
    const html = await res.text();
    const page = parsePage(html);
    check(`${label} has a title`, page.title, 'no <title>');
    check(
      `${label} canonical is its own URL on ${origin}`,
      page.canonical === location,
      `canonical is ${page.canonical}`,
    );
    check(`${label} og:url matches canonical`, page.ogUrl === location, `og:url is ${page.ogUrl}`);
    check(
      `${label} og:title matches the title`,
      page.ogTitle === page.title,
      `og:title "${page.ogTitle}" vs title "${page.title}"`,
    );
    check(`${label} has a description`, page.description, 'no meta description');
    check(`${label} has a twitter card`, page.twitterCard, 'no twitter:card');
    check(
      `${label} is indexable`,
      !/noindex/i.test(page.robots ?? ''),
      `robots meta is "${page.robots}"`,
    );
    check(
      `${label} structured data is valid JSON`,
      page.jsonLd.every((block) => {
        try {
          JSON.parse(block);
          return true;
        } catch {
          return false;
        }
      }),
      'a JSON-LD block does not parse',
    );
    check(
      `${label} has no placeholder text`,
      !PLACEHOLDERS.some((pattern) => pattern.test(html)),
      'found TODO_ or example.com',
    );

    if (page.ogImage && !checkedImages.has(page.ogImage)) {
      checkedImages.add(page.ogImage);
      check(
        'og:image is an absolute URL on the right domain',
        page.ogImage.startsWith(`${origin}/`),
        page.ogImage,
      );
      // Fetched from the address being checked, since a local copy cannot reach the real domain yet.
      const image = await get(at(new URL(page.ogImage).pathname));
      check(
        'og:image loads as an image',
        image.status === 200 && (image.headers.get('content-type') ?? '').startsWith('image/'),
        `status ${image.status ?? image.failed}, type ${image.headers?.get('content-type')}`,
      );
    } else if (!page.ogImage) {
      check(`${label} has an og:image`, false, 'no og:image');
    }
  }

  // --- behaviour that is not in the sitemap ---
  const missing = await get(at(`/this-page-does-not-exist-${Date.now()}`));
  check(
    'an unknown address answers 404',
    missing.status === 404,
    `status ${missing.status ?? missing.failed}`,
  );
  check(
    "the 404 is the site's own page",
    missing.status === 404 && /<app-root/.test(await missing.text()),
    'no app shell in the 404 body',
  );

  const github = await get(at('/github'));
  check(
    '/github (client-rendered) returns 200',
    github.status === 200,
    `status ${github.status ?? github.failed}`,
  );

  const home = await get(at('/'));
  for (const header of SECURITY_HEADERS) {
    check(`security header ${header}`, home.headers?.get(header), 'missing on /');
  }

  // Pages must never be cached long-term (a visitor would keep an old version), while the build's
  // hashed media files never change and should be (public/_headers).
  const homeCache = home.headers?.get('cache-control') ?? '';
  check(
    'pages are not cached long-term',
    !isLongTermCache(homeCache),
    `/ sends cache-control "${homeCache}"`,
  );
  const homeHtml = home.status === 200 ? await home.text() : '';
  const fontHref = /<link[^>]*rel="preload"[^>]*as="font"[^>]*href="([^"]+)"/.exec(homeHtml)?.[1];
  if (fontHref) {
    const font = await get(at(fontHref));
    const fontCache = font.headers?.get('cache-control') ?? '';
    check(
      'hashed media files are cached long-term',
      font.status === 200 && /immutable/.test(fontCache) && isLongTermCache(fontCache),
      `${fontHref} sends cache-control "${fontCache}" (status ${font.status ?? font.failed})`,
    );
  } else {
    check('the home page preloads its fonts', false, 'no <link rel="preload" as="font">');
  }

  const noSlash = await get(at('/about'));
  check(
    '/about reaches the canonical /about/',
    noSlash.status === 200 && new URL(noSlash.url).pathname === '/about/',
    `ended at ${noSlash.url} (${noSlash.status})`,
  );

  if (base.protocol === 'https:') {
    const insecure = await get(`http://${base.host}/`, { redirect: 'manual' });
    const location = insecure.headers?.get('location') ?? '';
    check(
      'http:// redirects to https://',
      [301, 302, 307, 308].includes(insecure.status) && location.startsWith('https://'),
      `status ${insecure.status ?? insecure.failed}, location ${location}`,
    );
  }

  if (oldBase) {
    const old = await get(new URL('/', oldBase).href, { redirect: 'manual' });
    const location = old.headers?.get('location') ?? '';
    check(
      `the old address redirects to ${origin}`,
      [301, 302, 307, 308].includes(old.status) && location.startsWith(origin),
      old.failed
        ? `old address unreachable (${old.failed})`
        : `status ${old.status}, location "${location}"; make it the primary domain in Netlify and add a 301! rule for the old host in public/_redirects`,
    );
  }

  return results;
}

function parseArguments(argv) {
  const args = { baseUrl: undefined, canonicalBase: undefined, oldBase: undefined };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--canonical-base') args.canonicalBase = argv[++i];
    else if (argv[i] === '--old') args.oldBase = argv[++i];
    else if (!argv[i].startsWith('--')) args.baseUrl = argv[i];
  }
  return args;
}

async function main() {
  const { baseUrl, canonicalBase, oldBase } = parseArguments(process.argv.slice(2));
  if (!baseUrl) {
    console.error(
      'Usage: node scripts/verify-site.mjs <baseUrl> [--canonical-base <url>] [--old <oldBaseUrl>]',
    );
    process.exit(2);
  }
  const results = await verifySite({ baseUrl, canonicalBase, oldBase });
  for (const result of results) {
    console.log(
      result.ok
        ? `  ok   ${result.name}`
        : `  FAIL ${result.name}${result.detail ? `  -> ${result.detail}` : ''}`,
    );
  }
  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed for ${baseUrl}`);
  process.exit(failed.length ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await main();
}
