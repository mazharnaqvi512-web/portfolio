#!/usr/bin/env node
/**
 * Writes the site's fonts, cut down to what the site uses, and the stylesheet that loads them:
 *
 *   src/styles/fonts/inter.woff2       Inter (OFL), only the characters in the sources, weights 400-700
 *   src/styles/fonts/primeicons.woff2  PrimeIcons (MIT), only the icons the sources use
 *   src/styles/fonts.css               their @font-face rules, a metric-matched fallback, the .pi-* rules
 *
 * Why: the full Inter from Google Fonts was a 47 kB download from another origin and the full
 * PrimeIcons font 35 kB; cut down they are about 20 kB and 4 kB, served from this site and
 * preloaded by the build. (PrimeIcons' own CSS also listed the IE-only .eot first, which the
 * Angular 22 build then preloaded on every page.)
 *
 *   npm run fonts             regenerate after using a new pi-* icon or a new non-ASCII character
 *   npm run fonts -- --check  exit 1 if any generated file is out of date (run by test:scripts)
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PRIMEICONS_CSS = join(ROOT, 'node_modules/primeicons/primeicons.css');
const PRIMEICONS_FONT = join(ROOT, 'node_modules/primeicons/fonts/primeicons.woff2');
const INTER_FONT = join(
  ROOT,
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
);
const OUT_DIR = join(ROOT, 'src/styles');
const OUT_CSS = join(OUT_DIR, 'fonts.css');
const OUT_INTER = join(OUT_DIR, 'fonts/inter.woff2');
const OUT_ICONS = join(OUT_DIR, 'fonts/primeicons.woff2');

/** Weights the design uses (font-normal, -medium, -semibold, -bold); the rest of the axis is cut. */
const INTER_WEIGHTS = { min: 400, max: 700 };

/**
 * Typographic characters kept even if no source uses them yet, so content edits rarely need a
 * regeneration. A character missing from the font still shows, in the fallback font.
 */
const EXTRA_CHARACTERS = '–‘’“”•×é';

/** Inter's vertical metrics (hhea ascender 1984 and descender 494, of 2048 units per em). */
const INTER_ASCENT = 1984 / 2048;
const INTER_DESCENT = 494 / 2048;

/**
 * Arial scaled to take up the same space as Inter, shown while Inter loads so the text barely
 * reflows when it arrives. Arial has only regular and bold, and the site turns off synthetic
 * bold, so weights 600-700 get Arial Bold. sizeAdjust is how much wider Inter set this site's
 * page text than Arial did, measured in Chrome with canvas measureText (regular: Inter 400 vs
 * Arial; bold: Inter 600 and 700 vs Arial Bold).
 */
const FALLBACKS = [
  { weight: '400 500', local: ['Arial', 'ArialMT'], sizeAdjust: 1.057 },
  { weight: '600 700', local: ['Arial Bold', 'Arial-BoldMT'], sizeAdjust: 1.015 },
];

/** The @font-face rule for one fallback; the overrides are divided by size-adjust, which scales them too. */
export function fallbackFontFace({ weight, local, sizeAdjust }) {
  const percent = (value) => `${Number((value * 100).toFixed(2))}%`;
  return `@font-face {
  font-family: 'Inter Fallback';
  font-weight: ${weight};
  src: ${local.map((name) => `local('${name}')`).join(', ')};
  size-adjust: ${percent(sizeAdjust)};
  ascent-override: ${percent(INTER_ASCENT / sizeAdjust)};
  descent-override: ${percent(INTER_DESCENT / sizeAdjust)};
  line-gap-override: 0%;
}`;
}

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|html|scss)$/.test(entry.name) && !entry.name.endsWith('.spec.ts') ? [path] : [];
  });
}

/** Every `.pi-name:before { content: "..." }` rule in the PrimeIcons stylesheet. */
export function iconRules(css) {
  const rules = new Map();
  for (const match of css.matchAll(/\.pi-([a-z0-9-]+):before\s*\{\s*content:\s*("[^"]+");\s*\}/g)) {
    rules.set(match[1], match[2]);
  }
  return rules;
}

/** Icon names referenced anywhere in the given sources, limited to icons that exist. */
export function usedIcons(sources, available) {
  const used = new Set();
  for (const source of sources) {
    for (const match of source.matchAll(/\bpi-([a-z0-9-]+)/g)) {
      if (available.has(match[1])) used.add(match[1]);
    }
  }
  return [...used].sort();
}

/** Printable ASCII, every non-ASCII character in the sources, and EXTRA_CHARACTERS; sorted. */
export function textCharacters(sources, extra = EXTRA_CHARACTERS) {
  const chars = new Set();
  for (let code = 0x20; code <= 0x7e; code++) chars.add(String.fromCharCode(code));
  for (const ch of extra) chars.add(ch);
  for (const source of sources) {
    for (const ch of source) {
      const code = ch.codePointAt(0);
      // Letters and punctuation only: skip control characters and the private-use area.
      if (code > 0x7e && code >= 0xa0 && !(code >= 0xe000 && code <= 0xf8ff)) chars.add(ch);
    }
  }
  return [...chars].sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join('');
}

/** The character a `content: "\e9b5"` value stands for. */
function iconCharacter(content) {
  return String.fromCodePoint(parseInt(content.replace(/["\\]/g, ''), 16));
}

export function buildFontsCss({ primeIconsCss, sources }) {
  const rules = iconRules(primeIconsCss);
  const icons = usedIcons(sources, rules);
  const iconCss = icons
    .map((name) => `.pi-${name}:before {\n  content: ${rules.get(name).replaceAll('"', "'")};\n}`)
    .join('\n\n');
  const css = `/* Generated by scripts/build-fonts.mjs. Do not edit; run \`npm run fonts\`. */

/* Inter (SIL Open Font License 1.1), cut down to this site's characters and weights. */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: ${INTER_WEIGHTS.min} ${INTER_WEIGHTS.max};
  font-display: swap;
  src: url('./fonts/inter.woff2') format('woff2');
}

/* Shown until Inter arrives: Arial scaled to Inter's size. */
${FALLBACKS.map(fallbackFontFace).join('\n\n')}

/* PrimeIcons (MIT), only the icons this site uses. */
@font-face {
  font-family: 'primeicons';
  font-display: block;
  src: url('./fonts/primeicons.woff2') format('woff2');
  font-weight: normal;
  font-style: normal;
}

.pi {
  font-family: 'primeicons';
  speak: none;
  font-style: normal;
  font-weight: normal;
  font-variant: normal;
  text-transform: none;
  line-height: 1;
  display: inline-block;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.pi:before {
  backface-visibility: hidden;
}

.pi-fw {
  width: 1.28571429em;
  text-align: center;
}

.pi-spin {
  animation: pi-spin 2s infinite linear;
}

@keyframes pi-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(359deg);
  }
}

${iconCss}
`;
  return { css, iconCharacters: icons.map((name) => iconCharacter(rules.get(name))).join('') };
}

async function buildAll() {
  const { default: subsetFont } = await import('subset-font');
  const sources = sourceFiles(join(ROOT, 'src'))
    .filter((path) => path !== OUT_CSS)
    .map((path) => readFileSync(path, 'utf8'));
  const { css, iconCharacters } = buildFontsCss({
    primeIconsCss: readFileSync(PRIMEICONS_CSS, 'utf8'),
    sources,
  });
  const inter = await subsetFont(readFileSync(INTER_FONT), textCharacters(sources), {
    targetFormat: 'woff2',
    variationAxes: { wght: INTER_WEIGHTS },
  });
  const icons = await subsetFont(readFileSync(PRIMEICONS_FONT), iconCharacters, {
    targetFormat: 'woff2',
  });
  return [
    [OUT_CSS, Buffer.from(css)],
    [OUT_INTER, inter],
    [OUT_ICONS, icons],
  ];
}

function readOrEmpty(path) {
  try {
    return readFileSync(path);
  } catch {
    return Buffer.alloc(0);
  }
}

async function main() {
  const check = process.argv.includes('--check');
  const outputs = await buildAll();
  if (check) {
    const stale = outputs.filter(([path, content]) => {
      const current = readOrEmpty(path);
      // Git may check text out with CRLF line endings on Windows.
      return path.endsWith('.css')
        ? current.toString('utf8').replace(/\r\n/g, '\n') !== content.toString('utf8')
        : !current.equals(content);
    });
    if (stale.length) {
      for (const [path] of stale) console.error(`${relative(ROOT, path)} is out of date`);
      console.error('run npm run fonts');
      process.exit(1);
    }
    console.log('fonts are up to date');
    return;
  }
  for (const [path, content] of outputs) {
    writeFileSync(path, content);
    console.log(`wrote ${relative(ROOT, path)} (${(content.length / 1024).toFixed(1)} kB)`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await main();
}
