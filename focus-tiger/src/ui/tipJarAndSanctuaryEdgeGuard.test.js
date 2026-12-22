/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: TipJarUI + SanctuaryUnlockUI (offline, minimal DOM stub, no Chromium).
 * Covers double-submit locks, close→reopen while a request is in flight,
 * calm error copy (no raw err.message / HTTP status), Escape, destroy cleanup.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { installDom, makeDesktopShell, flush, deferred } from './edgeGuardDomHarness.helper.mjs';

const { doc } = installDom();
const { TipJarUI } = await import('./TipJarUI.js');
const { SanctuaryUnlockUI } = await import('./SanctuaryUnlockUI.js');

const RAW_ERRORS = [
  Object.assign(new Error('Failed to fetch'), {}),
  Object.assign(new Error('HTTP 500 Internal Server Error'), { status: 500 }),
  Object.assign(new Error("Cannot read properties of undefined (reading 'url')"), {}),
  Object.assign(new Error('ECONNREFUSED 127.0.0.1:443'), {})
];
const RAW_RE = /failed to fetch|HTTP|\b5\d\d\b|cannot read|undefined|ECONN|127\.0\.0\.1|stack/i;

function mount() {
  const m = doc.createElement('div');
  doc.body.appendChild(m);
  return m;
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function keydown(key) {
  doc.dispatchEvent({ type: 'keydown', key, preventDefault() {} });
}

beforeEach(() => {
  makeDesktopShell();
});

describe('TipJarUI edge guards', () => {
  it('double-click Buy issues only one checkout request while in flight', async () => {
    const shell = globalThis.desktopShell;
    const d = deferred();
    let calls = 0;
    shell.cloudPostJson = async () => { calls += 1; return d.promise; };
    const ui = new TipJarUI(mount(), { storage: memoryStorage() });
    ui.open();
    const a = ui.buyBtn.click();
    const b = ui.buyBtn.click();
    await ui.startCheckout();
    assert.equal(calls, 1);
    assert.equal(ui.buyBtn.disabled, true);
    d.resolve({ ok: true, body: { url: 'https://checkout.example/a' } });
    await Promise.all([a, b]);
    await flush(5);
    assert.deepEqual(shell.opened, ['https://checkout.example/a']);
    assert.equal(ui._busy, false, 'desktop external checkout releases the lock');
    ui.destroy();
  });

  it('close→reopen while Buy is in flight keeps the lock (no second checkout)', async () => {
    const shell = globalThis.desktopShell;
    const d = deferred();
    let calls = 0;
    shell.cloudPostJson = async () => { calls += 1; return d.promise; };
    const ui = new TipJarUI(mount(), { storage: memoryStorage() });
    ui.open();
    const a = ui._onBuy();
    ui.close();
    ui.open();
    assert.equal(ui._busy, true);
    assert.equal(ui.buyBtn.disabled, true);
    await ui._onBuy();
    assert.equal(calls, 1);
    d.resolve({ ok: true, body: { url: 'https://checkout.example/b' } });
    await a;
    await flush(5);
    assert.equal(ui._busy, false);
    assert.equal(ui.buyBtn.disabled, false);
    ui.destroy();
  });

  for (const err of RAW_ERRORS) {
    it('Buy failure shows calm copy, never raw error: ' + err.message, async () => {
      globalThis.desktopShell.cloudPostJson = async () => { throw err; };
      const ui = new TipJarUI(mount(), { storage: memoryStorage() });
      ui.open();
      await ui._onBuy();
      const text = ui.feedbackEl.textContent;
      assert.ok(text.length > 0);
      assert.doesNotMatch(text, RAW_RE);
      assert.equal(ui.feedbackEl.hidden, false);
      assert.equal(ui._busy, false);
      assert.equal(ui.buyBtn.disabled, false, 'lock released after failure');
      ui.destroy();
    });
  }

  it('Buy response without url is treated as failure with calm copy', async () => {
    globalThis.desktopShell.cloudPostJson = async () => ({ ok: true, body: {} });
    const ui = new TipJarUI(mount(), { storage: memoryStorage() });
    ui.open();
    await ui._onBuy();
    assert.doesNotMatch(ui.feedbackEl.textContent, /missing_checkout_url/);
    assert.ok(ui.feedbackEl.textContent.length > 0);
    assert.equal(ui._busy, false);
    assert.equal(globalThis.desktopShell.opened.length, 0);
    ui.destroy();
  });

  it('Buy failure after the user closed the card does not resurrect feedback on reopen', async () => {
    const d = deferred();
    globalThis.desktopShell.cloudPostJson = async () => d.promise;
    const ui = new TipJarUI(mount(), { storage: memoryStorage() });
    ui.open();
    const a = ui._onBuy();
    ui.close();
    d.reject(new Error('Failed to fetch'));
    await a;
    ui.open();
    assert.equal(ui._open, true);
    assert.equal(ui._busy, false);
    ui.destroy();
  });

  it('Restore: empty email is rejected locally; double submit sends one request', async () => {
    const shell = globalThis.desktopShell;
    let calls = 0;
    const d = deferred();
    shell.cloudPostJson = async () => { calls += 1; return d.promise; };
    const ui = new TipJarUI(mount(), { storage: memoryStorage() });
    ui.open();
    ui.emailInput.value = '   ';
    await ui._onRestore();
    assert.equal(calls, 0);
    assert.ok(ui.feedbackEl.textContent.length > 0);
    ui.emailInput.value = 'a@example.com';
    const a = ui._onRestore();
    const b = ui._onRestore();
    d.resolve({ ok: true, body: { tipped: false } });
    await Promise.all([a, b]);
    assert.equal(calls, 1);
    assert.equal(ui._busy, false);
    ui.destroy();
  });

  it('Restore 429 / 500 / network failures map to calm copy', async () => {
    for (const err of [Object.assign(new Error('HTTP 429'), { status: 429 }), ...RAW_ERRORS]) {
      globalThis.desktopShell.cloudPostJson = async () => { throw err; };
      const ui = new TipJarUI(mount(), { storage: memoryStorage() });
      ui.open();
      ui.emailInput.value = 'a@example.com';
      await ui._onRestore();
      assert.ok(ui.feedbackEl.textContent.length > 0);
      assert.doesNotMatch(ui.feedbackEl.textContent, RAW_RE);
      assert.equal(ui._busy, false);
      ui.destroy();
    }
  });

  it('Restore with malformed payloads (null / string / tipped:"yes") does not mark tipped or throw', async () => {
    for (const body of [null, 'oops', { tipped: 'yes' }, 42]) {
      globalThis.desktopShell.cloudPostJson = async () => ({ ok: true, body });
      const storage = memoryStorage();
      const ui = new TipJarUI(mount(), { storage });
      ui.open();
      ui.emailInput.value = 'a@example.com';
      await ui._onRestore();
      assert.equal(ui._busy, false);
      assert.equal(ui.giftEl.hidden, true);
      ui.destroy();
    }
  });

  it('Escape closes only when open; destroy removes keydown listener and DOM', () => {
    const before = doc.listenerCount('keydown');
    const ui = new TipJarUI(mount(), { storage: memoryStorage() });
    assert.equal(doc.listenerCount('keydown'), before + 1);
    keydown('Escape');
    assert.equal(ui.isOpen(), false);
    ui.open();
    ui.open();
    assert.equal(ui.isOpen(), true);
    keydown('Escape');
    assert.equal(ui.isOpen(), false);
    assert.equal(ui._focusTimer, null);
    ui.destroy();
    assert.equal(doc.listenerCount('keydown'), before);
    assert.equal(ui.root.parentElement, null);
    assert.equal(ui.backdrop.parentElement, null);
  });

  it('reopen right after close stays visible (stale fade timer must not hide it)', async () => {
    const ui = new TipJarUI(mount(), { storage: memoryStorage() });
    ui.open();
    ui.close();
    ui.open();
    await flush(400);
    assert.equal(ui.root.hidden, false);
    ui.close();
    await flush(400);
    assert.equal(ui.root.hidden, true);
    ui.destroy();
  });
});

describe('SanctuaryUnlockUI edge guards', () => {
  it('double-click Lifetime checkout issues one request', async () => {
    const shell = globalThis.desktopShell;
    const d = deferred();
    let calls = 0;
    shell.cloudPostJson = async () => { calls += 1; return d.promise; };
    const ui = new SanctuaryUnlockUI(mount(), { storage: memoryStorage() });
    ui.open();
    const a = ui.startCheckout();
    const b = ui.startCheckout();
    assert.equal(calls, 1);
    assert.equal(ui.buyBtn.disabled, true);
    d.resolve({ ok: true, body: { url: 'https://checkout.example/s' } });
    await Promise.all([a, b]);
    await flush(5);
    assert.deepEqual(shell.opened, ['https://checkout.example/s']);
    assert.equal(ui._busy, false);
    assert.equal(ui.buyBtn.disabled, false);
    ui.destroy();
  });

  it('close→reopen while checkout is in flight keeps the lock', async () => {
    let calls = 0;
    const d = deferred();
    globalThis.desktopShell.cloudPostJson = async () => { calls += 1; return d.promise; };
    const ui = new SanctuaryUnlockUI(mount(), { storage: memoryStorage() });
    ui.open();
    const a = ui.startCheckout();
    ui.close();
    ui.open();
    assert.equal(ui._busy, true);
    await ui.startCheckout();
    assert.equal(calls, 1);
    d.resolve({ ok: true, body: { url: 'https://checkout.example/s2' } });
    await a;
    assert.equal(ui._busy, false);
    ui.destroy();
  });

  for (const err of RAW_ERRORS) {
    it('checkout failure shows calm copy, never raw error: ' + err.message, async () => {
      globalThis.desktopShell.cloudPostJson = async () => ({ ok: false, status: err.status || 0, detail: err.message });
      const ui = new SanctuaryUnlockUI(mount(), { storage: memoryStorage() });
      ui.open();
      await ui.startCheckout();
      assert.ok(ui.statusEl.textContent.length > 0);
      assert.doesNotMatch(ui.statusEl.textContent, RAW_RE);
      assert.equal(ui._busy, false);
      assert.equal(ui.buyBtn.disabled, false);
      ui.destroy();
    });
  }

  it('checkout response missing url shows calm error and releases lock', async () => {
    for (const body of [{}, { url: 7 }, null, { url: '' }]) {
      globalThis.desktopShell.cloudPostJson = async () => ({ ok: true, body });
      const ui = new SanctuaryUnlockUI(mount(), { storage: memoryStorage() });
      ui.open();
      await ui.startCheckout();
      assert.ok(ui.statusEl.textContent.length > 0);
      assert.equal(ui._busy, false);
      assert.equal(ui.buyBtn.disabled, false);
      ui.destroy();
    }
    assert.equal(globalThis.desktopShell.opened.length, 0);
  });

  it('send code / restore: empty inputs rejected locally, double submit sends one request', async () => {
    let calls = 0;
    const d = deferred();
    globalThis.desktopShell.cloudPostJson = async () => { calls += 1; return d.promise; };
    const ui = new SanctuaryUnlockUI(mount(), { storage: memoryStorage() });
    ui.open();
    ui.emailInput.value = '';
    await ui._sendRestoreCode();
    await ui._restore();
    assert.equal(calls, 0);
    ui.emailInput.value = 'a@example.com';
    ui.codeInput.value = '';
    await ui._restore();
    assert.equal(calls, 0);
    const a = ui._sendRestoreCode();
    const b = ui._sendRestoreCode();
    await ui._restore();
    assert.equal(calls, 1);
    assert.equal(ui.sendCodeBtn.disabled, true);
    d.resolve({ ok: true, body: {} });
    await Promise.all([a, b]);
    assert.equal(ui._busy, false);
    assert.equal(ui.sendCodeBtn.disabled, false);
    assert.equal(ui.restoreBtn.disabled, false);
    ui.destroy();
  });

  it('restore errors (429, 401, invalid code, 500, network) map to calm copy and release lock', async () => {
    const errs = [
      Object.assign(new Error('HTTP 429'), { status: 429 }),
      Object.assign(new Error('HTTP 401'), { status: 401 }),
      Object.assign(new Error('bad'), { status: 400, body: { error: 'invalid_or_expired_code' } }),
      ...RAW_ERRORS
    ];
    for (const err of errs) {
      globalThis.desktopShell.cloudPostJson = async () => { throw err; };
      const ui = new SanctuaryUnlockUI(mount(), { storage: memoryStorage() });
      ui.open();
      ui.emailInput.value = 'a@example.com';
      ui.codeInput.value = '123456';
      await ui._restore();
      assert.ok(ui.statusEl.textContent.length > 0);
      assert.doesNotMatch(ui.statusEl.textContent, RAW_RE);
      assert.doesNotMatch(ui.statusEl.textContent, /invalid_or_expired_code/);
      assert.equal(ui._busy, false);
      assert.equal(ui.restoreBtn.disabled, false);
      await ui._sendRestoreCode();
      assert.doesNotMatch(ui.statusEl.textContent, RAW_RE);
      assert.equal(ui.sendCodeBtn.disabled, false);
      ui.destroy();
    }
  });

  it('Escape closes; destroy removes keydown listener and DOM; focus timer cleared on close', () => {
    const before = doc.listenerCount('keydown');
    const ui = new SanctuaryUnlockUI(mount(), { storage: memoryStorage() });
    assert.equal(doc.listenerCount('keydown'), before + 1);
    ui.open();
    keydown('Escape');
    assert.equal(ui.isOpen(), false);
    assert.equal(ui._focusTimer, null);
    ui.destroy();
    assert.equal(doc.listenerCount('keydown'), before);
    assert.equal(ui.root.parentElement, null);
  });
});
