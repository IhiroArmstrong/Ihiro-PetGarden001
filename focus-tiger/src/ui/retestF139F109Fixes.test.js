/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inAppNotificationKindLabelKey } from '../core/inAppNotificationCatalog.js';
import { IN_APP_NOTIFICATION_EVENT_IDS } from '../core/inAppNotificationCatalog.js';

const here = dirname(fileURLToPath(import.meta.url));

test('F-109 quiet-kinds label keys cover default-on event ids', () => {
  for (const id of IN_APP_NOTIFICATION_EVENT_IDS) {
    if (id === 'DAILY-DIGEST') continue;
    assert.match(inAppNotificationKindLabelKey(id), /^IN_APP_NOTIF_KIND_/);
    assert.equal(inAppNotificationKindLabelKey(id).includes('-'), false);
  }
  assert.equal(
    inAppNotificationKindLabelKey('GROWTH-STAGE'),
    'IN_APP_NOTIF_KIND_GROWTH_STAGE'
  );
});

test('F-109 CenterUI uses i18n kind labels (not raw event constants)', () => {
  const src = readFileSync(join(here, 'InAppNotificationCenterUI.js'), 'utf8');
  assert.match(src, /inAppNotificationKindLabelKey/);
  assert.doesNotMatch(src, /eventId\.replace\(\/-\/g, ' '\)/);
});

test('F-109 EntryChrome preserves unread dot across label paint', () => {
  const src = readFileSync(
    join(here, 'InAppNotificationEntryChrome.js'),
    'utf8'
  );
  assert.match(src, /ft-in-app-notifications-label/);
  assert.match(src, /setUnreadDot\(this\._dot\)/);
  assert.doesNotMatch(
    src,
    /this\.wideBtn\.textContent = label;[\s\S]*this\.narrowRow\.textContent = label/
  );
});

test('F-109 boot closes Sit options before opening Messages', () => {
  const src = readFileSync(join(here, 'inAppNotificationBoot.js'), 'utf8');
  assert.match(src, /onBeforeOpen/);
  assert.match(src, /closeSheet/);
  assert.match(src, /setHomeLayoutV2TopBarHandlers/);
});

test('F-109 top bar opens inbox via panel ref (narrow-safe)', () => {
  const src = readFileSync(join(here, 'homeLayoutV2TopBar.js'), 'utf8');
  assert.match(src, /getInAppNotificationCenterPanelRef/);
  assert.match(src, /ft-narrow-options-drawer/);
  assert.match(src, /#ft-home-v2-topbar-notifications\.is-unread::after/);
});

test('F-109 narrow drawer does not duplicate PRACTICE & MOMENTS heading', () => {
  const src = readFileSync(join(here, 'NarrowIdleShell.js'), 'utf8');
  assert.match(
    src,
    /Do not repeat the section title — ft-narrow-sheet__group already shows it/
  );
  assert.doesNotMatch(
    src,
    /groupHead\.textContent = t\(currentGroupKey\);[\s\S]*groupCard\.append\(groupHead, groupCardItems\)/
  );
});
