import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildIconsCss, iconRules, usedIcons } from './build-icons.mjs';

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

test('the generated font-face offers only WOFF2 and WOFF, WOFF2 first', () => {
  const css = buildIconsCss({ primeIconsCss: SAMPLE, sources: ['pi-times'] });
  const fontFace = /@font-face\s*\{[\s\S]*?\}/.exec(css)[0];
  assert.doesNotMatch(fontFace, /\.eot|\.ttf|\.svg/);
  assert.ok(fontFace.indexOf('woff2') < fontFace.indexOf("woff')"));
  assert.match(css, /\.pi-times:before \{\n {2}content: "\\e90b";\n\}/);
  assert.doesNotMatch(css, /pi-bars/);
});

test('src/styles/icons.css is up to date with the icons the site uses', () => {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'build-icons.mjs');
  // Throws (failing the test) when the check exits 1.
  execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' });
});
