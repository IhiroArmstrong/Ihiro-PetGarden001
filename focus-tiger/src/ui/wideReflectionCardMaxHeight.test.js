/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));

describe('fix/wide-reflection-card-max-height', () => {
  const tigerSrc = readFileSync(join(here, 'TigerReflectionMoment.js'), 'utf8');

  it('relaxes the wide homepage v2 Reflection card cap above 36vh', () => {
    assert.match(tigerSrc, /tiger-reflection-wide-v2-max-height/);
    const m = tigerSrc.match(
      /@media \(min-width: 900px\) and \(min-height: 640px\) \{[\s\S]*?#tiger-reflection-moment[\s\S]*?max-height:\s*min\((\d+)vh,[\s\S]*?!important/
    );
    assert.ok(m, 'wide v2 max-height override missing');
    assert.ok(Number(m[1]) > 36, `wide cap ${m[1]}vh should exceed 36vh`);
  });

  it('drops the wide card toward the bottom strip so it grows downward, keeping Yin visible', () => {
    assert.match(
      tigerSrc,
      /#tiger-reflection-moment\[data-home-v2-dock="lower"\]:not\(\[data-home-v2-narrow-dock\]\) \{\s*bottom:\s*76px !important/
    );
  });

  it('keeps narrow v2 (<=479px) dock and the inline overflow fallback unchanged', () => {
    assert.match(tigerSrc, /min\(52vh, calc\(100dvh - 330px\)\)/);
    assert.match(tigerSrc, /min\(36vh, calc\(100dvh - 300px\)\)/);
    assert.match(tigerSrc, /'overflow-y:auto'/);
    assert.match(tigerSrc, /if \(homeV2 && !narrowV2\) \{\s*this\._injectWideV2ReflectionHeightStyles\(\)/);
    assert.match(tigerSrc, /:not\(\[data-home-v2-narrow-dock\]\)/);
  });
});
