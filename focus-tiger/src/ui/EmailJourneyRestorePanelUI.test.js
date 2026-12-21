/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'EmailJourneyRestorePanelUI.js'), 'utf8');

test('email restore panel uses glass + dock z + press feedback', () => {
  assert.match(src, /id: 'email-journey-restore-panel'/);
  assert.match(src, /Z\.DOCK/);
  assert.match(src, /GLASS_FILL/);
  assert.match(src, /:active:not\(:disabled\)/);
});

test('email restore panel maps 410 and never silent-returns on send', () => {
  assert.match(src, /emailJourneyStatusKeyForError/);
  assert.match(src, /EMAIL_JOURNEY_STATUS_UNAVAILABLE/);
  assert.match(src, /isEmailJourneyAddressValid/);
});

test('D6 two-step card: continue then code, no consent checkbox, masked account email', () => {
  assert.match(src, /EMAIL_JOURNEY_CONTINUE/);
  assert.match(src, /EMAIL_JOURNEY_FOOT_CONSENT/);
  assert.match(src, /EMAIL_JOURNEY_CHANGE_EMAIL/);
  assert.match(src, /maskEmailForAccount/);
  assert.match(src, /this\._step = 'code'/);
  assert.doesNotMatch(src, /consentCheck/);
  assert.doesNotMatch(src, /type = 'checkbox'/);
});

test('Journey corner is not the D3 entry', () => {
  assert.doesNotMatch(src, /journey-log-backup/);
});

test('hidden step inputs stay off-screen (display:block must not beat [hidden])', () => {
  assert.match(
    src,
    /\.email-journey-restore-panel__input\[hidden\][\s\S]*?display:\s*none/
  );
});

test('Account step hides and clears OTP; same-tab top bar refresh; delete can re-show code', () => {
  assert.match(src, /notifyPracticeAccountChanged/);
  assert.match(src, /_awaitingDeleteCode/);
  assert.match(src, /const showCode = codeStep \|\| \(accountStep && this\._awaitingDeleteCode\)/);
  assert.match(src, /this\.codeInput\.hidden = !showCode/);
  assert.match(
    src,
    /if \(accountStep && !this\._awaitingDeleteCode\)[\s\S]*?this\.codeInput\.value = ''/
  );
  // Login leftover must not be kept for Delete cloud copy; empty code still requests a fresh OTP.
  assert.match(src, /async _onDeleteCloud\(\)[\s\S]*?const code = this\.codeInput\.value\.trim\(\)/);
  assert.match(
    src,
    /await requestPracticeBackupOtp\(email\);[\s\S]*?this\._awaitingDeleteCode = true/
  );
});

test('J-26 account panel explains sign-in, device vs backup, and sign out', () => {
  assert.match(src, /EMAIL_JOURNEY_DEVICE_VS_BACKUP/);
  assert.match(src, /EMAIL_JOURNEY_ACCOUNT_BLURB/);
  assert.match(src, /EMAIL_JOURNEY_SIGN_OUT_HINT/);
  assert.match(src, /email-journey-restore-device-vs-backup/);
  assert.match(src, /email-journey-restore-account-blurb/);
  assert.match(src, /email-journey-restore-sign-out-hint/);
});

test('J-26 does not disturb #2094 OTP cleanup on account step', () => {
  assert.match(
    src,
    /if \(accountStep && !this\._awaitingDeleteCode\)[\s\S]*?this\.codeInput\.value = ''/
  );
  assert.match(src, /_awaitingDeleteCode/);
});

test('T121: passphrase setup, suggested generator, gentle inline unlock, restore, and forgot-passphrase reset are wired', () => {
  assert.match(src, /generateSuggestedPassphrase/);
  assert.match(src, /validatePassphrase/);
  assert.match(src, /unlockPracticeBackupKeySessionWithPassphrase/);
  assert.match(src, /clearPracticeBackupKeySession/);
  assert.match(src, /hasPracticeBackupKeySession/);
  assert.match(src, /setup-passphrase/);
  assert.match(src, /restore-passphrase/);
  assert.match(src, /forgot-passphrase/);
  assert.match(src, /EMAIL_JOURNEY_PASSPHRASE_GENERATE/);
  assert.match(src, /EMAIL_JOURNEY_LOCKED_HINT/);
  assert.match(src, /EMAIL_JOURNEY_FORGOT_WARNING/);
  assert.match(src, /EMAIL_JOURNEY_STATUS_WRONG_PASSPHRASE/);
});

// ---- T121: Generate one for me clears a stale passphrase validation error ----
// Minimal DOM stub (no jsdom in this repo), enough for EmailJourneyRestorePanelUI.
class T121StubEl {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.dataset = {};
    this.style = { cssText: '' };
    this.hidden = false;
    this.value = '';
    this.textContent = '';
    this.className = '';
    this.attrs = {};
    this._listeners = {};
  }
  append(...nodes) { this.children.push(...nodes); }
  appendChild(node) { this.children.push(node); return node; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  hasAttribute(k) { return k in this.attrs; }
  addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); }
  removeEventListener(type, fn) {
    this._listeners[type] = (this._listeners[type] || []).filter((x) => x !== fn);
  }
  dispatchEvent() { return true; }
  remove() {}
  getBoundingClientRect() { return {}; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  focus() {}
  get classList() {
    return { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  }
  click() { for (const fn of this._listeners.click || []) fn({ type: 'click' }); }
}

function t121InstallStubDocument() {
  const prev = { document: globalThis.document, window: globalThis.window };
  globalThis.document = {
    createElement: (tag) => new T121StubEl(tag),
    getElementById: () => null,
    querySelector: () => null,
    addEventListener() {},
    body: new T121StubEl('body'),
    head: new T121StubEl('head'),
    documentElement: new T121StubEl('html')
  };
  if (!globalThis.window) globalThis.window = globalThis;
  return () => {
    globalThis.document = prev.document;
    globalThis.window = prev.window;
  };
}

test('T121: Generate one for me clears a previous "<8 characters" passphrase error', async () => {
  const restore = t121InstallStubDocument();
  try {
    const { EmailJourneyRestorePanelUI } = await import('./EmailJourneyRestorePanelUI.js');
    const { t } = await import('../locales/i18n.js');
    const storage = { getItem: () => null, setItem() {}, removeItem() {} };
    const ui = new EmailJourneyRestorePanelUI(new T121StubEl('div'), { storage });
    ui._step = 'setup-passphrase';
    ui._refreshBound();

    // 1) Trigger the short-passphrase validation error.
    ui.passphraseInput.value = 'abc';
    ui.setPassphraseBtn.click();
    await Promise.resolve();
    assert.equal(ui.statusEl.hidden, false);
    assert.equal(ui.statusEl.dataset.kind, 'error');
    assert.equal(ui.statusEl.textContent, t('EMAIL_JOURNEY_STATUS_PASSPHRASE_SHORT'));

    // 2) Click Generate one for me.
    ui.generatePassphraseBtn.click();

    // 3) Stale error is cleared; generated passphrase, confirm, and save hint are filled.
    assert.equal(ui.statusEl.hidden, true);
    assert.equal(ui.statusEl.textContent, '');
    assert.equal(ui.statusEl.dataset.kind, undefined);
    assert.ok(ui.passphraseInput.value.length >= 8);
    assert.equal(ui.passphraseConfirmInput.value, ui.passphraseInput.value);
    assert.equal(ui.generatedHintEl.hidden, false);
    assert.ok(ui.generatedHintEl.textContent.includes(ui.passphraseInput.value));
    assert.ok(
      ui.generatedHintEl.textContent.startsWith(t('EMAIL_JOURNEY_PASSPHRASE_GENERATED_HINT'))
    );
    ui.destroy();
  } finally {
    restore();
  }
});
