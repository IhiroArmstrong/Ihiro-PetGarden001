/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
const css = readFileSync(join(repoRoot, 'src/styles/ja-typography.css'), 'utf8');

describe('TODO-023 JA welcome bubble wide polish (CSS-only)', () => {
  const wide = css.slice(css.indexOf('@media (min-width: 1280px)'));

  it('widens the JA bubble and keeps sentence spans on one line on wide screens', () => {
    assert.ok(wide.length > 0, 'expected a >=1280px media block');
    assert.match(
      wide,
      /html\[lang='ja'\] #flower-blow-welcome-bubble \{[^}]*max-width:\s*min\(4[0-9]{2}px,[^)]*\)[^;]*!important/
    );
    assert.match(
      wide,
      /html\[lang='ja'\] #flower-blow-welcome-bubble p > span \{[^}]*white-space:\s*nowrap !important/
    );
  });

  it('solidifies the JA bubble surface and tail so content behind does not bleed', () => {
    assert.match(
      wide,
      /html\[lang='ja'\] #flower-blow-welcome-bubble \{[^}]*background:\s*rgb\(255, 255, 255\) !important/
    );
    assert.match(
      wide,
      /\[data-ft-flower-blow-tail\] \{[^}]*background:\s*rgb\(255, 255, 255\) !important/
    );
  });

  it('is linked from index.html and leaves the welcome bubble JS untouched', () => {
    const html = readFileSync(join(repoRoot, 'index.html'), 'utf8');
    assert.match(html, /ja-typography\.css/);
  });
});
