import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { verifySite } from './verify-site.mjs';

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=()',
};

/** A tiny stand-in for the real site, with switches for each kind of defect the script must catch. */
async function startSite(t, options = {}) {
  let origin;
  const server = http.createServer((req, res) => {
    const canon = options.canonical ?? origin;
    const listed = options.canonicalOnly ? origin : canon;
    const send = (status, type, body, extra = {}) => {
      res.writeHead(status, {
        'content-type': type,
        ...(options.omitSecurityHeaders ? {} : SECURITY_HEADERS),
        ...extra,
      });
      res.end(body);
    };
    const page = (path, title) => `<!doctype html><html><head><title>${title}</title>
      <meta name="description" content="About this page">
      ${options.noindex ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow">'}
      <meta property="og:title" content="${options.ogTitleMismatch ? 'Something else' : title}">
      <meta property="og:url" content="${canon}${path}">
      <meta property="og:image" content="${canon}/og.png">
      <meta name="twitter:card" content="summary_large_image">
      <link rel="canonical" href="${canon}${path}">
      <link rel="preload" as="font" crossorigin="anonymous" href="/media/inter-ABC123.woff2">
      <script id="ld" type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite"}</script>
      </head><body><app-root>${title}</app-root></body></html>`;

    if (req.url === '/sitemap.xml') {
      send(
        200,
        'application/xml',
        `<urlset><url><loc>${listed}/</loc></url><url><loc>${listed}/about/</loc></url></urlset>`,
      );
    } else if (req.url === '/robots.txt') {
      send(200, 'text/plain', `User-agent: *\nAllow: /\n\nSitemap: ${canon}/sitemap.xml\n`);
    } else if (req.url === '/') {
      send(
        200,
        'text/html',
        page('/', 'Home'),
        options.pagesCachedForAYear
          ? { 'cache-control': 'public, max-age=31536000, immutable' }
          : { 'cache-control': 'public, max-age=0, must-revalidate' },
      );
    } else if (req.url === '/media/inter-ABC123.woff2') {
      send(200, 'font/woff2', 'font', {
        'cache-control': options.mediaNotCached
          ? 'public, max-age=0, must-revalidate'
          : 'public, max-age=31536000, immutable',
      });
    } else if (req.url === '/about/') {
      send(200, 'text/html', page('/about/', 'About'));
    } else if (req.url === '/about') {
      send(301, 'text/plain', '', { location: '/about/' });
    } else if (req.url === '/github') {
      send(200, 'text/html', '<app-root>github</app-root>');
    } else if (req.url === '/og.png') {
      send(200, 'image/png', 'png');
    } else {
      send(404, 'text/html', '<app-root>Page not found</app-root>');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return origin;
}

/** An "old address" that either redirects somewhere or simply serves a page. */
async function startOldAddress(t, redirectTo) {
  const server = http.createServer((req, res) => {
    if (redirectTo) {
      res.writeHead(301, { location: `${redirectTo}/` });
      res.end();
    } else {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('still here');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

const failures = (results) => results.filter((result) => !result.ok).map((result) => result.name);

test('a correct site passes every check', async (t) => {
  const baseUrl = await startSite(t);

  const results = await verifySite({ baseUrl });

  assert.deepEqual(failures(results), []);
  assert.ok(results.length > 25, `only ${results.length} checks ran`);
});

test('a site built for another domain fails on sitemap, robots.txt and og:image', async (t) => {
  const baseUrl = await startSite(t, { canonical: 'https://old-address.example.net' });

  const failed = failures(await verifySite({ baseUrl })).join('\n');

  assert.match(failed, /every sitemap URL is on/);
  assert.match(failed, /robots.txt points at the sitemap on the right domain/);
  assert.match(failed, /og:image is an absolute URL on the right domain/);
});

test('pages whose canonical and og:url disagree with the sitemap are caught', async (t) => {
  const baseUrl = await startSite(t, {
    canonical: 'https://old-address.example.net',
    canonicalOnly: true,
  });

  const failed = failures(await verifySite({ baseUrl })).join('\n');

  assert.match(failed, /canonical is its own URL/);
  assert.match(failed, /og:url matches canonical/);
});

test('--canonical-base lets a local copy built for the real domain pass', async (t) => {
  const baseUrl = await startSite(t, { canonical: 'https://real-domain.test' });

  const results = await verifySite({ baseUrl, canonicalBase: 'https://real-domain.test' });

  assert.deepEqual(failures(results), []);
});

test('missing security headers are reported one by one', async (t) => {
  const baseUrl = await startSite(t, { omitSecurityHeaders: true });

  const failed = failures(await verifySite({ baseUrl }));

  for (const header of Object.keys(SECURITY_HEADERS)) {
    assert.ok(failed.includes(`security header ${header}`), `${header} not reported`);
  }
});

test('pages cached long-term are caught (visitors would keep an old version)', async (t) => {
  const baseUrl = await startSite(t, { pagesCachedForAYear: true });

  assert.deepEqual(failures(await verifySite({ baseUrl })), ['pages are not cached long-term']);
});

test('hashed media files without long-term caching are caught', async (t) => {
  const baseUrl = await startSite(t, { mediaNotCached: true });

  assert.deepEqual(failures(await verifySite({ baseUrl })), [
    'hashed media files are cached long-term',
  ]);
});

test('an og:title that differs from the title is caught', async (t) => {
  const baseUrl = await startSite(t, { ogTitleMismatch: true });

  assert.match(failures(await verifySite({ baseUrl })).join('\n'), /og:title matches the title/);
});

test('a noindex page is caught', async (t) => {
  const baseUrl = await startSite(t, { noindex: true });

  assert.match(failures(await verifySite({ baseUrl })).join('\n'), /is indexable/);
});

test('the old address must redirect to the new one', async (t) => {
  const baseUrl = await startSite(t);
  const redirecting = await startOldAddress(t, baseUrl);
  const stillServing = await startOldAddress(t, undefined);

  const good = await verifySite({ baseUrl, oldBase: redirecting });
  const bad = await verifySite({ baseUrl, oldBase: stillServing });

  assert.deepEqual(failures(good), []);
  assert.equal(failures(bad).length, 1);
  assert.match(failures(bad)[0], /old address redirects/);
  assert.match(bad.find((result) => !result.ok).detail, /primary domain/);
});

test('an unreachable site fails cleanly instead of throwing', async () => {
  const results = await verifySite({ baseUrl: 'http://127.0.0.1:1' });

  assert.ok(failures(results).length > 0);
  assert.ok(failures(results).includes('sitemap.xml is served'));
});
