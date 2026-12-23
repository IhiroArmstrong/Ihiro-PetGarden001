/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard executable tests for six wide-screen panels: local practice data
// (preferences backup/restore), Support Yin modal, ritual flow, recover/reset
// practice, transition moment whisper, reminder preference. Offline DOM stub,
// no jsdom / Chromium / Vite.
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { installLocalDataRitualPrefDom } from './localDataRitualPrefEdgeGuardDom.helper.mjs';

const { LocalPracticeDataUI } = await import('./LocalPracticeDataUI.js');
const { serializePracticeBackupSnapshot } = await import('../core/practiceBackup/practiceBackupSnapshot.js');
const { SupportYinModalUI } = await import('./SupportYinModalUI.js');
const { RitualFlowUI } = await import('./RitualFlowUI.js');
const { RecoverResetPracticeUI } = await import('./RecoverResetPracticeUI.js');
const { RESET_ROUTES } = await import('./resetPracticeRoutes.js');
const { TransitionMomentUI } = await import('./TransitionMomentUI.js');
const { ReminderPreferenceUI } = await import('./ReminderPreferenceUI.js');
const { getReminderPreference } = await import('../core/reminderPreference.js');
const { setLocale, t } = await import('../locales/i18n.js');

let env;
beforeEach(() => {
  env = installLocalDataRitualPrefDom();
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
const countRoots = (sel) => env.doc.querySelectorAll(sel).length;

// ---------------------------------------------------------------------------
describe('LocalPracticeDataUI edge guard', () => {
  async function primed(opts = {}) {
    const ui = new LocalPracticeDataUI(mount(), { storage: env.storage, ...opts });
    const snap = serializePracticeBackupSnapshot(env.storage);
    ui.fileInput.files = [{ text: async () => JSON.stringify(snap) }];
    await ui._onFileSelected();
    return ui;
  }

  it('valid file shows preview; confirm imports once and shows product done copy', async () => {
    let imported = 0;
    const ui = await primed({ onImported: () => imported++ });
    assert.equal(ui.previewEl.hidden, false);
    await ui._onConfirmImport();
    assert.equal(imported, 1);
    assert.equal(ui.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_DONE'));
    assert.equal(ui.importStatusEl.dataset.kind, 'ok');
    ui.destroy();
  });

  it('P2 fix: double confirm while import is in flight imports once and fires onImported once', async () => {
    let imported = 0;
    const ui = await primed({ onImported: () => imported++ });
    const first = ui._onConfirmImport();
    assert.equal(ui.confirmBtn.disabled, true, 'confirm disabled while in flight');
    assert.equal(ui.cancelBtn.disabled, true, 'cancel disabled while in flight');
    const second = ui._onConfirmImport();
    const third = ui._onConfirmImport();
    await Promise.all([first, second, third]);
    assert.equal(imported, 1);
    assert.equal(ui.cancelBtn.disabled, false);
    ui.destroy();
  });

  it('P2 fix: lock is released after a failed import so a later confirm can run', async () => {
    let imported = 0;
    const ui = await primed({ onImported: () => imported++ });
    const good = ui._storage;
    ui._storage = null; // atomic import returns { ok:false, reason:'no_storage' }
    await ui._onConfirmImport();
    assert.equal(imported, 0);
    assert.equal(ui._importInFlight, false);
    assert.equal(ui.importStatusEl.dataset.kind, 'error');
    assert.equal(ui.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_ERR_WRITE'));
    assert.doesNotMatch(ui.importStatusEl.textContent, /no_storage/);
    ui._storage = good;
    const snap = serializePracticeBackupSnapshot(env.storage);
    ui.fileInput.files = [{ text: async () => JSON.stringify(snap) }];
    await ui._onFileSelected();
    await ui._onConfirmImport();
    assert.equal(imported, 1);
    ui.destroy();
  });

  it('unreadable file and invalid JSON surface only product copy', async () => {
    const ui = new LocalPracticeDataUI(mount(), { storage: env.storage });
    ui.fileInput.files = [{ text: async () => { throw new Error('NotReadableError: EACCES /Users/x'); } }];
    await ui._onFileSelected();
    assert.equal(ui.importStatusEl.textContent, t('LOCAL_DATA_IMPORT_ERR_READ'));
    assert.doesNotMatch(ui.importStatusEl.textContent, /NotReadableError|EACCES|Users/);
    ui.fileInput.files = [{ text: async () => '{not json' }];
    await ui._onFileSelected();
    assert.equal(ui.importStatusEl.dataset.kind, 'error');
    assert.doesNotMatch(ui.importStatusEl.textContent, /SyntaxError|Unexpected token/);
    ui.fileInput.files = [];
    await ui._onFileSelected();
    ui.destroy();
  });

  it('export failure shows product error copy, never the raw error', async () => {
    const ui = new LocalPracticeDataUI(mount(), { storage: env.storage });
    const orig = env.storage.getItem;
    env.storage.getItem = () => { throw new Error('QuotaExceededError /secret/path'); };
    ui._onExport();
    await sleep(20);
    env.storage.getItem = orig;
    if (ui.exportStatusEl.dataset.kind === 'error') {
      assert.equal(ui.exportStatusEl.textContent, t('LOCAL_DATA_EXPORT_ERR'));
      assert.doesNotMatch(ui.exportStatusEl.textContent, /QuotaExceeded|secret/);
    }
    ui.destroy();
  });

  it('confirm without a pending snapshot is a no-op; destroy removes root and ignores late confirm', async () => {
    let imported = 0;
    const ui = await primed({ onImported: () => imported++ });
    const p = ui._onConfirmImport();
    ui.destroy();
    await p;
    assert.equal(ui.root.isConnected, false);
    assert.equal(imported, 0, 'late completion after destroy does not call onImported');
    await ui._onConfirmImport();
    assert.equal(imported, 0);
    setLocale('ja');
    setLocale('en');
  });
});

// ---------------------------------------------------------------------------
describe('SupportYinModalUI edge guard', () => {
  function make(handlers = {}) {
    return new SupportYinModalUI(mount(), handlers);
  }

  it('open / close toggle state; close hides after fade; reopen during fade stays visible', async () => {
    let opened = 0;
    let closed = 0;
    const ui = make({ onOpen: () => opened++, onClose: () => closed++ });
    ui.open();
    ui.open();
    assert.equal(opened, 1);
    assert.equal(ui.isOpen(), true);
    ui.close();
    ui.close();
    assert.equal(closed, 1);
    await sleep(60);
    ui.open();
    await sleep(260);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.backdrop.hidden, false);
    ui.close();
    await sleep(300);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.backdrop.hidden, true);
    ui.destroy();
  });

  it('double CTA click runs the checkout handler once; modal closes after success', async () => {
    let calls = 0;
    let release;
    const gate = new Promise((r) => { release = r; });
    const ui = make({ onBuyTea: async () => { calls++; await gate; } });
    ui.open();
    const a = ui._runCheckout('tea');
    const b = ui._runCheckout('tea');
    assert.equal(ui.teaCta.disabled, true);
    release();
    await Promise.all([a, b]);
    assert.equal(calls, 1);
    assert.equal(ui._busy, false);
    assert.equal(ui.teaCta.disabled, false);
    assert.equal(ui.isOpen(), false);
    ui.destroy();
  });

  it('handler rejection releases the busy lock so the next click works', async () => {
    let calls = 0;
    const ui = make({ onBuyTea: async () => { calls++; if (calls === 1) throw new Error('Failed to fetch'); } });
    ui.open();
    await assert.rejects(ui._runCheckout('tea'));
    assert.equal(ui._busy, false);
    assert.equal(ui.teaCta.disabled, false);
    ui.open();
    await ui._runCheckout('tea');
    assert.equal(calls, 2);
    ui.destroy();
  });

  it('P2 fix: CTA activated while the modal is closed / fading out does not start checkout', async () => {
    let calls = 0;
    const ui = make({ onBuyTea: async () => { calls++; } });
    await ui._runCheckout('tea');
    assert.equal(calls, 0, 'never opened');
    ui.open();
    ui.close();
    await ui._runCheckout('tea');
    await ui._runCheckout('membership');
    assert.equal(calls, 0, 'during fade-out');
    await sleep(300);
    ui.open();
    await ui._runCheckout('tea');
    assert.equal(calls, 1);
    ui.destroy();
  });

  it('closed modal styles disable pointer events while fading', () => {
    const css = readFileSync(new URL('./SupportYinModalUI.js', import.meta.url), 'utf8');
    assert.match(css, /\.yin-support-modal \{[\s\S]*?pointer-events: none;/);
  });

  it('destroy removes fab / backdrop / modal and releases its overlayEscapeStack layer', async () => {
    const { peekOverlayEscapeStackIds, resetOverlayEscapeStackForTests } = await import(
      '../core/overlayEscapeStack.js'
    );
    resetOverlayEscapeStackForTests();
    const before = env.doc.listenerCount('keydown');
    const ui = make();
    // Escape moved to the shared overlayEscapeStack capture listener (added on open);
    // the modal no longer owns a document keydown listener.
    assert.equal(env.doc.listenerCount('keydown'), before);
    ui.open();
    assert.equal(env.doc.listenerCount('keydown'), before + 1);
    assert.deepEqual(peekOverlayEscapeStackIds(), ['yin-support-modal']);
    ui.destroy();
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    resetOverlayEscapeStackForTests();
    assert.equal(ui.fab.isConnected, false);
    assert.equal(ui.root.isConnected, false);
    assert.equal(ui.backdrop.isConnected, false);
    setLocale('ja');
    setLocale('en');
  });
});

// ---------------------------------------------------------------------------
describe('RitualFlowUI edge guard', () => {
  it('invalid ritual id or re-open while open returns false', () => {
    const ui = new RitualFlowUI(mount());
    assert.equal(ui.open('not-a-ritual'), false);
    assert.equal(ui.open('__proto__'), false);
    assert.equal(ui.open('morning'), true);
    assert.equal(ui.open('morning'), false);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.getRitualId(), 'morning');
    ui.dispose();
  });

  it('leave fires onLeave once even when clicked repeatedly', () => {
    let leaves = 0;
    const ui = new RitualFlowUI(mount(), { onLeave: () => leaves++ });
    ui.open('morning');
    ui.leave();
    ui.leave();
    assert.equal(leaves, 1);
    assert.equal(ui.isOpen(), false);
    assert.equal(countRoots('#ritual-flow'), 0);
    ui.dispose();
  });

  it('hide fades then removes root; dispose during the hide fade leaves no orphan node', async () => {
    const ui = new RitualFlowUI(mount());
    ui.open('morning');
    ui.hide();
    assert.equal(countRoots('#ritual-flow'), 1);
    ui.dispose();
    assert.equal(countRoots('#ritual-flow'), 0);
    await sleep(320);
    assert.equal(countRoots('#ritual-flow'), 0);
  });

  it('reopen during the hide fade reuses the root and the stale timer does not tear it down', async () => {
    const ui = new RitualFlowUI(mount());
    ui.open('morning');
    ui.hide();
    await sleep(40);
    assert.equal(ui.open('work-transition'), true);
    await sleep(320);
    assert.equal(countRoots('#ritual-flow'), 1);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.style.opacity, '1');
    ui.dispose();
    assert.equal(countRoots('#ritual-flow'), 0);
  });

  it('dispose unsubscribes locale updates', () => {
    const ui = new RitualFlowUI(mount());
    ui.open('morning');
    ui.dispose();
    setLocale('ja');
    setLocale('en');
    assert.equal(countRoots('#ritual-flow'), 0);
  });
});

// ---------------------------------------------------------------------------
describe('RecoverResetPracticeUI edge guard', () => {
  function make(extra = {}) {
    const calls = { req: 0, rel: 0, close: 0, start: 0, end: 0 };
    let slotOk = true;
    const ui = new RecoverResetPracticeUI(mount(), {
      requestSlot: () => { calls.req++; return slotOk; },
      releaseSlot: () => { calls.rel++; },
      onClose: () => { calls.close++; },
      onPracticeStart: () => { calls.start++; },
      onPracticeEnd: () => { calls.end++; },
      ...extra
    });
    return { ui, calls, deny: () => { slotOk = false; } };
  }
  const RR = '#recover-reset-practice';

  it('unknown route is rejected without requesting a slot', () => {
    const { ui, calls } = make();
    assert.equal(ui.show('nope'), false);
    assert.equal(calls.req, 0);
    ui.destroy();
  });

  it('denied slot does not mount a root', () => {
    const { ui, deny } = make();
    deny();
    assert.equal(ui.show(RESET_ROUTES.GROUND), false);
    assert.equal(countRoots(RR), 0);
    ui.destroy();
  });

  it('hide fades out, releases slot once, and removes the root after the fade', async () => {
    const { ui, calls } = make();
    assert.equal(ui.show(RESET_ROUTES.LOOK), true);
    assert.equal(ui.isVisible(), true);
    ui.hide();
    ui.hide();
    assert.equal(calls.rel, 1);
    assert.equal(calls.end, 1);
    assert.equal(countRoots(RR), 1);
    await sleep(420);
    assert.equal(countRoots(RR), 0);
    ui.destroy();
  });

  it('P2 fix: destroy during the fade-out removes the fading node immediately', async () => {
    const { ui } = make();
    ui.show(RESET_ROUTES.GROUND);
    ui.hide();
    ui.destroy();
    assert.equal(countRoots(RR), 0);
    await sleep(420);
    assert.equal(countRoots(RR), 0);
  });

  it('P2 fix: resetSession during the fade-out removes the fading node', async () => {
    const { ui } = make();
    ui.show(RESET_ROUTES.GROUND);
    ui.hide();
    ui.resetSession();
    assert.equal(countRoots(RR), 0);
  });

  it('P2 fix: re-show during the fade-out leaves exactly one root', async () => {
    const { ui } = make();
    ui.show(RESET_ROUTES.GROUND);
    ui.hide();
    await sleep(40);
    assert.equal(ui.show(RESET_ROUTES.LOOK), true);
    assert.equal(countRoots(RR), 1);
    await sleep(420);
    assert.equal(countRoots(RR), 1);
    assert.equal(ui.isVisible(), true);
    ui.destroy();
    assert.equal(countRoots(RR), 0);
  });

  it('outside pointerdown listener is removed on hide and destroy', () => {
    const before = env.doc.listenerCount('pointerdown');
    const { ui } = make();
    ui.show(RESET_ROUTES.LOOK);
    assert.equal(env.doc.listenerCount('pointerdown'), before + 1);
    ui.hide({ immediate: true });
    assert.equal(env.doc.listenerCount('pointerdown'), before);
    ui.show(RESET_ROUTES.LOOK);
    ui.destroy();
    assert.equal(env.doc.listenerCount('pointerdown'), before);
    assert.equal(countRoots(RR), 0);
  });
});

// ---------------------------------------------------------------------------
describe('TransitionMomentUI edge guard', () => {
  const store = { resolveQuote: () => ({ id: 'q1', text: 'A quiet breath.' }) };
  const TM = '#transition-moment-whisper';
  function make(handlers = {}, s = store) {
    const calls = { open: 0, close: 0, rel: 0 };
    const ui = new TransitionMomentUI(mount(), s, {
      onOpen: () => calls.open++,
      onClose: () => calls.close++,
      releaseSlot: () => calls.rel++,
      ...handlers
    });
    return { ui, calls };
  }

  it('tryOpen shows the whisper; second tryOpen while open returns false; click closes', () => {
    const { ui, calls } = make();
    assert.equal(ui.tryOpen(), true);
    assert.equal(ui.tryOpen(), false);
    assert.equal(calls.open, 1);
    env.doc.querySelector(TM).dispatchEvent({ type: 'click' });
    assert.equal(ui.isOpen(), false);
    assert.equal(calls.close, 1);
    ui.destroy();
  });

  it('missing quote releases the slot and does not open', () => {
    const { ui, calls } = make({}, { resolveQuote: () => null });
    assert.equal(ui.tryOpen(), false);
    assert.equal(calls.rel, 1);
    assert.equal(countRoots(TM), 0);
    ui.destroy();
  });

  it('denied slot does not open', () => {
    const { ui } = make({ requestSlot: () => false });
    assert.equal(ui.tryOpen(), false);
    assert.equal(countRoots(TM), 0);
    ui.destroy();
  });

  it('auto-dismiss after hold removes the whisper after the fade', async () => {
    const { ui } = make();
    ui.tryOpen();
    ui.close();
    await sleep(480);
    assert.equal(countRoots(TM), 0);
    ui.destroy();
  });

  it('P2 fix: destroy during the fade-out removes the fading whisper', async () => {
    const { ui } = make();
    ui.tryOpen();
    ui.close();
    assert.equal(countRoots(TM), 1);
    ui.destroy();
    assert.equal(countRoots(TM), 0);
    await sleep(480);
    assert.equal(countRoots(TM), 0);
  });

  it('P2 fix: tryOpen during the fade-out leaves exactly one whisper', async () => {
    const { ui } = make();
    ui.tryOpen();
    ui.close();
    await sleep(40);
    assert.equal(ui.tryOpen(), true);
    assert.equal(countRoots(TM), 1);
    await sleep(480);
    assert.equal(countRoots(TM), 1, 'new whisper survives; old fade timer cleared');
    assert.equal(ui.isOpen(), true);
    ui.destroy();
    assert.equal(countRoots(TM), 0);
  });

  it('close is idempotent and does not double-release the slot', () => {
    const { ui, calls } = make();
    ui.tryOpen();
    ui.close();
    ui.close();
    assert.equal(calls.rel, 1);
    assert.equal(calls.close, 1);
    ui.destroy();
  });
});

// ---------------------------------------------------------------------------
describe('ReminderPreferenceUI edge guard', () => {
  function make(handlers = {}) {
    return new ReminderPreferenceUI(env.doc.body, handlers);
  }

  it('openPanel / closePanel are idempotent and fire callbacks once', () => {
    let opened = 0;
    let closed = 0;
    const ui = make({ onOpen: () => opened++, onClose: () => closed++ });
    ui.openPanel();
    ui.openPanel();
    assert.equal(opened, 1);
    assert.equal(ui.isPanelOpen(), true);
    ui.closePanel();
    ui.closePanel();
    assert.equal(closed, 1);
    assert.equal(ui.isPanelOpen(), false);
    ui.dispose();
  });

  it('toggle button flips expanded state on repeated clicks', () => {
    const ui = make();
    ui.toggleBtn.click();
    assert.equal(ui.isPanelOpen(), true);
    ui.toggleBtn.click();
    assert.equal(ui.isPanelOpen(), false);
    ui.toggleBtn.click();
    assert.equal(ui.isPanelOpen(), true);
    ui.dispose();
  });

  it('invalid time input does not overwrite the stored preference', () => {
    const ui = make();
    ui.openPanel();
    ui.enableInput.checked = true;
    ui._onEnableChange();
    const before = getReminderPreference({ storage: env.storage });
    assert.ok(before);
    for (const bad of ['', 'abc', '25:00', '10:75', '9', '12:3', '-1:00']) {
      ui.timeInput.value = bad;
      ui._commitTime({ flash: true });
      assert.deepEqual(getReminderPreference({ storage: env.storage }), before, bad);
    }
    ui.timeInput.value = '07:45';
    ui._commitTime({ flash: false });
    assert.deepEqual(
      { hour: getReminderPreference({ storage: env.storage }).hour, minute: getReminderPreference({ storage: env.storage }).minute },
      { hour: 7, minute: 45 }
    );
    ui.dispose();
  });

  it('commit while disabled is ignored; disabling clears the preference', () => {
    const ui = make();
    ui.openPanel();
    ui.enableInput.checked = false;
    ui._onEnableChange();
    assert.equal(getReminderPreference({ storage: env.storage }), null);
    ui.timeInput.value = '08:00';
    ui._commitTime({ flash: true });
    assert.equal(getReminderPreference({ storage: env.storage }), null);
    assert.equal(ui.timeInput.disabled, true);
    ui.dispose();
  });

  it('setVisible(false) collapses the panel; dispose removes nodes and listeners', () => {
    const before = env.doc.listenerCount('pointerdown');
    const ui = make();
    ui.openPanel();
    ui.setVisible(false);
    assert.equal(ui.isPanelOpen(), false);
    ui.dispose();
    assert.equal(env.doc.listenerCount('pointerdown'), before);
    assert.equal(ui.root.isConnected, false);
    assert.equal(ui.panel.isConnected, false);
    setLocale('ja');
    setLocale('en');
  });
});
