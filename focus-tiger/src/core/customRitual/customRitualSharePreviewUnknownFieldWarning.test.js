/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// U3 audit: Custom Practice share deep-link preview must not show
// "Ignored unknown field: id", and must not expose internal field names.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCustomRitualSharePayload } from './customRitualSharePayload.js';

const here = dirname(fileURLToPath(import.meta.url));

function shareJson(extraTop = {}, ritualExtra = {}) {
  return {
    kind: 'custom-ritual-share',
    shareVersion: 1,
    ...extraTop,
    ritual: {
      schemaVersion: 1,
      title: 'Shared evening close',
      locale: 'en',
      ambientSoundId: 'rain',
      steps: [
        { kind: 'bell', role: 'open' },
        { kind: 'prompt', text: 'Notice one thing you can hear.' }
      ],
      ...ritualExtra
    }
  };
}

test('U3: top-level transport id / editToken / v on a share response are not warned as unknown', () => {
  const result = validateCustomRitualSharePayload(
    shareJson({ id: 'AbC1234567', editToken: 'tok', v: 1 })
  );
  assert.equal(result.ok, true);
  assert.equal(
    result.warnings.some((w) => w.startsWith('dropped_unknown_field:')),
    false,
    JSON.stringify(result.warnings)
  );
  assert.equal(result.payload.id, undefined);
});

test('U3: ritual-level id stays silently stripped (unchanged)', () => {
  const result = validateCustomRitualSharePayload(shareJson({}, { id: 'crt_local' }));
  assert.equal(result.ok, true);
  assert.equal(
    result.warnings.some((w) => w.includes('dropped_unknown')),
    false
  );
});

test('U3: genuinely unknown fields are still dropped and reported', () => {
  const result = validateCustomRitualSharePayload(
    shareJson({ id: 'AbC1234567', futureFlag: true }, { mystery: 1 })
  );
  assert.equal(result.ok, true);
  assert.ok(result.warnings.includes('dropped_unknown_field:futureFlag'));
  assert.ok(result.warnings.includes('dropped_unknown_ritual_field:mystery'));
  assert.equal(result.warnings.includes('dropped_unknown_field:id'), false);
});

test('U3: preview warning copy hides internal field names and de-duplicates', () => {
  const src = readFileSync(
    join(here, '../../ui/customRitualSharePreviewUI.js'),
    'utf8'
  );
  assert.match(src, /function droppedFieldWarningCopy\(\)/);
  assert.match(src, /\\\{field\\\}/);
  assert.doesNotMatch(src, /slice\('dropped_unknown_field:'\.length\)/);
  assert.doesNotMatch(src, /slice\('dropped_unknown_ritual_field:'\.length\)/);
  assert.match(src, /if \(shown\.has\(text\)\) continue;/);
});

test('U3: localized dropped-field templates reduce to a gentle hint without {field}', () => {
  const slices = JSON.parse(
    readFileSync(join(here, '../../locales/slices/custom-rituals-library.json'), 'utf8')
  );
  const found = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) {
      if (k === 'CUSTOM_RITUALS_PREVIEW_WARN_DROPPED_FIELD' && typeof v === 'string') found.push(v);
      else walk(v);
    }
  };
  walk(slices);
  assert.ok(found.length >= 3, 'en/zh/ja templates present');
  for (const tpl of found) {
    const gentle = tpl.replace(/\s*[:：]?\s*\{field\}\s*/, '').trim();
    assert.ok(gentle.length > 0, tpl);
    assert.doesNotMatch(gentle, /\{field\}|[:：]\s*$/);
  }
});
