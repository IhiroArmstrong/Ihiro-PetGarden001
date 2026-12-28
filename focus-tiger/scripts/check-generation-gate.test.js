/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  collectReleaseNoGenerateErrors,
  parseGenerationSurfaces,
  runGenerationGateReport
} from './check-generation-gate.js';

const here = dirname(fileURLToPath(import.meta.url));
const doc = readFileSync(join(here, '../docs/GENERATION_SURFACES.md'), 'utf8');

test('inventory table names the production prompt and says cloud was checked', () => {
  const rows = parseGenerationSurfaces(doc);
  assert.ok(rows.length >= 8);
  assert.ok(rows.some((row) => row.anchor === 'desktop/companion/l1Hold.js:117'));
  assert.match(doc, /已查、无/);
  assert.match(doc, /turns\.jsonl/);
});

test('report mode matches the tree and does not require a failing exit', () => {
  const report = runGenerationGateReport({ check: false });
  assert.equal(report.exitCode, 0);
  assert.equal(report.drift, 0);
  assert.equal(report.scanned.cloudHits.length, 0);
  assert.ok(report.scanned.promptSites.includes('desktop/companion/l1Hold.js:117'));
  assert.match(report.lines.join('\n'), /cloud-llm-result=已查、无/);
  assert.match(report.lines.join('\n'), /product-generate=guardedGenerate/);
  assert.match(report.lines.join('\n'), /release-no-generate=ok/);
});

test('check mode stays green when product generate is wired', () => {
  const report = runGenerationGateReport({
    check: true,
    root: join(here, '../'),
    docText: doc
  });
  assert.equal(report.exitCode, 0);
});

test('G1: confide visible generate rows are release-reachable only behind safety locks (PO 2026-12-21)', () => {
  const rows = parseGenerationSurfaces(doc);
  for (const id of ['confide-observe-l3', 'confide-chat-l3', 'confide-observe-retry']) {
    const row = rows.find((item) => item.pathId === id);
    assert.ok(row, id);
    assert.equal(row.visible, 'yes');
    assert.equal(row.releaseReach, 'gated');
  }
  const errors = collectReleaseNoGenerateErrors({
    rows,
    root: join(here, '../')
  });
  assert.deepEqual(errors, []);
});

test('G1 fails when a confide row drops back to releaseReach no', () => {
  const gatedCell = '| none-until-pr3 | yes | gated | desktop/companion/l1Hold.js:117 |';
  const broken = doc.replace(
    '| confide-observe-l3 |',
    '| confide-observe-l3 |'
  ).replace(
    gatedCell,
    '| none-until-pr3 | yes | no | desktop/companion/l1Hold.js:117 |'
  );
  // The fixture must really rewrite the confide-observe-l3 row; otherwise the
  // negative check below would silently run against the untouched table.
  assert.notEqual(broken, doc);
  const rows = parseGenerationSurfaces(broken);
  assert.equal(rows.find((row) => row.pathId === 'confide-observe-l3')?.releaseReach, 'no');
  const errors = collectReleaseNoGenerateErrors({
    rows,
    root: join(here, '../')
  });
  assert.ok(errors.some((err) => /confide-observe-l3 releaseReach must be gated/.test(err)));
});

test('G1 fails when a safety lock leaves the Confide send path', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, cpSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const root = mkdtempSync(join(tmpdir(), 'ft-gen-gate-'));
  const src = join(here, '../');
  for (const rel of [
    'src/core/confide/noticingOneLineGenerateGate.js',
    'src/ui/ConfideToYinUI.js',
    'src/core/yinPersonalizationEngine.js',
    'src/core/desktopCompanionL2Route.js',
    'desktop/scripts/pack.js'
  ]) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    cpSync(join(src, rel), join(root, rel));
  }
  const rows = parseGenerationSurfaces(doc);
  assert.deepEqual(collectReleaseNoGenerateErrors({ rows, root }), []);
  const uiPath = join(root, 'src/ui/ConfideToYinUI.js');
  const ui = readFileSync(uiPath, 'utf8');
  writeFileSync(uiPath, ui.replace('!isConfideSafetyGenerateLatchActive(', 'false && ('));
  assert.ok(
    collectReleaseNoGenerateErrors({ rows, root }).some((err) =>
      /safety lock !isConfideSafetyGenerateLatchActive/.test(err)
    )
  );
  writeFileSync(uiPath, ui);
  const routePath = join(root, 'src/core/desktopCompanionL2Route.js');
  writeFileSync(
    routePath,
    readFileSync(routePath, 'utf8').replace(
      'route === CONFIDE_ROUTE.SAFETY_REDIRECT) return false;',
      ''
    )
  );
  assert.ok(
    collectReleaseNoGenerateErrors({ rows, root }).some((err) =>
      /route lock: route === CONFIDE_ROUTE.SAFETY_REDIRECT/.test(err)
    )
  );
});
