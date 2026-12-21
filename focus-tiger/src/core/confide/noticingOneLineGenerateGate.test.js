/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { noticingOneLineAllowsDesktopGenerate } from './noticingOneLineGenerateGate.js';

test('PO 2026-12-21 reopens desktop generate; rollback gate stays wired', () => {
  assert.equal(noticingOneLineAllowsDesktopGenerate(), true);
  const ui = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../ui/ConfideToYinUI.js'),
    'utf8'
  );
  assert.match(ui, /noticingOneLineAllowsDesktopGenerate\(\)/);
  assert.match(ui, /wantGenerate =\s*noticingOneLineAllowsDesktopGenerate\(\) &&/);
  assert.match(
    ui,
    /if \(!noticingOneLineAllowsDesktopGenerate\(\) \|\| !this._localAiRepliesEnabled\(\)\) \{\s*this\.hideGenerateLayer/
  );
});
