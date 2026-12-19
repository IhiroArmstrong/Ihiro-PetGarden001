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
const src = readFileSync(join(here, 'WhySamatiaDeckUI.js'), 'utf8');
const locale = readFileSync(
  join(here, '../locales/slices/why-samatia-deck.json'),
  'utf8'
);

describe('WhySamatiaDeckUI', () => {
  it('uses glass deck factory and cold-start seen gate on skip and live CTAs', () => {
    assert.match(src, /createGlassCard\(\{[\s\S]*deck: true/);
    assert.match(src, /id: 'why-samatia-deck-card'/);
    assert.match(src, /markColdStartGoalSeen/);
    assert.match(src, /why-samatia-deck-skip/);
  });

  it('close() re-syncs in-app reminder for return-after-gap welcome', () => {
    assert.match(
      src,
      /queueMicrotask\(\(\) => \{\s*globalThis\.__inAppReminder\?\.sync\?\.\(\);\s*\}\)/
    );
  });

  it('supports manual reopen without rewriting cold-start seen', () => {
    assert.match(src, /open\(options = \{\}\)/);
    assert.match(src, /this\._manual = Boolean\(options\.manual\)/);
    assert.match(src, /_markColdStartSeenIfAuto/);
    assert.match(src, /if \(!this\._manual\)/);
  });

  it('supports pagination via dots, keyboard, wheel, and swipe', () => {
    assert.match(src, /ArrowRight/);
    assert.match(src, /why-samatia-deck-dot-/);
    assert.match(src, /addEventListener\('wheel'/);
  });

  it('wires P1–P4 CTAs and P5 four-choice test ids', () => {
    assert.match(src, /why-samatia-deck-p\$\{i \+ 1\}-cta/);
    assert.match(src, /dataset\.testid = `cold-start-goal-\$\{id\}`/);
    assert.match(src, /isConfideCtaEnabled/);
  });

  it('ja locale has no empty keys and Skip is とばす', () => {
    const data = JSON.parse(locale);
    for (const key of Object.keys(data.en)) {
      assert.ok(data.ja[key]?.length, `missing ja for ${key}`);
      assert.ok(data.zh[key]?.length, `missing zh for ${key}`);
    }
    assert.equal(data.ja.WHY_SAMATIA_DECK_SKIP, 'とばす');
  });
});