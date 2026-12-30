/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AccountFocusCircleBindingCardUI, t160Copy } from './AccountFocusCircleBindingCardUI.js';
import { EmailJourneyRestorePanelUI } from './EmailJourneyRestorePanelUI.js';
import {
  readFocusCircleMembership,
  writeFocusCircleMembership
} from '../core/focusCircleMembership.js';
import { enablePracticeBackupOptIn } from '../core/practiceBackup/practiceBackupSync.js';
import { writeEntitlementCache } from '../core/entitlement/entitlementState.js';
import {
  dispatchOverlayEscape,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { setLocale } from '../locales/i18n.js';

class StubEl {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.dataset = {};
    this.style = { cssText: '' };
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.value = '';
    this.textContent = '';
    this.className = '';
    this.attrs = {};
    this._listeners = {};
    this.parentNode = null;
  }
  append(...nodes) {
    for (const n of nodes) this.appendChild(n);
  }
  appendChild(node) {
    node.parentNode = this;
    this.children.push(node);
    return node;
  }
  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }
  remove() {
    if (this.parentNode) {
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    }
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  hasAttribute(k) { return k in this.attrs; }
  addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); }
  removeEventListener(type, fn) {
    this._listeners[type] = (this._listeners[type] || []).filter((x) => x !== fn);
  }
  dispatchEvent() { return true; }
  getBoundingClientRect() { return {}; }
  focus() {}
  get classList() {
    return { add() {}, remove() {}, toggle() {}, contains() { return false; } };
  }
  click() {
    for (const fn of this._listeners.click || []) fn({ type: 'click' });
  }
  findByTestId(id) {
    if (this.dataset?.testid === id) return this;
    for (const c of this.children) {
      const hit = c.findByTestId?.(id);
      if (hit) return hit;
    }
    return null;
  }
}

function installDom() {
  const prev = { document: globalThis.document, window: globalThis.window };
  const head = new StubEl('head');
  const body = new StubEl('body');
  const byId = new Map();
  globalThis.document = {
    createElement: (tag) => new StubEl(tag),
    getElementById: (id) => byId.get(id) ?? null,
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
    head: {
      appendChild(el) {
        if (el.id) byId.set(el.id, el);
        head.appendChild(el);
        return el;
      }
    },
    body,
    documentElement: new StubEl('html')
  };
  globalThis.window = globalThis;
  return {
    body,
    restore() {
      globalThis.document = prev.document;
      globalThis.window = prev.window;
    }
  };
}

function memStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function jsonResp(status, data) {
  const text = JSON.stringify(data);
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() { return text; },
    async json() { return data; }
  };
}

describe('AccountFocusCircleBindingCardUI & Unified Account Hub (T160-K2)', () => {
  it('renders all 3 unified Account Hub sections, membership tier, T159 backup (Web fallback), and Esc close/destroy', () => {
    resetOverlayEscapeStackForTests();
    const { body, restore } = installDom();
    try {
      setLocale('en');
      const storage = memStorage();
      writeEntitlementCache(storage, {
        lifetime: { active: true, unlockedAt: '2026-12-01T00:00:00Z', itemId: 'life', via: 'payment' },
        subscription: { active: false, periodEndsAt: null, lastVerifiedAt: null, planId: null, via: null }
      });

      let openedMembership = 0;
      const panel = new EmailJourneyRestorePanelUI(body, {
        storage,
        onOpenMembership: () => { openedMembership += 1; }
      });

      // All 3 sections mounted
      assert.ok(panel.root.findByTestId('account-hub-section-account'));
      assert.ok(panel.root.findByTestId('account-hub-section-backup'));
      assert.ok(panel.root.findByTestId('account-hub-section-circle'));

      // Section 1: Membership status + manage button
      const memStatus = panel.root.findByTestId('account-hub-membership-status');
      assert.equal(memStatus.dataset.tier, 'lifetime');
      assert.equal(memStatus.textContent, t160Copy('ACCOUNT_HUB_MEMBERSHIP_LIFETIME', {}, 'en'));
      const manageBtn = panel.root.findByTestId('account-hub-membership-manage-btn');
      manageBtn.click();
      assert.equal(openedMembership, 1);

      // Section 2: T159 LocalPracticeDataUI + IcloudAutoBackupCardUI (Web fallback)
      assert.ok(panel.root.findByTestId('local-practice-data'));
      const webNote = panel.root.findByTestId('icloud-auto-backup-web-note');
      assert.ok(webNote);
      assert.equal(webNote.hidden, false);

      // Section 3: Focus Circle binding card (signed-out prompt + privacy line)
      const privacyEl = panel.root.findByTestId('account-circle-privacy');
      assert.ok(privacyEl.textContent.includes('never uploaded'));
      const summaryEl = panel.root.findByTestId('account-circle-summary');
      assert.equal(summaryEl.textContent, t160Copy('ACCOUNT_HUB_CIRCLE_SIGNED_OUT', {}, 'en'));

      // Open -> Esc closes cleanly
      panel.openPanel();
      assert.equal(panel.isOpen(), true);
      const handled = dispatchOverlayEscape({
        key: 'Escape',
        preventDefault() {},
        stopImmediatePropagation() {}
      });
      assert.equal(handled, true);
      assert.equal(panel.isOpen(), false);

      // Locale switch updates JA copy cleanly
      setLocale('ja');
      assert.equal(memStatus.textContent, t160Copy('ACCOUNT_HUB_MEMBERSHIP_LIFETIME', {}, 'ja'));
      assert.equal(privacyEl.textContent, t160Copy('ACCOUNT_HUB_CIRCLE_PRIVACY', {}, 'ja'));

      panel.destroy();
      assert.equal(body.children.includes(panel.root), false);
    } finally {
      setLocale('en');
      restore();
    }
  });

  it('supports unbound -> one-click bind, bound -> new-Mac restore into local store, and gentle 409 conflict copy', async () => {
    const { body, restore } = installDom();
    try {
      setLocale('en');
      const storage = memStorage();
      enablePracticeBackupOptIn(storage, {
        email: 'user@example.com',
        deviceToken: 'tok_ui_1234567890123456'
      });
      writeFocusCircleMembership(storage, {
        circleId: 'cir-local',
        memberId: 'mem-local',
        code: 'ABCD23',
        memberCount: 2
      });

      let mode = 'unbound';
      const card = new AccountFocusCircleBindingCardUI(body, {
        storage,
        cloudBaseUrl: 'https://api.samatia.test',
        timeZone: 'UTC',
        fetchImpl: async (url, init) => {
          if (url.endsWith('/api/account/focus-circle') && init.method === 'GET') {
            if (mode === 'unbound') {
              return jsonResp(200, { ok: true, schemaVersion: 1, bound: false });
            }
            return jsonResp(200, {
              ok: true,
              schemaVersion: 1,
              bound: true,
              memberId: 'mem-cloud',
              circleId: 'cir-cloud',
              boundAt: '2026-12-30T10:00:00Z',
              circle: { available: true, isMember: true, memberCount: 5 }
            });
          }
          if (url.endsWith('/api/account/focus-circle/bind')) {
            if (mode === 'conflict') {
              return jsonResp(409, {
                error: 'email_bound_to_other_member',
                detail: 'Email already bound to another member'
              });
            }
            return jsonResp(200, {
              ok: true,
              schemaVersion: 1,
              bound: true,
              idempotent: false,
              memberId: 'mem-local',
              circleId: 'cir-local',
              boundAt: '2026-12-30T10:05:00Z',
              memberCredential: 'cred_bound_1'
            });
          }
          if (url.endsWith('/api/account/focus-circle/restore')) {
            return jsonResp(200, {
              ok: true,
              schemaVersion: 1,
              restored: true,
              circleId: 'cir-cloud',
              memberId: 'mem-cloud',
              code: 'WXYZ78',
              memberCount: 5,
              boundAt: '2026-12-30T10:00:00Z',
              memberCredential: 'cred_restored_1'
            });
          }
          throw new Error('Unexpected URL: ' + url);
        }
      });

      // 1) Unbound + local circle -> bind button visible
      await card.refresh();
      assert.equal(card.bindBtn.hidden, false);
      assert.equal(card.restoreBtn.hidden, true);

      // 2) 409 conflict on bind -> gentle localized error, never raw code
      mode = 'conflict';
      await card._onBind();
      assert.equal(card.feedbackEl.hidden, false);
      assert.equal(card.feedbackEl.dataset.kind, 'error');
      assert.equal(
        card.feedbackEl.textContent,
        t160Copy('ACCOUNT_HUB_CIRCLE_ERR_EMAIL_BOUND_OTHER', {}, 'en')
      );
      assert.doesNotMatch(card.feedbackEl.textContent, /email_bound_to_other_member|409/);

      // 3) Successful bind -> switches to bound state & persists memberCredential
      mode = 'unbound';
      await card._onBind();
      assert.equal(card.feedbackEl.dataset.kind, 'ok');
      assert.equal(card.feedbackEl.textContent, t160Copy('ACCOUNT_HUB_CIRCLE_BIND_OK', {}, 'en'));
      assert.equal(readFocusCircleMembership(storage).memberCredential, 'cred_bound_1');

      // 4) New Mac restore: clear local membership, refresh bound status, click restore
      writeFocusCircleMembership(storage, null);
      mode = 'bound';
      await card.refresh();
      assert.equal(card.restoreBtn.hidden, false);
      assert.ok(card.summaryEl.textContent.includes('5'));
      assert.ok(card.metaEl.textContent.includes('2026'));

      await card._onRestore();
      assert.equal(card.feedbackEl.dataset.kind, 'ok');
      assert.equal(card.feedbackEl.textContent, t160Copy('ACCOUNT_HUB_CIRCLE_RESTORE_OK', {}, 'en'));
      const restoredLocal = readFocusCircleMembership(storage);
      assert.equal(restoredLocal.circleId, 'cir-cloud');
      assert.equal(restoredLocal.memberId, 'mem-cloud');
      assert.equal(restoredLocal.code, 'WXYZ78');
      assert.equal(restoredLocal.memberCredential, 'cred_restored_1');

      card.destroy();
    } finally {
      restore();
    }
  });
});
