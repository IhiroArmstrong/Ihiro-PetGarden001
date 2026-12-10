/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveChromiumLaunchOptions } from './nightly-explore-launch.js';

test('resolveChromiumLaunchOptions omits channel by default', () => {
  const opts = resolveChromiumLaunchOptions({});
  assert.equal(opts.headless, true);
  assert.equal(Object.hasOwn(opts, 'channel'), false);
});

test('resolveChromiumLaunchOptions passes PLAYWRIGHT_CHANNEL when set', () => {
  const opts = resolveChromiumLaunchOptions({ PLAYWRIGHT_CHANNEL: 'chrome' });
  assert.equal(opts.channel, 'chrome');
});