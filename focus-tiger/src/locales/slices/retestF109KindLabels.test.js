/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IN_APP_NOTIFICATION_EVENT_IDS } from '../../core/inAppNotificationCatalog.js';
import { inAppNotificationKindLabelKey } from '../../core/inAppNotificationCatalog.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(join(here, 'in-app-notifications.json'), 'utf8')
);

test('F-109 kind labels exist in en/zh/ja locale slices', () => {
  for (const lang of ['en', 'zh', 'ja']) {
    for (const id of IN_APP_NOTIFICATION_EVENT_IDS) {
      const key = inAppNotificationKindLabelKey(id);
      assert.equal(typeof slice[lang][key], 'string', `${lang}.${key}`);
      assert.ok(slice[lang][key].length > 0, `${lang}.${key} empty`);
      // Must not look like raw constants (GROWTH STAGE)
      assert.doesNotMatch(slice[lang][key], /^[A-Z0-9]+(?: [A-Z0-9]+)*$/);
    }
  }
});
