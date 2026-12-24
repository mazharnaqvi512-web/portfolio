import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildFontsCss, iconRules, textCharacters, usedIcons } from './build-fonts.mjs';

const SAMPLE = `
.pi-bars:before {
    content: "\\e91d";
}

.pi-github:before {
    content: "\\e9b5";
}

.pi-times:before {
    content: "\\e90b";
}
`;

test('reads every icon rule from the PrimeIcons stylesheet', () => {
  assert.deepEqual([...iconRules(SAMPLE).keys()], ['bars', 'github', 'times']);
});

test('keeps only icons the sources use, ignoring look-alikes such as api-config', () => {
  const rules = iconRules(SAMPLE);
  const used = usedIcons(
    ["import '../api-config';", '<i class="pi pi-github"></i>', "icon: 'pi pi-bars'"],
    rules,
  );
  assert.deepEqual(used, ['bars', 'github']);
});

test('the icon font is cut to the glyphs of the icons in use', () => {
  const { iconCharacters } = buildFontsCss({
    primeIconsCss: SAMPLE,
    sources: ['pi-times pi-bars'],
  });
  assert.equal(iconCharacters, '\u{e91d}\u{e90b}');
});

test('the stylesheet loads only the cut-down WOFF2 fonts and has rules for the icons in use', () => {
  const { css } = buildFontsCss({ primeIconsCss: SAMPLE, sources: ['pi-times'] });
  const sources = [...css.matchAll(/url\('([^']+)'\)/g)].map((match) => match[1]);
  assert.deepEqual(sources, ['./fonts/inter.woff2', './fonts/primeicons.woff2']);
  assert.match(css, /\.pi-times:before \{\n {2}content: '\\e90b';\n\}/);
  assert.doesNotMatch(css, /pi-bars/);
});

test('the text font keeps ASCII and the non-ASCII characters the sources use', () => {
  const chars = textCharacters(['Angular — 6+ years… © 2026', 'Ünïcode'], '');
  for (const ch of 'Az09 !~—…©Üï') assert.ok(chars.includes(ch), `missing ${ch}`);
  assert.ok(!chars.includes('\n'));
  assert.ok(!chars.includes('é'), 'nothing beyond ASCII and the sources when extra is empty');
});

test('the generated fonts are up to date with the icons and characters the site uses', () => {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'build-fonts.mjs');
  // Throws (failing the test) when the check exits 1.
  execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' });
});
