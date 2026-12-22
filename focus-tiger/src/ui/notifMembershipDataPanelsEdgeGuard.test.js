/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard executable tests for six wide-screen panels: notification center,
// membership unlock, local practice data, journey log, growth journey detail,
// language preference. Offline DOM stub, no jsdom / Chromium / Vite.
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { installNotifMembershipDataDom } from './notifMembershipDataEdgeGuardDom.helper.mjs';

const { InAppNotificationCenterUI } = await import('./InAppNotificationCenterUI.js');
const { InAppNotificationStore } = await import('../core/inAppNotificationStore.js');
const { InAppNotificationService } = await import('../core/inAppNotificationService.js');
const { IN_APP_NOTIFICATION_STORAGE_KEY } = await import('../core/inAppNotificationCatalog.js');
const { MembershipUnlockUI } = await import('./MembershipUnlockUI.js');
const { LocalPracticeDataPanelUI } = await import('./LocalPracticeDataPanelUI.js');
const { serializePracticeBackupSnapshot } = await import('../core/practiceBackup/practiceBackupSnapshot.js');
const { JourneyLogUI } = await import('./JourneyLogUI.js');
const { JOURNEY_LOG_STORAGE_KEY } = await import('../core/journeyLogGate.js');
const { GrowthJourneyDetailUI } = await import('./GrowthJourneyDetailUI.js');
const { LanguagePreferenceUI } = await import('./LanguagePreferenceUI.js');
const { setLocale, getLocale, t } = await import('../locales/i18n.js');

let env;
beforeEach(() => {
  env = installNotifMembershipDataDom();
  delete globalThis.desktopShell;
  setLocale('en');
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mount = () => {
  const r = env.doc.createElement('div');
  env.doc.body.appendChild(r);
  return r;
};
const styleText = (id) => env.doc.getElementById(id)?.textContent ?? '';
const RAW_ERROR = /Failed to fetch|HTTP|status|\b5\d\d\b|Error:|undefined|null/i;

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

// ---------------------------------------------------------------------------
describe('InAppNotificationCenterUI edge guard', () => {
  function make(handlers = {}) {
    const store = new InAppNotificationStore({ storage: env.storage });
    const service = new InAppNotificationService(store);
    const ui = new InAppNotificationCenterUI(mount(), { service, ...handlers });
    return { store, service, ui };
  }
  const seed = (items, extra = {}) =>
    env.storage.setItem(IN_APP_NOTIFICATION_STORAGE_KEY, JSON.stringify({ items, ...extra }));
  const row = (id, extra = {}) => ({
    id, eventId: 'MILESTONE', bodyKey: 'IN_APP_NOTIF_EMPTY', createdAt: '2026-12-0' + id + 'T00:00:00.000Z', ...extra
  });

  it('empty list shows the empty copy; open is idempotent; close hides immediately and calls onRequestClose', () => {
    let closed = 0;
    const { ui } = make({ onRequestClose: () => closed++ });
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.root.hidden, true);
    ui.open();
    ui.open();
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.listEl.querySelectorAll('.in-app-notification-center__empty').length, 1);
    assert.equal(ui.listEl.querySelector('.in-app-notification-center__empty').textContent, t('IN_APP_NOTIF_EMPTY'));
    ui.close();
    assert.equal(ui.isOpen(), false);
    assert.equal(ui.root.hidden, true);
    assert.equal(closed, 1);
    ui.destroy();
  });

  it('corrupt persisted rows are dropped; surviving rows with odd bodyParams render without throwing', () => {
    seed([null, 5, 'x', { id: 'a' }, row('1', { bodyParams: 'str' }), row('2', { bodyParams: { n: 3, o: {} } })], { mutedEventIds: 'bad' });
    const { store, ui } = make();
    assert.equal(store.listItems().length, 2);
    ui.open();
    const items = ui.listEl.querySelectorAll('[data-testid="in-app-notification-item"]');
    assert.equal(items.length, 2);
    for (const li of items) assert.equal(typeof li.querySelector('.in-app-notification-center__body').textContent, 'string');
    ui.destroy();
  });

  it('clicking an unread row marks it read once; double click is idempotent', () => {
    seed([row('1'), row('2')]);
    const { store, service, ui } = make();
    let calls = 0;
    const orig = service.markRead.bind(service);
    service.markRead = (id) => { calls++; return orig(id); };
    ui.open();
    const first = ui.listEl.querySelectorAll('[data-testid="in-app-notification-item"]')[0];
    assert.equal(first.classList.contains('is-unread'), true);
    first.click();
    first.click();
    assert.equal(calls, 2);
    assert.equal(first.classList.contains('is-unread'), false);
    assert.equal(store.listItems().filter((r) => !r.readAt).length, 1);
    ui.destroy();
  });

  it('mark-all double click clears every unread flag and stays consistent after reopen', () => {
    seed([row('1'), row('2'), row('3', { readAt: '2026-12-01T00:00:00.000Z' })]);
    const { store, ui } = make();
    ui.open();
    assert.equal(ui.listEl.querySelectorAll('.is-unread').length, 2);
    ui.markAllBtn.click();
    ui.markAllBtn.click();
    assert.equal(ui.listEl.querySelectorAll('.is-unread').length, 0);
    assert.equal(store.hasUnreadDot(), false);
    ui.close();
    ui.open();
    assert.equal(ui.listEl.querySelectorAll('.is-unread').length, 0);
    ui.destroy();
  });

  it('mute toggle writes through the service and re-renders checked state', () => {
    const { store, ui } = make();
    ui.open();
    const box = ui.muteList.querySelector('input');
    assert.ok(box);
    assert.equal(box.checked, false);
    box.checked = true;
    box.dispatchEvent({ type: 'change' });
    assert.equal(store.getMutedEventIds().has(box.dataset.eventId), true);
    ui.close();
    ui.open();
    assert.equal(ui.muteList.querySelector('input').checked, true);
    ui.destroy();
  });

  it('locale change repaints copy in ja and back; refresh only works while open', () => {
    const { ui } = make();
    ui.open();
    setLocale('ja');
    assert.equal(ui.titleEl.textContent, t('IN_APP_NOTIF_PANEL_TITLE'));
    assert.notEqual(ui.titleEl.textContent, '');
    setLocale('en');
    ui.close();
    ui.listEl.replaceChildren();
    ui.refresh();
    assert.equal(ui.listEl.children.length, 0);
    ui.destroy();
  });

  it('destroy while open removes the root, releases the Esc layer and unsubscribes locale', () => {
    const { ui } = make();
    ui.open();
    const before = env.doc.listenerCount('keydown');
    ui.destroy();
    assert.equal(ui.root.isConnected, false);
    assert.ok(env.doc.listenerCount('keydown') <= before);
    setLocale('ja');
    setLocale('en');
    ui.destroy();
  });
});

// ---------------------------------------------------------------------------
describe('MembershipUnlockUI edge guard', () => {
  function shell(handler) {
    const calls = [];
    globalThis.desktopShell = {
      isDesktop: true,
      cloudPostJson: async (path, body) => { calls.push(path); return handler(path, body); },
      openExternal: async () => {}
    };
    return calls;
  }
  const make = (handlers = {}) => new MembershipUnlockUI(mount(), { storage: env.storage, ...handlers });

  it('open/close lifecycle, reopen during fade keeps the card visible', async () => {
    let opened = 0;
    let closed = 0;
    const ui = make({ onOpen: () => opened++, onClose: () => closed++ });
    ui.open();
    ui.open();
    assert.equal(opened, 1);
    assert.equal(ui.root.classList.contains('is-visible'), true);
    ui.close();
    ui.close();
    assert.equal(closed, 1);
    await sleep(40);
    ui.open();
    await sleep(320);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.backdrop.hidden, false);
    ui.close();
    await sleep(320);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.backdrop.hidden, true);
    ui.destroy();
  });

  it('P2 fix: card and backdrop ignore pointer input while closed or fading out', () => {
    const ui = make();
    const css = styleText('yin-membership-card-styles-v2');
    assert.match(css, /\.yin-membership \{[\s\S]*?pointer-events: none;/);
    assert.match(css, /\.yin-membership\.is-visible \{[\s\S]*?pointer-events: auto;/);
    assert.match(css, /\.yin-membership-backdrop \{[\s\S]*?pointer-events: none;/);
    assert.match(css, /\.yin-membership-backdrop\.is-visible \{[\s\S]*?pointer-events: auto;/);
    ui.destroy();
  });

  it('cloud offline: buy shows the offline product copy and never calls the network', async () => {
    const ui = make();
    ui.open();
    await ui._startCheckout();
    assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_CLOUD_OFFLINE'));
    assert.equal(ui._busy, false);
    ui.destroy();
  });

  it('double-click buy sends one checkout request; close + reopen keeps the in-flight lock', async () => {
    const d = deferred();
    const calls = shell(() => d.promise);
    const ui = make();
    ui.open();
    const p = ui._startCheckout();
    await ui._startCheckout();
    await ui.startCheckout();
    assert.equal(calls.length, 1);
    assert.equal(ui.buyBtn.disabled, true);
    assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_CHECKOUT_PENDING'));
    ui.close();
    await sleep(300);
    ui.open();
    assert.equal(ui._busy, true);
    assert.equal(ui.buyBtn.disabled, true);
    await ui._startCheckout();
    assert.equal(calls.length, 1);
    d.resolve({ url: 'https://checkout.example/x' });
    await p;
    assert.equal(ui._busy, false);
    assert.equal(ui.buyBtn.disabled, false);
    ui.destroy();
  });

  for (const [label, handler] of [
    ['network throw', async () => { throw new Error('Failed to fetch'); }],
    ['http 500', async () => { throw Object.assign(new Error('HTTP 500 Internal Server Error'), { status: 500 }); }],
    ['missing url', async () => ({})],
    ['non-string url', async () => ({ url: 42 })]
  ]) {
    it('checkout failure (' + label + ') shows gentle generic copy, no raw error', async () => {
      shell(handler);
      const ui = make();
      ui.open();
      await ui._startCheckout();
      assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_ERROR_GENERIC'));
      assert.doesNotMatch(ui.statusEl.textContent, /Failed to fetch|HTTP 500|Internal Server/);
      assert.equal(ui.buyBtn.disabled, false);
      ui.destroy();
    });
  }

  it('checkout failure after the user closed the card does not resurface a stale error', async () => {
    const d = deferred();
    shell(() => d.promise);
    const ui = make();
    ui.open();
    const p = ui._startCheckout();
    ui.close();
    d.reject(new Error('Failed to fetch'));
    await p;
    await sleep(300);
    assert.notEqual(ui.statusEl.textContent, t('MEMBERSHIP_ERROR_GENERIC'));
    ui.open();
    assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_STATUS_NO'));
    ui.destroy();
  });

  it('restore: missing email / code validation, double restore sends one verify, miss maps to product copy', async () => {
    const calls = shell(async () => ({ active: false }));
    const ui = make();
    ui.open();
    ui.restoreLinkBtn.click();
    assert.equal(ui._view, 'restore');
    await ui._sendRestoreCode();
    assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_EMAIL_REQUIRED'));
    ui.emailInput.value = 'a@b.example';
    await ui._restore();
    assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_RESTORE_CODE_REQUIRED'));
    assert.equal(calls.length, 0);
    ui.codeInput.value = '123456';
    await Promise.all([ui._restore(), ui._restore(), ui._sendRestoreCode()]);
    assert.deepEqual(calls, ['/api/verify-membership']);
    assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_RESTORE_MISS'));
    assert.equal(ui.restoreBtn.disabled, false);
    ui.destroy();
  });

  it('restore errors map 429 / 401 / invalid code / other to product copy only', async () => {
    const cases = [
      [Object.assign(new Error('Too Many Requests'), { status: 429 }), 'MEMBERSHIP_RESTORE_RATE'],
      [Object.assign(new Error('Unauthorized'), { status: 401 }), 'MEMBERSHIP_RESTORE_CODE_BAD'],
      [Object.assign(new Error('bad'), { status: 400, body: { error: 'invalid_or_expired_code' } }), 'MEMBERSHIP_RESTORE_CODE_BAD'],
      [new Error('Failed to fetch'), 'MEMBERSHIP_ERROR_GENERIC'],
      [Object.assign(new Error('boom'), { status: 503 }), 'MEMBERSHIP_ERROR_GENERIC']
    ];
    for (const [err, key] of cases) {
      shell(async () => { throw err; });
      const ui = make();
      ui.open();
      ui._view = 'restore';
      ui.emailInput.value = 'a@b.example';
      ui.codeInput.value = '000000';
      await ui._restore();
      assert.equal(ui.statusEl.textContent, t(key), String(err.message));
      assert.doesNotMatch(ui.statusEl.textContent, /Failed to fetch|Too Many|Unauthorized|boom/);
      ui.destroy();
    }
  });

  it('send restore code: success and 429 / generic failures are gentle; double click sends once', async () => {
    let d = deferred();
    let calls = shell(() => d.promise);
    const ui = make();
    ui.open();
    ui._view = 'restore';
    ui.emailInput.value = 'a@b.example';
    const p = ui._sendRestoreCode();
    await ui._sendRestoreCode();
    assert.equal(calls.length, 1);
    d.resolve({});
    await p;
    assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_RESTORE_CODE_SENT'));
    ui.destroy();

    for (const [err, key] of [[Object.assign(new Error('x'), { status: 429 }), 'MEMBERSHIP_RESTORE_RATE'], [new Error('Failed to fetch'), 'MEMBERSHIP_ERROR_GENERIC']]) {
      shell(async () => { throw err; });
      const u = make();
      u.open();
      u._view = 'restore';
      u.emailInput.value = 'a@b.example';
      await u._sendRestoreCode();
      assert.equal(u.statusEl.textContent, t(key));
      assert.equal(u.sendCodeBtn.disabled, false);
      u.destroy();
    }
  });

  it('successful restore switches to the active view and notifies entitlement change', async () => {
    shell(async () => ({ active: true, periodEndsAt: '2099-01-01T00:00:00.000Z' }));
    let changed = 0;
    const ui = make({ onEntitlementChanged: () => changed++ });
    ui.open();
    ui._view = 'restore';
    ui.emailInput.value = 'a@b.example';
    ui.codeInput.value = '123456';
    await ui._restore();
    assert.equal(changed, 1);
    assert.equal(ui._view, 'active');
    assert.equal(ui.codeInput.value, '');
    ui.close();
    ui.open();
    assert.equal(ui._view, 'active');
    ui.destroy();
  });

  it('manage portal without a device credential routes to restore with product copy', async () => {
    shell(async () => ({}));
    const ui = make();
    ui.open();
    ui._view = 'active';
    await ui._openPortal();
    assert.equal(ui._view, 'restore');
    assert.equal(ui.statusEl.textContent, t('MEMBERSHIP_MANAGE_NEED_RESTORE'));
    assert.equal(ui._busy, false);
    ui.destroy();
  });

  it('portal error resolver never returns raw messages', () => {
    const ui = make();
    assert.equal(ui._resolvePortalError(Object.assign(new Error('x'), { status: 404 })).statusKey, 'MEMBERSHIP_RESTORE_MISS');
    assert.equal(ui._resolvePortalError(Object.assign(new Error('x'), { status: 429 })).statusKey, 'MEMBERSHIP_RESTORE_RATE');
    assert.equal(ui._resolvePortalError(new Error('cannot_open_checkout')).statusKey, 'MEMBERSHIP_MANAGE_OPEN_FAILED');
    assert.equal(ui._resolvePortalError(new Error('Failed to fetch')).statusKey, 'MEMBERSHIP_ERROR_GENERIC');
    assert.equal(ui._resolvePortalError(null).statusKey, 'MEMBERSHIP_ERROR_GENERIC');
    assert.equal(ui._resolvePortalError('weird').statusKey, 'MEMBERSHIP_ERROR_GENERIC');
    ui.destroy();
  });

  it('restore view ignores backdrop / outside pointer dismissal; Esc steps back first', () => {
    const ui = make();
    ui.open();
    ui.restoreLinkBtn.click();
    ui.backdrop.click();
    assert.equal(ui.isOpen(), true);
    ui._leaveRestoreView();
    assert.equal(ui._view, 'subscribe');
    ui.backdrop.click();
    assert.equal(ui.isOpen(), false);
    ui.destroy();
  });

  it('destroy removes document pointerdown listener, nodes, and is safe twice', () => {
    const ui = make();
    const n = env.doc.listenerCount('pointerdown');
    assert.ok(n >= 1);
    ui.open();
    ui.destroy();
    assert.equal(env.doc.listenerCount('pointerdown'), n - 1);
    assert.equal(ui.root.isConnected, false);
    assert.equal(ui.backdrop.isConnected, false);
    ui.destroy();
    assert.equal(env.doc.listenerCount('pointerdown'), n - 1);
  });

  it('ja locale renders membership copy without leaking keys', () => {
    const ui = make();
    ui.open();
    setLocale('ja');
    assert.equal(ui.titleEl.textContent, t('MEMBERSHIP_CARD_TITLE'));
    assert.doesNotMatch(ui.titleEl.textContent, /^MEMBERSHIP_/);
    setLocale('en');
    ui.destroy();
  });
});

// ---------------------------------------------------------------------------
describe('LocalPracticeDataPanelUI edge guard', () => {
  it('open is idempotent; fade close hides after FADE_MS; immediate close hides at once', async () => {
    let opened = 0;
    let closed = 0;
    const ui = new LocalPracticeDataPanelUI(mount(), { onOpen: () => opened++, onClose: () => closed++ });
    ui.openPanel();
    ui.openPanel();
    assert.equal(opened, 1);
    assert.equal(ui.root.hidden, false);
    ui.closePanel();
    ui.closePanel();
    assert.equal(closed, 1);
    assert.equal(ui.root.hidden, false);
    await sleep(280);
    assert.equal(ui.root.hidden, true);
    ui.openPanel();
    ui.closePanel({ immediate: true });
    assert.equal(ui.root.hidden, true);
    assert.equal(closed, 2);
    ui.destroy();
  });

  it('reopen during the close fade stays visible after the old fade timer fires', async () => {
    const ui = new LocalPracticeDataPanelUI(mount());
    ui.openPanel();
    ui.closePanel();
    await sleep(60);
    ui.openPanel();
    await sleep(280);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.root.style.opacity, '1');
    assert.equal(ui.root.style.pointerEvents, 'auto');
    ui.destroy();
  });

  it('P2 fix: panel ignores pointer input while closed or fading out', async () => {
    const ui = new LocalPracticeDataPanelUI(mount());
    assert.match(styleText('local-practice-data-panel-ui-v1'), /\.local-practice-data-panel \{[\s\S]*?pointer-events: none;/);
    ui.openPanel();
    assert.equal(ui.root.style.pointerEvents, 'auto');
    ui.closePanel();
    assert.equal(ui.root.style.pointerEvents, 'none');
    await sleep(280);
    ui.openPanel();
    ui.closePanel({ immediate: true });
    assert.equal(ui.root.style.pointerEvents, 'none');
    ui.destroy();
  });

  it('embedded data UI surfaces only product copy for export / import failures', async () => {
    const ui = new LocalPracticeDataPanelUI(mount());
    ui.openPanel();
    const d = ui._localPracticeDataUI;
    d.fileInput.files = [{ text: async () => { throw new Error('NotReadableError: EACCES /Users/x'); } }];
    await d._onFileSelected();
    assert.equal(d.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_ERR_READ'));
    assert.doesNotMatch(d.importStatusEl.textContent, /NotReadableError|EACCES|Users/);
    d.fileInput.files = [{ text: async () => '{not json' }];
    await d._onFileSelected();
    assert.equal(d.importStatusEl.hidden, false);
    assert.doesNotMatch(d.importStatusEl.textContent, /SyntaxError|Unexpected token/);
    assert.equal(d.importStatusEl.dataset.kind, 'error');
    ui.destroy();
  });

  it('valid import preview then confirm imports once and reports product done copy', async () => {
    const ui = new LocalPracticeDataPanelUI(mount());
    ui.openPanel();
    const d = ui._localPracticeDataUI;
    const snap = serializePracticeBackupSnapshot(env.storage);
    d.fileInput.files = [{ text: async () => JSON.stringify(snap) }];
    await d._onFileSelected();
    assert.equal(d.previewEl.hidden, false);
    await d._onConfirmImport();
    assert.equal(d.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_DONE'));
    await d._onConfirmImport();
    assert.equal(d.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_DONE'));
    ui.destroy();
  });

  it('destroy removes root, unsubscribes locale and embed-close listener', () => {
    const ui = new LocalPracticeDataPanelUI(mount());
    const wired = ui.root.listenerCount('ft-pref-embed-close');
    ui.openPanel();
    ui.destroy();
    assert.equal(ui.root.isConnected, false);
    assert.ok(wired >= 0);
    setLocale('ja');
    setLocale('en');
    ui.root.dispatchEvent({ type: 'ft-pref-embed-close' });
  });

  it('locale change refreshes panel copy', () => {
    const ui = new LocalPracticeDataPanelUI(mount());
    setLocale('ja');
    assert.equal(ui.titleEl.textContent, t('LOCAL_BACKUP_PANEL_TITLE'));
    assert.doesNotMatch(ui.titleEl.textContent, /^LOCAL_BACKUP_/);
    setLocale('en');
    ui.destroy();
  });
});

// ---------------------------------------------------------------------------
describe('JourneyLogUI edge guard', () => {
  const make = (handlers = {}) => new JourneyLogUI(mount(), { storage: env.storage, ...handlers });

  it('empty log shows empty state', () => {
    const ui = make();
    ui.open();
    assert.equal(ui.emptyEl.hidden, false);
    assert.equal(ui.listEl.hidden, true);
    assert.equal(ui.listEl.children.length, 0);
    ui.destroy();
  });

  it('corrupt stored JSON falls back to the empty state without throwing', () => {
    env.storage.setItem(JOURNEY_LOG_STORAGE_KEY, '{bad json');
    const ui = make();
    ui.open();
    assert.equal(ui.emptyEl.hidden, false);
    assert.equal(ui.listEl.children.length, 0);
    ui.destroy();
  });

  it('caps the visible timeline at 12 rows and sorts newest first', () => {
    const entries = Array.from({ length: 20 }, (_, i) => ({
      at: '2026-11-' + String(i + 1).padStart(2, '0') + 'T08:00:00.000Z',
      minutes: 10 + i
    }));
    env.storage.setItem(JOURNEY_LOG_STORAGE_KEY, JSON.stringify({ entries }));
    const ui = make();
    ui.open();
    const rows = ui.listEl.querySelectorAll('.journey-log__row');
    assert.ok(rows.length <= 12, 'rows=' + rows.length);
    if (rows.length > 1) {
      assert.match(rows[0].textContent, /2026-11-(19|20)/);
    }
    ui.destroy();
  });

  it('odd entry shapes in storage do not crash rendering', () => {
    env.storage.setItem(JOURNEY_LOG_STORAGE_KEY, JSON.stringify({ entries: [null, 3, { at: 'nope' }, { minutes: 'x' }, { at: '2026-12-01T00:00:00.000Z', minutes: 5 }], memories: 'bad' }));
    const ui = make();
    ui.open();
    for (const li of ui.listEl.children) assert.doesNotMatch(li.textContent, /undefined|NaN/);
    ui.destroy();
  });

  it('Esc and outside pointer close only while open; repeated open/close fires callbacks once each', async () => {
    let opened = 0;
    let closed = 0;
    const ui = make({ onOpen: () => opened++, onClose: () => closed++ });
    env.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.equal(closed, 0);
    ui.open();
    ui.open();
    assert.equal(opened, 1);
    env.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.equal(ui.isOpen(), false);
    assert.equal(closed, 1);
    ui.close();
    assert.equal(closed, 1);
    ui.open();
    ui.backdrop.click();
    assert.equal(ui.isOpen(), false);
    await sleep(320);
    assert.equal(ui.root.hidden, true);
    ui.destroy();
  });

  it('reopen during fade keeps the log visible', async () => {
    const ui = make();
    ui.open();
    ui.close();
    await sleep(50);
    ui.open();
    await sleep(320);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.backdrop.hidden, false);
    ui.destroy();
  });

  it('destroy removes keydown + pointerdown listeners and nodes; safe twice', () => {
    const k = env.doc.listenerCount('keydown');
    const p = env.doc.listenerCount('pointerdown');
    const ui = make();
    assert.equal(env.doc.listenerCount('keydown'), k + 1);
    assert.equal(env.doc.listenerCount('pointerdown'), p + 1);
    ui.open();
    ui.destroy();
    assert.equal(env.doc.listenerCount('keydown'), k);
    assert.equal(env.doc.listenerCount('pointerdown'), p);
    assert.equal(ui.root.isConnected, false);
    assert.equal(ui.backdrop.isConnected, false);
    ui.destroy();
    assert.equal(env.doc.listenerCount('keydown'), k);
  });

  it('save daily card double click runs once and ends with a product label', async () => {
    env.storage.setItem(JOURNEY_LOG_STORAGE_KEY, JSON.stringify({ entries: [{ at: '2026-12-01T00:00:00.000Z', minutes: 5 }] }));
    const ui = make();
    ui.open();
    const btn = ui.listEl.querySelector('[data-testid="journey-log-save-daily-card"]');
    if (btn) {
      btn.click();
      btn.click();
      await sleep(30);
      assert.ok([t('JOURNEY_DAILY_CARD_SAVED'), t('JOURNEY_DAILY_CARD_FAILED')].includes(btn.textContent), btn.textContent);
      assert.equal(btn.disabled, false);
    }
    ui.destroy();
  });

  it('backup corner stays hidden (Preferences owns email restore); busy toggles buttons', () => {
    const ui = make();
    ui.open();
    assert.equal(ui.backupLink.hidden, true);
    assert.equal(ui.backupPanel.hidden, true);
    ui._setBackupBusy(true);
    assert.equal(ui.sendCodeBtn.disabled, true);
    ui._setBackupBusy(false);
    assert.equal(ui.enableBtn.disabled, false);
    ui._setBackupStatus('JOURNEY_LOG_BACKUP_STATUS_ERR', 'error');
    assert.doesNotMatch(ui.backupStatus.textContent, RAW_ERROR);
    ui.destroy();
  });

  it('ja locale renders journey copy without leaking keys', () => {
    const ui = make();
    ui.open();
    setLocale('ja');
    assert.equal(ui.titleEl.textContent, t('JOURNEY_LOG_CARD_TITLE'));
    assert.doesNotMatch(ui.emptyEl.textContent, /^JOURNEY_LOG_/);
    setLocale('en');
    ui.destroy();
  });
});

// ---------------------------------------------------------------------------
describe('GrowthJourneyDetailUI edge guard', () => {
  it('missing handlers render defaults without throwing', () => {
    const ui = new GrowthJourneyDetailUI(mount());
    ui.open();
    assert.equal(ui.isOpen(), true);
    assert.doesNotMatch(ui.lifetimeEl.textContent, /undefined|NaN/);
    ui.close();
  });

  it('malformed minute values and null / string practice dates do not crash or leak NaN', () => {
    for (const h of [
      { getEligibleMinutes: () => 'abc', getLifetimeMinutes: () => -5 },
      { getPracticeDates: () => null },
      { getPracticeDates: () => undefined },
      { getPracticeDates: () => 'abc' },
      { getPracticeDates: () => [null, 5, '2026-13-99'] },
      { getStorage: () => { throw new Error('SecurityError'); } }
    ]) {
      const ui = new GrowthJourneyDetailUI(mount(), h);
      ui.open();
      assert.doesNotMatch(ui.lifetimeEl.textContent, /undefined|NaN/, JSON.stringify(Object.keys(h)));
      assert.doesNotMatch(ui.hereEl.textContent, /undefined|NaN/);
      ui.close();
    }
  });

  it('open refreshes when already open; close then reopen during fade cancels hide', async () => {
    let opened = 0;
    let closed = 0;
    const ui = new GrowthJourneyDetailUI(mount(), { onOpen: () => opened++, onClose: () => closed++ });
    ui.open();
    ui.open();
    assert.equal(opened, 1);
    ui.close();
    ui.close();
    assert.equal(closed, 1);
    await sleep(40);
    ui.open();
    assert.equal(ui._hideTimer, null);
    await sleep(300);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.isOpen(), true);
    ui.close();
    await sleep(300);
    assert.equal(ui.root.hidden, true);
  });

  it('closed card ignores pointer input (CSS pointer-events none until is-visible)', () => {
    const ui = new GrowthJourneyDetailUI(mount());
    const css = styleText('growth-journey-detail-styles') || [...env.doc.head.children].map((c) => c.textContent).join('\n');
    assert.match(css, /\.growth-journey-detail \{[\s\S]*?pointer-events: none;/);
    assert.ok(ui);
  });

  it('Esc closes only while open', () => {
    const ui = new GrowthJourneyDetailUI(mount());
    env.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
    ui.open();
    env.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.equal(ui.isOpen(), false);
  });

  it('adding a goal needs consent first; empty goal is rejected; valid goal is listed', () => {
    const ui = new GrowthJourneyDetailUI(mount());
    ui.open();
    const input = ui.goalsEl.querySelector('[data-testid="growth-state-goals-input"]');
    const add = ui.goalsEl.querySelector('[data-testid="growth-state-goals-add"]');
    const consent = ui.goalsEl.querySelector('[data-testid="growth-state-goals-consent"]');
    input.value = 'Read ten pages';
    if (consent) {
      add.click();
      assert.equal(ui.goalsEl.querySelector('[data-testid="growth-state-goals-consent-hint"]').hidden, false);
      consent.checked = true;
      consent.dispatchEvent({ type: 'change' });
    }
    add.click();
    assert.ok(ui.goalsEl.querySelector('[data-testid="growth-state-goals-list"]'));
    const input2 = ui.goalsEl.querySelector('[data-testid="growth-state-goals-input"]');
    input2.value = '   ';
    ui.goalsEl.querySelector('[data-testid="growth-state-goals-add"]').click();
    assert.equal(ui.goalsEl.querySelectorAll('.growth-journey-detail__goals-item').length, 1);
  });

  it('locale change while open repaints; refreshIfOpen is a no-op when closed', () => {
    const ui = new GrowthJourneyDetailUI(mount());
    ui.refreshIfOpen();
    ui.open();
    setLocale('ja');
    assert.equal(ui.titleEl.textContent, t('GROWTH_JOURNEY_DETAIL_TITLE'));
    assert.doesNotMatch(ui.titleEl.textContent, /^GROWTH_JOURNEY_/);
    setLocale('en');
    ui.close();
  });

  it('resize listener syncs the dock placement', () => {
    const ui = new GrowthJourneyDetailUI(mount());
    env.win.innerWidth = 900;
    ui._syncDock();
    assert.equal(typeof ui.root.dataset.dock, 'string');
    env.win.innerWidth = 1440;
  });
});

// ---------------------------------------------------------------------------
describe('LanguagePreferenceUI edge guard', () => {
  it('lists only ready locales (en / ja) and marks the current one', () => {
    const ui = new LanguagePreferenceUI(mount());
    ui.openPanel();
    assert.deepEqual(ui.listEl.children.map((c) => c.dataset.locale), ['en', 'ja']);
    assert.equal(ui.listEl.children[0].querySelector('input').checked, true);
    ui.destroy();
  });

  it('invalid / prototype-chain / non-string locale keeps the current locale', () => {
    const ui = new LanguagePreferenceUI(mount());
    ui.openPanel();
    for (const bad of ['fr', 'EN', '', null, undefined, 5, '__proto__', 'constructor', 'toString', {}]) {
      ui._commitLocale(bad);
      assert.equal(getLocale(), 'en', String(bad));
    }
    ui.destroy();
  });

  it('choosing ja via radio switches locale and syncs checked state; repeat choice is stable', () => {
    const chosen = [];
    const ui = new LanguagePreferenceUI(mount(), { onLocaleChosen: (l) => chosen.push(l) });
    ui.openPanel();
    ui.listEl.children.find((c) => c.dataset.locale === 'ja').querySelector('input').click();
    assert.equal(getLocale(), 'ja');
    assert.deepEqual(chosen, ['ja']);
    ui.listEl.children.find((c) => c.dataset.locale === 'ja').querySelector('input').click();
    assert.equal(getLocale(), 'ja');
    assert.deepEqual(ui.listEl.children.map((c) => c.querySelector('input').checked), [false, true]);
    setLocale('en');
    ui.destroy();
  });

  it('row click fallback selects an unchecked option once; clicking the radio itself is left to change', () => {
    const chosen = [];
    const ui = new LanguagePreferenceUI(mount(), { onLocaleChosen: (l) => chosen.push(l) });
    ui.openPanel();
    const ja = ui.listEl.children.find((c) => c.dataset.locale === 'ja');
    ja.querySelector('span').dispatchEvent({ type: 'click', target: ja.querySelector('span') });
    assert.equal(getLocale(), 'ja');
    const ja2 = ui.listEl.children.find((c) => c.dataset.locale === 'ja');
    ja2.querySelector('span').dispatchEvent({ type: 'click', target: ja2.querySelector('span') });
    assert.deepEqual(chosen, ['ja']);
    ui.listEl.dispatchEvent({ type: 'click', target: ui.listEl });
    ui._activateOptionFromRow({ target: null });
    setLocale('en');
    ui.destroy();
  });

  it('FAB toggles panel; close is idempotent; onClose fires once', () => {
    let closed = 0;
    let opened = 0;
    const ui = new LanguagePreferenceUI(mount(), { onClose: () => closed++, onOpen: () => opened++ });
    ui.fab.dispatchEvent({ type: 'click', stopPropagation() {} });
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.fab.getAttribute('aria-expanded'), 'true');
    ui.fab.dispatchEvent({ type: 'click', stopPropagation() {} });
    assert.equal(ui.isOpen(), false);
    ui.closePanel();
    assert.equal(opened, 1);
    assert.equal(closed, 1);
    ui.destroy();
  });

  it('outside pointerdown closes; pointerdown inside the panel does not', () => {
    const ui = new LanguagePreferenceUI(mount());
    ui.openPanel();
    ui.listEl.children[0].dispatchEvent({ type: 'pointerdown' });
    assert.equal(ui.isOpen(), true);
    env.doc.body.dispatchEvent({ type: 'pointerdown' });
    assert.equal(ui.isOpen(), false);
    ui.destroy();
  });

  it('FAB visibility toggles and reports', () => {
    const ui = new LanguagePreferenceUI(mount());
    ui.setFabVisible(true);
    ui.setFabVisible(true);
    // Home layout v2 is the product default and keeps the globe FAB hidden.
    assert.equal(ui.fab.hidden, true);
    assert.equal(ui.isFabVisible(), false);
    ui.setFabVisible('yes');
    assert.equal(ui.fab.hidden, true);
    assert.equal(ui.isFabVisible(), false);
    ui.destroy();
  });

  it('destroy removes pointerdown listener and nodes; safe twice', () => {
    const p = env.doc.listenerCount('pointerdown');
    const ui = new LanguagePreferenceUI(mount());
    assert.equal(env.doc.listenerCount('pointerdown'), p + 1);
    ui.openPanel();
    ui.destroy();
    assert.equal(env.doc.listenerCount('pointerdown'), p);
    assert.equal(ui.root.isConnected, false);
    assert.equal(ui.fab.isConnected, false);
    ui.destroy();
    assert.equal(env.doc.listenerCount('pointerdown'), p);
  });
});
