/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

test('M-30 Daily noticing mounts VoiceInputChrome beside the textarea', () => {
  const src = readFileSync(join(here, 'DailyNoticingUI.js'), 'utf8');
  assert.match(src, /import \{ VoiceInputChrome \} from '\.\/VoiceInputChrome\.js'/);
  assert.match(src, /new VoiceInputChrome\(/);
  assert.match(src, /daily-noticing-voice-input/);
  assert.match(src, /daily-noticing-card__input/);
  // Clean teardown on re-render and close.
  assert.ok((src.match(/_voiceInputChrome\?\.destroy\(\)/g) || []).length >= 2);
});
