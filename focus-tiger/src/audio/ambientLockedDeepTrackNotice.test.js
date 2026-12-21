/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'ambientLockedDeepTrackNotice.js'), 'utf8');

test('audition helper shows Support Yin notice on duration end and failed start', () => {
  assert.match(src, /showFreeUserPaidFeatureNotice/);
  assert.match(src, /reason === 'duration'/);
  assert.match(src, /startDeepAudition/);
  assert.match(src, /result\?\.started/);
  assert.match(src, /result\?\.reason === 'entitled'/);
  assert.doesNotMatch(src, /mindfulToast/);
  assert.doesNotMatch(src, /AMBIENT_TRACK_LOCKED_TOAST/);
  assert.doesNotMatch(src, /supportYinModalUI\.open/);
});
