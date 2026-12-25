# Deploying the portfolio

The site is a **fully static build** (prerendered HTML + JS), so any free static host works. These steps use Netlify because it needs no Git repository and no command line.

## 1. Build

```
npm run build
```

This runs the Angular build and then `scripts/postbuild.mjs`, which adds `sitemap.xml`, `robots.txt` and `404.html`. The upload folder is:

```
dist/my-app-21/browser
```

To check the build locally exactly as the host will serve it (including the 404 page and `/github`):

```
npm run serve:dist
```

then open http://localhost:4400.

## 2. Upload to Netlify (no Git needed)

1. Go to https://app.netlify.com/drop and sign in (a free account is enough).
2. Drag the **`dist/my-app-21/browser`** folder onto the page.
3. Netlify gives the site a random address like `https://random-name-123.netlify.app`.
4. In Site configuration, choose **Change site name** and set it to **`syed-mazhar-hussain`**. The site itself lives at **https://syedmazhar.com** (bought through Netlify, Netlify DNS, Let's Encrypt certificate); the `.netlify.app` address redirects there.

`public/_redirects` and `public/_headers` are picked up automatically (they send the old `.netlify.app` address to the domain, make `/github` work and add basic security headers).

## 3. The site's address

Canonical links, share previews and the sitemap use one setting. Change this line in `src/app/core/config/site-config.ts`:

```ts
const BASE_URL = 'https://syedmazhar.com';
```

then run `npm run build` and upload the folder again. For a move to another domain, follow the checklist below.

## 4. After it is live

- Run the outside check: `npm run verify:site -- https://<your-address>`. It fetches every page in the sitemap and checks title, canonical, share-preview tags, structured data, the share image, the 404 page, security headers, the `/about` → `/about/` redirect and http → https. It exits 1 if anything fails. (`npm run test:scripts` tests the checker itself.)
- Check the share preview by pasting the address into a LinkedIn post draft, and test it at https://www.opengraph.xyz.
- Submit `https://<your-address>/sitemap.xml` in Google Search Console.

## Changing the domain (checklist)

1. Buy the domain and attach it in Netlify (Domain management → add domain), then make it the **primary** domain and wait for the HTTPS certificate. Making it primary does **not** redirect the old `.netlify.app` address (checked: it still answered 200), so `public/_redirects` has a `301!` rule for that; point its target at the new domain.
2. Set `BASE_URL` in `src/app/core/config/site-config.ts` (section 3 above) and the redirect rule's target in `public/_redirects`.
3. `npm run build`, check the zip contents, upload as usual.
4. Run `npm run verify:site -- https://<new-domain> --old https://<previous-address>`. All checks must pass, including "the old address redirects".
5. Update the "Live site" link in `README.md` and the examples in this file.
6. If the backend is deployed, add the new origin to its `CORS_ALLOWED_ORIGINS` (keep the old one until step 4 passes). Without this the browser blocks every API call from the new address.
7. Update the GitHub repository's Website field and the LinkedIn profile link, and add the new domain as a property in Google Search Console, then submit the sitemap.

To test a build before uploading it, serve it locally and point the checker at it: `npm run verify:site -- http://localhost:4400 --canonical-base https://<new-domain>`.

## Updating content later

Everything on the site comes from a few files; edit one, rebuild, upload again:

| What | File |
|---|---|
| Projects | `src/app/features/projects/data/projects.data.ts` |
| Work history | `src/app/features/experience/data/experience.data.ts` |
| Skills | `src/app/core/config/technologies-config.ts` |
| Education | `src/app/core/config/education-config.ts` |
| Name, role, years of experience, availability | `src/app/core/config/app-config.ts` |
| LinkedIn / email / GitHub links | `src/app/core/config/social-config.ts`, `github-config.ts` |
| Feature switches (blog, AI assistant ...) | `src/environments/environment.ts` |

`npm test` includes a launch-readiness check that fails if a placeholder (`TODO_...`) or an overstated years-of-experience value gets in.

**Fonts and icons.** The site serves its own cut-down copies of Inter and PrimeIcons (`src/styles/fonts/`, plus `src/styles/fonts.css`, all generated). After adding a new `pi pi-...` icon or a new non-ASCII character such as an accented letter, run `npm run fonts`; `npm run test:scripts` fails while they are out of date.

## Switched off for launch

- **AI assistant**: it answers from canned text, not a real model, so it is off (`aiAssistant: false`).
- **Blog**: off until there is a first article (`blog: false`); this also hides the nav link. When you turn it on, remove `/blog` from `EXCLUDED_FROM_SITEMAP` in `scripts/postbuild.mjs`.
- **Case studies**: the page exists but is empty and unlinked; it is left out of the sitemap for now.
- **Resume PDF**: not published. Your resume contains your phone number; add the PDF as `public/resume.pdf` and set `pdfUrl` in `src/app/core/config/resume-config.ts` only if you are happy for that to be public.
- **Backend (`portfolio-api`)**: hosted on Railway, and `apiBaseUrl` in `src/environments/environment.ts` points at it. The contact form sends there: the backend stores each message and emails it to you through Resend (see its README, "Email notifications"). If the backend cannot be reached, the form offers to send through the visitor's email app instead. The browser calls Railway directly, not through a Netlify proxy, so the backend's per-visitor rate limit sees each visitor's own address; its `CORS_ALLOWED_ORIGINS` must keep allowing `https://syedmazhar.com`. Projects, experience and the rest keep coming from this app's own data unless `contentFromApi` is also set. The AI assistant also needs `featureFlags.aiAssistant` and an Anthropic key on the server. The API loads JSON generated from this app's data files with `npm run export:content`; re-run the export after changing content here, or the assistant will answer from stale data.
