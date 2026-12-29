/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { afterEach } from 'node:test';
import { installDom } from './edgeGuardDomHarness.helper.mjs';

if (typeof globalThis.HTMLElement === 'undefined') globalThis.HTMLElement = class {};
if (typeof globalThis.customElements === 'undefined') globalThis.customElements = { get: () => undefined, define() {} };

const { OnboardingHintsUI } = await import('./OnboardingHintsUI.js');
const { setLocale } = await import('../locales/i18n.js');
const { mountPreferencesMacMenuBar, PREFERENCES_MAC_MENUBAR_TESTID } = await import('./preferencesMacMenuBarMount.js');
const { createMacMenuBarSettingsCardUI, macMenuBarSettingsCardCss } = await import('./MacMenuBarSettingsCardUI.js');
const { PRIMARY_BTN_BG, SECONDARY_BTN_BG } = await import('./buttonStyles.js');
const { scanNativeTitleViolations } = await import('../../scripts/audit-entry-signal-lint.js');

const flush = () => new Promise((resolve) => setImmediate(resolve));
const CHANGED = {
  showTrayCountdown: false,
  syncMute: false,
  presetId: 'option-shift',
  accelerator: 'Option+Shift+S'
};
const cards = (root) => root.querySelectorAll('[data-testid="mac-menubar-settings-card"]');
const groups = (root) => root.querySelectorAll('[data-testid="' + PREFERENCES_MAC_MENUBAR_TESTID + '"]');
const control = (root, name) => root.querySelector('[data-testid="mac-menubar-settings-card-' + name + '"]');
const status = (root) => control(root, 'status').getAttribute('data-status');

let hints = null;
function setup(bridge) {
  const dom = installDom();
  setLocale('en');
  if (bridge) dom.win.desktopShell = bridge;
  const root = dom.doc.createElement('div');
  dom.doc.body.appendChild(root);
  hints = new OnboardingHintsUI(root);
  return dom;
}

afterEach(() => {
  hints?.dispose();
  hints = null;
  setLocale('en');
});

test('mounts one menu bar settings card in actual Preferences, sends changes and cleans up on close', async () => {
  let saved = {
    showTrayCountdown: true,
    syncMute: true,
    presetId: 'default',
    accelerator: 'Command+Control+Shift+S'
  };
  const writes = [];
  const dom = setup({
    getMenuBarPreferences: async () => ({ ok: true, preferences: { ...saved } }),
    updateMenuBarPreferences: async (prefs) => {
      writes.push({ ...prefs });
      saved = { ...prefs };
      return { ok: true, saved: true, preferences: { ...prefs } };
    }
  });
  hints.openPrivacySheetForSettings();
  await flush();
  const sheet = hints.privacySheet;
  assert.equal(cards(sheet).length, 1);
  const group = groups(sheet)[0];
  const siblings = group.parentNode.children;
  assert.equal(siblings[siblings.indexOf(group) - 1], hints._settingsQuietFocusCards.element);
  assert.equal(siblings[siblings.indexOf(group) + 1], hints._privacyYpeOptInEl);

  for (const [locale, title] of [['ja', 'メニューバーの設定'], ['zh', null], ['en', 'Menu bar settings']]) {
    if (locale === 'zh') {
      // The overall app locale registry may not enable Chinese; the card itself does.
      hints._settingsMacMenuBar.setLocale('zh');
    } else {
      setLocale(locale);
      hints._refreshPrivacySheetCopy();
    }
    const card = cards(sheet)[0];
    assert.equal(card.getAttribute('lang'), locale);
    if (title) assert.equal(card.querySelector('h3').textContent, title);
    else assert.match(card.querySelector('h3').textContent, /[\u4e00-\u9fff]/);
    assert.equal(cards(sheet).length, 1);
  }

  const handle = hints._settingsMacMenuBar;
  handle.getCard().update({ showTrayCountdown: false, syncMute: false, presetId: 'option-shift' });
  control(sheet, 'apply').click();
  await flush();
  assert.deepEqual(writes, [CHANGED]);
  assert.equal(status(sheet), 'applied');

  const oldApply = control(sheet, 'apply');
  hints._closePrivacySheetToPurpose();
  assert.equal(cards(dom.doc).length, 0);
  assert.equal(groups(dom.doc).length, 0);
  oldApply.click();
  await flush();
  assert.equal(writes.length, 1, 'closed card listeners are removed');

  hints._openPrivacySheetFromPurpose();
  await flush();
  assert.equal(cards(hints.privacySheet).length, 1);
  assert.deepEqual(hints._settingsMacMenuBar.getCard().getPreferences(), {
    showTrayCountdown: false, syncMute: false, presetId: 'option-shift'
  });
  hints.openPrivacySheetForSettings();
  await flush();
  assert.equal(cards(dom.doc).length, 1);

  hints._hidePrivacySheet();
  assert.equal(cards(dom.doc).length, 0);
  hints.openPrivacySheetForSettings();
  assert.equal(cards(dom.doc).length, 1);
  const current = hints._settingsMacMenuBar;
  hints.dispose();
  hints = null;
  assert.equal(current.destroyed, true);
  assert.equal(cards(dom.doc).length, 0);
  assert.equal(groups(dom.doc).length, 0);
});

test('loads saved desktop preferences and preserves edits made while loading', async () => {
  const dom = installDom();
  const container = dom.doc.createElement('div');
  let resolveRead;
  const writes = [];
  const bridge = {
    getMenuBarPreferences: () => new Promise((resolve) => { resolveRead = resolve; }),
    updateMenuBarPreferences: async (payload) => { writes.push(payload); return { ok: true, saved: true }; }
  };
  const handle = mountPreferencesMacMenuBar({ container, locale: 'en', desktopShell: bridge });
  resolveRead({ ok: true, preferences: CHANGED });
  await flush();
  assert.deepEqual(handle.getCard().getPreferences(), {
    showTrayCountdown: false, syncMute: false, presetId: 'option-shift'
  });

  handle.close();
  handle.open();
  const toggle = control(container, 'countdown');
  toggle.click();
  handle.element.dispatchEvent({ type: 'click', target: toggle });
  resolveRead({ ok: true, preferences: CHANGED });
  await flush();
  assert.equal(handle.getCard().getPreferences().showTrayCountdown, true);

  handle.setLocale('ja');
  assert.equal(cards(container)[0].getAttribute('lang'), 'ja');
  handle.setLocale('zh');
  assert.equal(cards(container)[0].getAttribute('lang'), 'zh');
  handle.setLocale('en');
  assert.equal(cards(container)[0].getAttribute('lang'), 'en');

  handle.close();
  resolveRead({ ok: true, preferences: CHANGED });
  await flush();
  assert.equal(cards(container).length, 0, 'late reads do not recreate a closed card');
  handle.destroy();
  handle.destroy();
  handle.open();
  assert.equal(container.children.length, 0);
  assert.equal(writes.length, 0);
});

test('web Preferences without desktopShell shows the existing gentle unavailable message', async () => {
  setup(null);
  hints.openPrivacySheetForSettings();
  await flush();
  const sheet = hints.privacySheet;
  assert.equal(cards(sheet).length, 1);
  assert.equal(status(sheet), 'unavailable');
  control(sheet, 'apply').click();
  await flush();
  assert.equal(status(sheet), 'unavailable');
  hints._hidePrivacySheet();
  assert.equal(cards(sheet).length, 0);
  hints.openPrivacySheetForSettings();
  assert.equal(cards(hints.privacySheet).length, 1);
});

test('supports an update-only bridge and sanitizes rejected or failed writes', async () => {
  let mode = 'ok';
  const writes = [];
  setup({
    updateMenuBarPreferences(payload) {
      assert.equal(this, window.desktopShell);
      writes.push(payload);
      if (mode === 'throw') throw new Error('secret /Users/private-person');
      if (mode === 'fail') return Promise.resolve({ ok: false, errorCode: 'secret', message: 'secret' });
      return Promise.resolve({ ok: true, saved: false });
    }
  });
  hints.openPrivacySheetForSettings();
  const sheet = hints.privacySheet;
  assert.equal((await hints._settingsMacMenuBar.getCard().apply()).status, 'not_saved');
  mode = 'throw';
  assert.equal((await hints._settingsMacMenuBar.getCard().apply()).status, 'failed');
  mode = 'fail';
  assert.equal((await hints._settingsMacMenuBar.getCard().apply()).status, 'failed');
  assert.equal(writes.length, 3);
  assert.doesNotMatch(cards(sheet)[0].textContent, /secret|private-person/);
});

test('deduplicates mounts and recovers from card creation failures', () => {
  assert.equal(mountPreferencesMacMenuBar({}), null);
  const dom = installDom();
  const container = dom.doc.createElement('div');
  let fail = true;
  const options = {
    container,
    locale: 'en',
    windowObj: {},
    createCard(args) {
      if (fail) {
        const partial = dom.doc.createElement('section');
        args.container.appendChild(partial);
        throw new Error('boom');
      }
      return createMacMenuBarSettingsCardUI(args);
    }
  };
  const handle = mountPreferencesMacMenuBar(options);
  assert.ok(handle);
  assert.equal(container.children.length, 0);
  fail = false;
  handle.refresh();
  assert.equal(cards(container).length, 1);
  assert.equal(mountPreferencesMacMenuBar(options), handle);
  assert.equal(cards(container).length, 1);
  handle.destroy();
  assert.equal(container.children.length, 0);
});

test('keeps title baseline, shared button styles and Japanese wrapping rules', () => {
  const source = readFileSync(new URL('./OnboardingHintsUI.js', import.meta.url), 'utf8');
  const baseline = JSON.parse(readFileSync(new URL('../../docs/audit/entry-signal-native-title-baseline.json', import.meta.url), 'utf8'));
  assert.deepEqual(
    scanNativeTitleViolations('src/ui/OnboardingHintsUI.js', source),
    baseline.titleViolations.filter((line) => line.startsWith('src/ui/OnboardingHintsUI.js:'))
  );
  setup({ updateMenuBarPreferences: async () => ({ ok: true }) });
  hints.openPrivacySheetForSettings();
  const card = cards(hints.privacySheet)[0];
  assert.equal(control(card, 'apply').style.background, PRIMARY_BTN_BG);
  assert.equal(control(card, 'reset').style.background, SECONDARY_BTN_BG);
  assert.doesNotMatch(macMenuBarSettingsCardCss(), /overflow-wrap:\s*anywhere/);
  const mountSource = readFileSync(new URL('./preferencesMacMenuBarMount.js', import.meta.url), 'utf8');
  assert.doesNotMatch(mountSource, /localStorage|sessionStorage|innerHTML|Badge/);
});
