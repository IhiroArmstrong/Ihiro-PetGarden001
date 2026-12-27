/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Testie T20b: the notification centre × close button announced the panel title
// ("Messages") instead of a close label.

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { installNotifMembershipDataDom } from './notifMembershipDataEdgeGuardDom.helper.mjs';

const { InAppNotificationCenterUI, notificationCloseAriaLabel } = await import(
  './InAppNotificationCenterUI.js'
);
const { InAppNotificationStore } = await import('../core/inAppNotificationStore.js');
const { InAppNotificationService } = await import('../core/inAppNotificationService.js');
const { setLocale, t } = await import('../locales/i18n.js');

let env;
beforeEach(() => {
  env = installNotifMembershipDataDom();
  setLocale('en');
});

function makeUi() {
  const mount = env.doc.createElement('div');
  env.doc.body.appendChild(mount);
  const store = new InAppNotificationStore({ storage: env.storage });
  const service = new InAppNotificationService(store);
  return new InAppNotificationCenterUI(mount, { service });
}

describe('InAppNotificationCenterUI close button aria-label (T20b)', () => {
  // zh is a draft locale (not ready), so the runtime stays on en for it.
  for (const [locale, expected] of [
    ['en', 'Close'],
    ['zh', 'Close'],
    ['ja', '閉じる']
  ]) {
    it(`${locale}: × close button is named "${expected}", not the panel title`, () => {
      setLocale(locale);
      const ui = makeUi();
      ui.open();
      const btn = ui.root.querySelector('[data-testid="in-app-notification-close"]');
      assert.ok(btn, 'close button exists');
      const label = btn.getAttribute('aria-label');
      assert.equal(label, expected);
      assert.notEqual(label, t('IN_APP_NOTIF_PANEL_TITLE'));
      assert.equal(ui.titleEl.textContent, t('IN_APP_NOTIF_PANEL_TITLE'));
      ui.destroy?.();
    });
  }

  it('zh dictionary carries the localized close label for when zh is enabled', async () => {
    const { tInLocale } = await import('../locales/i18n.js');
    assert.equal(tInLocale('zh', 'TIP_CLOSE'), '关闭');
    assert.equal(tInLocale('ja', 'TIP_CLOSE'), '閉じる');
  });

  it('prefers a generic CLOSE key when one exists, else falls back to Close', () => {
    assert.equal(
      notificationCloseAriaLabel(
        (k) => (k === 'CLOSE' ? 'Dismiss' : 'x'),
        (k) => k === 'CLOSE'
      ),
      'Dismiss'
    );
    assert.equal(notificationCloseAriaLabel((k) => k, () => false), 'Close');
    assert.equal(
      notificationCloseAriaLabel((k) => (k === 'TIP_CLOSE' ? '' : k), (k) => k === 'TIP_CLOSE'),
      'Close'
    );
  });
});
