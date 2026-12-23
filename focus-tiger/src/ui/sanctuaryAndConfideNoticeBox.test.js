/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Error-notice unification batch 1: SanctuaryUnlockUI status line (B1) and
 * ConfideToYinUI Inner Mirror / Growth Journal status lines (B3) use the unified
 * notice box on failures and clear it on normal / success / reset paths.
 * Pure Node, minimal DOM stub, no Chromium.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { installDom, makeDesktopShell } from './edgeGuardDomHarness.helper.mjs';

const { doc, storage: domStorage } = installDom();
const { SanctuaryUnlockUI } = await import('./SanctuaryUnlockUI.js');
const { ConfideToYinUI } = await import('./ConfideToYinUI.js');
const { t } = await import('../locales/i18n.js');

const BOX = 'samatia-notice-box';
const ERR = 'samatia-notice-error';

function mount() {
  const m = doc.createElement('div');
  doc.body.appendChild(m);
  return m;
}

function memoryStorage() {
  const map = new Map();
  return {
    map,
    failWrites: false,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) {
      if (this.failWrites) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem(k) {
      if (this.failWrites) throw new Error('QuotaExceededError');
      map.delete(k);
    }
  };
}

function assertErrorBox(el, label) {
  assert.equal(el.classList.contains(BOX), true, `${label}: has .${BOX}`);
  assert.equal(el.classList.contains(ERR), true, `${label}: has .${ERR}`);
  assert.equal(el.getAttribute('role'), 'alert', `${label}: role=alert`);
  assert.equal(el.getAttribute('aria-live'), 'polite', `${label}: aria-live`);
  assert.ok(String(el.textContent).length > 0, `${label}: shows copy`);
}

function assertNoBox(el, label) {
  assert.equal(el.classList.contains(BOX), false, `${label}: no .${BOX}`);
  assert.equal(el.classList.contains(ERR), false, `${label}: no .${ERR}`);
  assert.equal(el.classList.contains('samatia-notice-info'), false, `${label}: no info tone`);
  assert.equal(el.classList.contains('samatia-notice-success'), false, `${label}: no success tone`);
}

beforeEach(() => {
  makeDesktopShell();
  if (domStorage && typeof domStorage.clear === 'function') domStorage.clear();
});

describe('SanctuaryUnlockUI status line notice box (B1)', () => {
  function make() {
    const ui = new SanctuaryUnlockUI(mount(), { storage: memoryStorage() });
    ui.open();
    return ui;
  }

  it('fresh open shows default status without a notice box', () => {
    const ui = make();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_STATUS_NO'));
    assertNoBox(ui.statusEl, 'default');
    ui.destroy();
  });

  it('checkout failure marks the status line as an error box; retry pending clears it', async () => {
    const ui = make();
    globalThis.desktopShell.cloudPostJson = async () => ({ ok: false, status: 500, detail: 'HTTP 500' });
    await ui.startCheckout();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_ERROR_GENERIC'));
    assertErrorBox(ui.statusEl, 'checkout failure');

    let release;
    globalThis.desktopShell.cloudPostJson = () => new Promise((r) => { release = r; });
    const p = ui.startCheckout();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_CHECKOUT_PENDING'));
    assertNoBox(ui.statusEl, 'checkout pending');
    release({ ok: true, body: { url: 'https://checkout.example/s' } });
    await p;
    ui.destroy();
  });

  it('checkout response without url is an error box', async () => {
    const ui = make();
    globalThis.desktopShell.cloudPostJson = async () => ({ ok: true, body: {} });
    await ui.startCheckout();
    assertErrorBox(ui.statusEl, 'missing url');
    ui.destroy();
  });

  it('send code: missing email and request failure are error boxes; code sent clears it', async () => {
    const ui = make();
    ui.emailInput.value = '';
    await ui._sendRestoreCode();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_EMAIL_REQUIRED'));
    assertErrorBox(ui.statusEl, 'send code email required');

    ui.emailInput.value = 'a@example.com';
    globalThis.desktopShell.cloudPostJson = async () => ({ ok: false, status: 429 });
    await ui._sendRestoreCode();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_RESTORE_RATE'));
    assertErrorBox(ui.statusEl, 'send code 429');

    globalThis.desktopShell.cloudPostJson = async () => ({ ok: false, status: 500 });
    await ui._sendRestoreCode();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_ERROR_GENERIC'));
    assertErrorBox(ui.statusEl, 'send code 500');

    globalThis.desktopShell.cloudPostJson = async () => ({ ok: true, body: {} });
    await ui._sendRestoreCode();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_RESTORE_CODE_SENT'));
    assertNoBox(ui.statusEl, 'code sent');
    ui.destroy();
  });

  it('restore: validation, miss and server errors are error boxes; success clears it', async () => {
    const ui = make();
    ui.emailInput.value = '';
    ui.codeInput.value = '';
    await ui._restore();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_EMAIL_REQUIRED'));
    assertErrorBox(ui.statusEl, 'restore email required');

    ui.emailInput.value = 'a@example.com';
    await ui._restore();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_RESTORE_CODE_REQUIRED'));
    assertErrorBox(ui.statusEl, 'restore code required');

    ui.codeInput.value = '123456';
    globalThis.desktopShell.cloudPostJson = async () => ({ ok: true, body: { unlocked: false } });
    await ui._restore();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_RESTORE_MISS'));
    assertErrorBox(ui.statusEl, 'restore miss');

    for (const [res, key] of [
      [{ ok: false, status: 429 }, 'SANCTUARY_RESTORE_RATE'],
      [{ ok: false, status: 401 }, 'SANCTUARY_RESTORE_CODE_BAD'],
      [{ ok: false, status: 400, body: { error: 'invalid_or_expired_code' } }, 'SANCTUARY_RESTORE_CODE_BAD'],
      [{ ok: false, status: 500 }, 'SANCTUARY_ERROR_GENERIC']
    ]) {
      globalThis.desktopShell.cloudPostJson = async () => res;
      await ui._restore();
      assert.equal(ui.statusEl.textContent, t(key), key);
      assertErrorBox(ui.statusEl, `restore ${key} ${res.status}`);
    }

    globalThis.desktopShell.cloudPostJson = async () => ({ ok: true, body: { unlocked: true } });
    await ui._restore();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_STATUS_YES'));
    assertNoBox(ui.statusEl, 'restore success');
    ui.destroy();
  });

  it('close and reopen after an error does not carry the error box over', async () => {
    const ui = make();
    globalThis.desktopShell.cloudPostJson = async () => ({ ok: false, status: 500 });
    await ui.startCheckout();
    assertErrorBox(ui.statusEl, 'before close');
    ui.close();
    ui.open();
    assert.equal(ui.statusEl.textContent, t('SANCTUARY_STATUS_NO'));
    assertNoBox(ui.statusEl, 'reopen');
    ui.destroy();
  });
});

describe('ConfideToYinUI Inner Mirror / Growth Journal notice box (B3)', () => {
  async function withUi(body) {
    const prev = globalThis.localStorage;
    const store = memoryStorage();
    globalThis.localStorage = store;
    try {
      const ui = new ConfideToYinUI(mount());
      await body(ui, store);
    } finally {
      globalThis.localStorage = prev;
    }
  }

  it('weekly change save failure boxes the change list; re-render / reset clears it', async () => {
    await withUi((ui) => {
      const list = ui.innerMirrorChangeList;
      assertNoBox(list, 'initial change list');
      ui.innerMirrorChangeInput.value = '   ';
      ui._onInnerMirrorChangeSave();
      assert.equal(list.textContent, t('INNER_MIRROR_CHANGE_ERROR'));
      assertErrorBox(list, 'change save empty');

      ui._renderInnerMirrorWeekly();
      assertNoBox(list, 'change list re-rendered');

      ui.innerMirrorChangeInput.value = '';
      ui._onInnerMirrorChangeSave();
      assertErrorBox(list, 'change save empty again');
      ui._hideInnerMirrorActions();
      assert.equal(list.textContent, '');
      assertNoBox(list, 'change list reset');
    });
  });

  it('weekly change save persists normally and leaves the list unboxed', async () => {
    await withUi((ui) => {
      ui.innerMirrorChangeInput.value = 'I paused before replying today.';
      ui._onInnerMirrorChangeSave();
      assert.notEqual(ui.innerMirrorChangeList.textContent, t('INNER_MIRROR_CHANGE_ERROR'));
      assertNoBox(ui.innerMirrorChangeList, 'change saved');
    });
  });

  it('Leave save failure boxes inner mirror status; reset / next reply clears it', async () => {
    await withUi((ui, store) => {
      const st = ui.innerMirrorStatus;
      ui._innerMirrorPendingText = 'A calm sentence about my morning.';
      store.failWrites = true;
      ui._onInnerMirrorLeave();
      assert.equal(st.textContent, t('INNER_MIRROR_SAVE_ERROR'));
      assertErrorBox(st, 'leave save error');

      store.failWrites = false;
      ui._syncInnerMirrorAfterReply('Another calm sentence.', 'companion');
      assertNoBox(st, 'after next reply sync');

      ui._innerMirrorPendingText = 'A calm sentence about my morning.';
      store.failWrites = true;
      ui._onInnerMirrorLeave();
      assertErrorBox(st, 'leave save error again');
      ui.close();
      ui.open();
      assert.equal(st.textContent, '');
      assertNoBox(st, 'after close and reopen');
    });
  });

  it('Leave success shows LEFT without a box and clears an earlier error box', async () => {
    await withUi((ui, store) => {
      const st = ui.innerMirrorStatus;
      ui._innerMirrorPendingText = 'A calm sentence about my morning.';
      store.failWrites = true;
      ui._onInnerMirrorLeave();
      assertErrorBox(st, 'leave error before retry');
      store.failWrites = false;
      ui._onInnerMirrorLeave();
      assert.equal(st.textContent, t('INNER_MIRROR_LEFT'));
      assertNoBox(st, 'leave success');
    });
  });

  it('Forget failure boxes status; forgotten / hide clears it', async () => {
    await withUi((ui, store) => {
      const st = ui.innerMirrorStatus;
      ui._innerMirrorPendingText = 'A calm sentence about my morning.';
      ui._onInnerMirrorLeave();
      assert.equal(st.textContent, t('INNER_MIRROR_LEFT'));

      store.failWrites = true;
      ui._onInnerMirrorForget();
      assert.equal(st.textContent, t('INNER_MIRROR_FORGET_ERROR'));
      assertErrorBox(st, 'forget error');

      store.failWrites = false;
      ui._onInnerMirrorForget();
      assert.equal(st.textContent, t('INNER_MIRROR_FORGOTTEN'));
      assertNoBox(st, 'forgotten');
    });
  });

  it('Correct failure (empty replacement) boxes status; corrected clears it', async () => {
    await withUi((ui) => {
      const st = ui.innerMirrorStatus;
      ui._innerMirrorPendingText = 'A calm sentence about my morning.';
      ui._onInnerMirrorLeave();
      assert.ok(ui._innerMirrorEntryId, 'entry left');

      ui.innerMirrorCorrectInput.value = '   ';
      ui._onInnerMirrorCorrectSave();
      assert.equal(st.textContent, t('INNER_MIRROR_SAVE_ERROR'));
      assertErrorBox(st, 'correct error');

      ui.innerMirrorCorrectInput.value = 'A calmer sentence about my morning.';
      ui._onInnerMirrorCorrectSave();
      assert.equal(st.textContent, t('INNER_MIRROR_CORRECTED'));
      assertNoBox(st, 'corrected');
    });
  });

  it('Growth Journal save failure boxes journal status; retry success / skip / hide clears it', async () => {
    await withUi((ui, store) => {
      const js = ui.journalConsentStatus;
      ui._pendingGrowthJournalText = 'I noticed my breath slow down.';
      store.failWrites = true;
      ui._onGrowthJournalChoice(true);
      assert.equal(js.textContent, t('GROWTH_JOURNAL_SAVE_ERROR'));
      assertErrorBox(js, 'journal keep error');

      store.failWrites = false;
      ui._onGrowthJournalChoice(true);
      assert.equal(js.textContent, t('GROWTH_JOURNAL_SAVED'));
      assertNoBox(js, 'journal saved');

      ui._pendingGrowthJournalText = 'I noticed my breath slow down.';
      store.failWrites = true;
      ui._onGrowthJournalChoice(true);
      assertErrorBox(js, 'journal keep error again');
      ui._hideGrowthJournalAsk();
      assertNoBox(js, 'journal hidden');

      ui._pendingGrowthJournalText = 'I noticed my breath slow down.';
      store.failWrites = true;
      ui._onGrowthJournalChoice(true);
      assertErrorBox(js, 'journal keep error third');
      store.failWrites = false;
      ui._onGrowthJournalChoice(false);
      assert.equal(js.textContent, t('GROWTH_JOURNAL_SKIPPED'));
      assertNoBox(js, 'journal skipped');
    });
  });

  it('Growth Journal write failure without pending text (!written.ok) boxes status', async () => {
    await withUi((ui, store) => {
      const js = ui.journalConsentStatus;
      // Consent write succeeds, the journal append itself fails.
      const orig = store.setItem.bind(store);
      store.setItem = (k, v) => {
        if (String(k).includes('growth-journal.v1')) throw new Error('QuotaExceededError');
        orig(k, v);
      };
      ui._pendingGrowthJournalText = 'I noticed my breath slow down.';
      ui._onGrowthJournalChoice(true);
      assert.equal(js.textContent, t('GROWTH_JOURNAL_SAVE_ERROR'));
      assertErrorBox(js, 'journal append error');
    });
  });
});
