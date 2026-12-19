/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveHelpCenterPlatformAliasArticles,
  HELP_CENTER_DEVICES_ARTICLE_ID,
  HELP_CENTER_APPLE_HEALTH_ARTICLE_ID
} from './helpCenterPlatformAliases.js';

test('device aliases resolve Safari article', () => {
  const ids = resolveHelpCenterPlatformAliasArticles('download app for iphone');
  assert.ok(ids.includes(HELP_CENTER_DEVICES_ARTICLE_ID));
});

test('health aliases resolve Apple Health article', () => {
  const ids = resolveHelpCenterPlatformAliasArticles('记入健康 shortcuts');
  assert.ok(ids.includes(HELP_CENTER_APPLE_HEALTH_ARTICLE_ID));
});

test('keyboard shortcuts does not resolve Apple Health via bare shortcuts token', () => {
  const ids = resolveHelpCenterPlatformAliasArticles('keyboard shortcuts');
  assert.ok(!ids.includes(HELP_CENTER_APPLE_HEALTH_ARTICLE_ID));
});

test('Apple Shortcuts phrases still resolve Apple Health article', () => {
  for (const q of ['apple shortcuts', 'shortcuts app', '记入健康', '快捷指令']) {
    const ids = resolveHelpCenterPlatformAliasArticles(q);
    assert.ok(ids.includes(HELP_CENTER_APPLE_HEALTH_ARTICLE_ID), q);
  }
});
