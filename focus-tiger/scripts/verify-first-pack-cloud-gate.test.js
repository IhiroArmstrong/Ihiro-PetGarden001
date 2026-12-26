/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateSourceCloudGate,
  findCloudGateInlines,
  isInvitePackCloudGateOff,
  GATE_OFF_INLINES,
  GATE_ON_INLINES,
  SOURCE_ON_LINE
} from './verify-first-pack-cloud-gate.js';

const helperSrc = `${SOURCE_ON_LINE}\n  return true;\n`;

test('source compile-time helper with true fallback passes', () => {
  assert.equal(evaluateSourceCloudGate(helperSrc).ok, true);
});

test('source default false-only file fails', () => {
  const result = evaluateSourceCloudGate(
    'export let practiceBackupCloudEnabled = false;\n'
  );
  assert.equal(result.ok, false);
});

test('first-pack default is cloud ON; only explicit =0 is cloud-disabled', () => {
  assert.equal(isInvitePackCloudGateOff({}), false);
  assert.equal(isInvitePackCloudGateOff({ VITE_FT_PRACTICE_BACKUP_CLOUD: '0' }), true);
  assert.equal(isInvitePackCloudGateOff({ VITE_FT_PRACTICE_BACKUP_CLOUD: '1' }), false);
});

test('minified dist with gate OFF is still detected for explicit cloud-disabled pack', () => {
  const hits = findCloudGateInlines(
    [
      {
        file: 'dist/assets/app.js',
        text: 'let practiceBackupCloudEnabled=!1,foo=1'
      }
    ],
    GATE_OFF_INLINES
  );
  assert.equal(hits.length, 1);
  assert.equal(hits[0].token, 'practiceBackupCloudEnabled=!1');
});

test('open-gate dist must not include OFF inlines', () => {
  const off = findCloudGateInlines(
    [
      {
        file: 'dist/assets/app.js',
        text: 'let practiceBackupCloudEnabled=!0,foo=1'
      }
    ],
    GATE_OFF_INLINES
  );
  const on = findCloudGateInlines(
    [
      {
        file: 'dist/assets/app.js',
        text: 'let practiceBackupCloudEnabled=!0,foo=1'
      }
    ],
    GATE_ON_INLINES
  );
  assert.equal(off.length, 0);
  assert.equal(on.length, 1);
});

test('desktop pack defaults the cloud gate ON and keeps explicit =0 off', async () => {
  const { readFileSync } = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const packSrc = readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../desktop/scripts/pack.js'),
    'utf8'
  );
  assert.match(packSrc, /const cloudGateOff = process\.env\.VITE_FT_PRACTICE_BACKUP_CLOUD === '0'/);
  assert.match(packSrc, /VITE_FT_PRACTICE_BACKUP_CLOUD: cloudGateOff \? '0' : '1'/);
  assert.doesNotMatch(packSrc, /VITE_FT_PRACTICE_BACKUP_CLOUD !== '1'/);
});
