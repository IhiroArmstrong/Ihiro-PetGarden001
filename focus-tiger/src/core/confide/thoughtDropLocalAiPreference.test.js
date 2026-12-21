/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY,
  readThoughtDropLocalAiRepliesEnabled,
  resetThoughtDropLocalAiRepliesSessionOverride,
  writeThoughtDropLocalAiRepliesEnabled
} from './thoughtDropLocalAiPreference.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from '../localStateKeys.js';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v))
  };
}

test('Local AI replies switch defaults on and persists off/on', () => {
  resetThoughtDropLocalAiRepliesSessionOverride();
  const storage = memStorage();
  assert.equal(readThoughtDropLocalAiRepliesEnabled(storage), true);
  assert.equal(writeThoughtDropLocalAiRepliesEnabled(false, storage), true);
  assert.equal(storage.getItem(THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY), '0');
  assert.equal(readThoughtDropLocalAiRepliesEnabled(storage), false);
  writeThoughtDropLocalAiRepliesEnabled(true, storage);
  assert.equal(readThoughtDropLocalAiRepliesEnabled(storage), true);
});

test('storage errors fall back to default on, and a failed write keeps the session choice', () => {
  resetThoughtDropLocalAiRepliesSessionOverride();
  const throwing = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceeded');
    }
  };
  assert.equal(readThoughtDropLocalAiRepliesEnabled(throwing), true);
  assert.equal(readThoughtDropLocalAiRepliesEnabled(null), true);
  assert.equal(writeThoughtDropLocalAiRepliesEnabled(false, throwing), false);
  assert.equal(readThoughtDropLocalAiRepliesEnabled(throwing), false);
  resetThoughtDropLocalAiRepliesSessionOverride();
});

test('storage key is on the reset whitelist', () => {
  assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(THOUGHT_DROP_LOCAL_AI_REPLIES_STORAGE_KEY));
});

test('Confide card wires the note, the switch, and ANDs the switch into wantGenerate', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const ui = readFileSync(join(here, '../../ui/ConfideToYinUI.js'), 'utf8');
  assert.match(ui, /this\.bodyEl\.append\(\s*this\.blurbEl,\s*this\.localAiNoteEl,\s*this\.localAiToggleWrap,/);
  assert.match(ui, /THOUGHT_DROP_LOCAL_AI_DISCLAIMER/);
  assert.match(ui, /THOUGHT_DROP_LOCAL_AI_TOGGLE_LABEL/);
  assert.match(
    ui,
    /wantGenerate =\s*noticingOneLineAllowsDesktopGenerate\(\) &&\s*this\._localAiRepliesEnabled\(\) &&/
  );
  assert.match(
    ui,
    /if \(!noticingOneLineAllowsDesktopGenerate\(\) \|\| !this\._localAiRepliesEnabled\(\)\) \{\s*this\.hideGenerateLayer/
  );
  const slice = JSON.parse(
    readFileSync(join(here, '../../locales/slices/thought-drop-local-ai-reopen.json'), 'utf8')
  );
  for (const loc of ['en', 'zh', 'ja']) {
    assert.ok(slice[loc].THOUGHT_DROP_LOCAL_AI_DISCLAIMER, loc);
    assert.ok(slice[loc].THOUGHT_DROP_LOCAL_AI_TOGGLE_LABEL, loc);
  }
});
