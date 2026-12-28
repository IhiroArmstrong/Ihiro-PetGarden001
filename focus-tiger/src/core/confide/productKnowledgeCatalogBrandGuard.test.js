/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Regression guard: outbound KB short answers in productKnowledgeCatalog.json
 * must not expose the legacy brand "Focus tiger (Samatia)" / "Focus Tiger".
 * Keyword aliases (user-question match triggers) are intentionally not scanned,
 * so old-name queries can still recall the right entry.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(
  readFileSync(join(here, 'productKnowledgeCatalog.json'), 'utf8')
);

const LEGACY_BRAND = /focus[\s_-]*tiger|フォーカス[・\s]?タイガー/i;
const OUTBOUND_FIELDS = ['shortAnswerEn', 'capabilityStatementEn'];

test('catalog outbound short answers carry no legacy Focus Tiger brand', () => {
  const hits = [];
  for (const entry of catalog.entries) {
    for (const field of OUTBOUND_FIELDS) {
      const value = entry[field];
      if (typeof value === 'string' && LEGACY_BRAND.test(value)) {
        hits.push(`${entry.id}.${field}`);
      }
    }
  }
  assert.deepEqual(hits, []);
});

test('KB-EDU-0005 Growth Journey short answer names Samatia only', () => {
  const row = catalog.entries.find((entry) => entry.id === 'KB-EDU-0005');
  assert.ok(row, 'KB-EDU-0005 missing');
  assert.match(
    row.shortAnswerEn,
    /^Growth Journey is a five-stage guide in Samatia that reflects/
  );
  assert.doesNotMatch(row.shortAnswerEn, /Focus tiger \(Samatia\)/i);
  assert.doesNotMatch(row.shortAnswerEn, /Focus tiger（Samatia）/i);
});

test('catalog source path stays an infrastructure path, not outbound copy', () => {
  assert.equal(catalog.source, 'focus-tiger/docs/product-knowledge-base.md');
});
