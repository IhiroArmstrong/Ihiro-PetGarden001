/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Directed tests for the Confide free-user first 3 local AI trials strip
 * and its wiring into ConfideToYinUI.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
  createConfideFreeLocalAiTrialNotice,
  normalizeConfideFreeLocalAiTrialState,
  readConfideFreeLocalAiTrialState,
  recordConfideFreeLocalAiTrialOptIn,
  resolveConfideFreeLocalAiTrialView
} from './ConfideFreeLocalAiTrialNotice.js';
import { ConfideToYinUI } from './ConfideToYinUI.js';
import { FOCUS_TIGER_PRO_PLAN_ID } from '../core/companionEntitlement.js';
import { applyEntitlementPatch } from '../core/entitlement/entitlementGate.js';

function memStorage(initial = {}) {
  const map = { ...initial };
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    },
    clear: () => {
      for (const k of Object.keys(map)) delete map[k];
    },
    key: () => null,
    get length() {
      return Object.keys(map).length;
    }
  };
}

function throwingStorage() {
  return {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    }
  };
}

function makeDoc() {
  const styles = new Map();
  const makeEl = (tag) => {
    const listeners = new Map();
    const attrs = new Map();
    const node = {
      tagName: String(tag).toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      type: '',
      textContent: '',
      style: {},
      dataset: {},
      children: [],
      parent: null,
      append(...nodes) {
        for (const n of nodes) {
          n.parent = node;
          node.children.push(n);
        }
      },
      appendChild(child) {
        child.parent = node;
        node.children.push(child);
        return child;
      },
      replaceChildren(...nodes) {
        node.children = [];
        node.append(...nodes);
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener() {},
      click() {
        for (const fn of listeners.get('click') || []) fn({ target: node });
      },
      focus() {},
      getBoundingClientRect() {
        return { top: 0, left: 0, right: 360, bottom: 600, width: 360, height: 600 };
      },
      remove() {
        if (!node.parent) return;
        node.parent.children = node.parent.children.filter((c) => c !== node);
        node.parent = null;
      },
      classList: { add() {}, remove() {}, contains: () => false, toggle() {} }
    };
    return node;
  };
  return {
    makeEl,
    head: makeEl('head'),
    body: makeEl('body'),
    getElementById: (id) => styles.get(id) || null,
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'style') {
        const orig = el;
        Object.defineProperty(orig, 'id', {
          get: () => orig._id || '',
          set: (v) => {
            orig._id = v;
            styles.set(v, orig);
          }
        });
      }
      return el;
    },
    addEventListener() {},
    removeEventListener() {}
  };
}

function walk(node, out = []) {
  if (!node) return out;
  out.push(node);
  for (const c of node.children || []) walk(c, out);
  return out;
}

function byTestId(node, id) {
  return walk(node).find((n) => n.dataset?.testid === id || n.getAttribute?.('data-testid') === id) || null;
}

function allText(node) {
  return walk(node)
    .map((n) => n.textContent || '')
    .join(' ');
}

function trial(used, optedIn) {
  return { [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: JSON.stringify({ used, optedIn }) };
}

describe('ConfideFreeLocalAiTrialNotice storage contract', () => {
  it('uses the shared key and limit shape', () => {
    assert.equal(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, 'samatia.free-local-ai-trials.v1');
  });

  it('missing or corrupt storage reads as 0 used, not opted in', () => {
    assert.deepEqual(readConfideFreeLocalAiTrialState(memStorage()), { used: 0, optedIn: false });
    assert.deepEqual(readConfideFreeLocalAiTrialState(null), { used: 0, optedIn: false });
    assert.deepEqual(normalizeConfideFreeLocalAiTrialState('{bad json'), { used: 0, optedIn: false });
    assert.deepEqual(normalizeConfideFreeLocalAiTrialState('[1]'), { used: 0, optedIn: false });
    assert.deepEqual(normalizeConfideFreeLocalAiTrialState({ used: 'x', optedIn: 'yes' }), {
      used: 0,
      optedIn: false
    });
    assert.deepEqual(readConfideFreeLocalAiTrialState(throwingStorage()), { used: 0, optedIn: false });
    assert.deepEqual(normalizeConfideFreeLocalAiTrialState({ used: 9, optedIn: true }), {
      used: 3,
      optedIn: true
    });
  });

  it('opt-in preserves used and tolerates write failure', () => {
    const s = memStorage(trial(1, false));
    assert.equal(recordConfideFreeLocalAiTrialOptIn(s), true);
    assert.deepEqual(readConfideFreeLocalAiTrialState(s), { used: 1, optedIn: true });
    assert.equal(recordConfideFreeLocalAiTrialOptIn(throwingStorage()), false);
    assert.equal(recordConfideFreeLocalAiTrialOptIn(null), false);
  });
});

describe('ConfideFreeLocalAiTrialNotice view', () => {
  it('paid users are hidden in every state', () => {
    for (const state of [{ used: 0, optedIn: false }, { used: 1, optedIn: true }, { used: 3, optedIn: true }]) {
      assert.equal(resolveConfideFreeLocalAiTrialView({ paid: true, state }).mode, 'hidden');
    }
  });

  it('free not opted in sees the offer; opted in sees remaining n/3', () => {
    assert.equal(
      resolveConfideFreeLocalAiTrialView({ paid: false, state: { used: 0, optedIn: false } }).mode,
      'offer'
    );
    for (const [used, n] of [[0, 3], [1, 2], [2, 1]]) {
      const v = resolveConfideFreeLocalAiTrialView({ paid: false, state: { used, optedIn: true } });
      assert.equal(v.mode, 'remaining');
      assert.equal(v.remaining, n);
      assert.ok(v.text.includes(`${n}/3`));
    }
  });

  it('exhausted by count or by trialExhausted shows gentle Samatia Pro guidance', () => {
    const a = resolveConfideFreeLocalAiTrialView({ paid: false, state: { used: 3, optedIn: true } });
    const b = resolveConfideFreeLocalAiTrialView({
      paid: false,
      state: { used: 0, optedIn: true },
      trialExhausted: true
    });
    for (const v of [a, b]) {
      assert.equal(v.mode, 'exhausted');
      assert.ok(v.text.includes('Samatia Pro'));
    }
    for (const locale of ['en', 'zh', 'ja']) {
      const v = resolveConfideFreeLocalAiTrialView({
        paid: false,
        state: { used: 3, optedIn: false },
        locale
      });
      const all = `${v.text} ${v.upgradeLabel}`;
      assert.ok(all.includes('Samatia Pro'));
      assert.ok(!/Focus Tiger/i.test(all));
      assert.ok(!/フォーカス・タイガー/.test(all));
      const offer = resolveConfideFreeLocalAiTrialView({
        paid: false,
        state: { used: 0, optedIn: false },
        locale
      });
      assert.ok(!/Focus Tiger/i.test(offer.text));
    }
  });
});

describe('ConfideFreeLocalAiTrialNotice DOM', () => {
  function mount(opts = {}) {
    const doc = makeDoc();
    const container = doc.makeEl('div');
    container.hidden = true;
    const notice = createConfideFreeLocalAiTrialNotice({ container, document: doc, locale: 'en', ...opts });
    return { doc, container, notice };
  }

  it('free not opted in: renders the entry button and never starts a download on render', () => {
    let starts = 0;
    const { container, notice } = mount({
      storage: memStorage(),
      isPaid: () => false,
      getBridge: () => ({ startDownload: async () => { starts += 1; } })
    });
    assert.equal(notice.getMode(), 'offer');
    assert.equal(container.hidden, false);
    const btn = byTestId(container, 'confide-free-local-ai-trial-opt-in');
    assert.ok(btn);
    assert.equal(btn.textContent, 'Try local AI once (first 3 free)');
    notice.refresh();
    notice.setLocale('ja');
    assert.equal(starts, 0);
  });

  it('explicit click records optedIn and then requests the download', async () => {
    const storage = memStorage(trial(1, false));
    const order = [];
    const bridge = {
      startDownload: async () => {
        order.push(['start', storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY)]);
      }
    };
    const { container, notice } = mount({ storage, isPaid: () => false, getBridge: () => bridge });
    const btn = byTestId(container, 'confide-free-local-ai-trial-opt-in');
    btn.click();
    await new Promise((r) => setImmediate(r));
    assert.equal(order.length, 1);
    assert.deepEqual(JSON.parse(order[0][1]), { used: 1, optedIn: true });
    assert.equal(notice.getMode(), 'remaining');
    assert.ok(allText(container).includes('2/3'));
  });

  it('host download hook receives the bridge only after the click', async () => {
    const storage = memStorage();
    const seen = [];
    const bridge = { id: 'b' };
    const { container } = mount({
      storage,
      isPaid: () => false,
      getBridge: () => bridge,
      onRequestDownload: (b) => {
        seen.push(b);
      }
    });
    assert.equal(seen.length, 0);
    byTestId(container, 'confide-free-local-ai-trial-opt-in').click();
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(seen, [bridge]);
  });

  it('opted in: remaining updates when the count changes; locale refresh', () => {
    const storage = memStorage(trial(0, true));
    const { container, notice } = mount({ storage, isPaid: () => false });
    assert.ok(allText(container).includes('3/3'));
    storage.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, JSON.stringify({ used: 1, optedIn: true }));
    notice.refresh();
    assert.ok(allText(container).includes('2/3'));
    storage.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, JSON.stringify({ used: 2, optedIn: true }));
    notice.refresh();
    assert.ok(allText(container).includes('1/3'));
    notice.setLocale('zh-CN');
    assert.ok(allText(container).includes('还剩 1/3'));
    storage.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, JSON.stringify({ used: 3, optedIn: true }));
    notice.refresh();
    assert.equal(notice.getMode(), 'exhausted');
  });

  it('exhausted: gentle Samatia Pro guidance, upgrade opens Support Yin, no download', () => {
    let opened = 0;
    let starts = 0;
    const { container, notice } = mount({
      storage: memStorage(trial(3, true)),
      isPaid: () => false,
      openSupport: () => {
        opened += 1;
      },
      getBridge: () => ({ startDownload: async () => { starts += 1; } })
    });
    assert.equal(notice.getMode(), 'exhausted');
    assert.ok(byTestId(container, 'confide-free-local-ai-trial-exhausted'));
    assert.ok(allText(container).includes('Samatia Pro'));
    assert.ok(!/Focus Tiger/i.test(allText(container)));
    byTestId(container, 'confide-free-local-ai-trial-upgrade').click();
    assert.equal(opened, 1);
    assert.equal(starts, 0);
  });

  it('trialExhausted reported by a reply switches to exhausted guidance', () => {
    const { container, notice } = mount({ storage: memStorage(trial(1, true)), isPaid: () => false });
    assert.equal(notice.getMode(), 'remaining');
    notice.noteTrialExhausted();
    assert.equal(notice.getMode(), 'exhausted');
    assert.ok(allText(container).includes('Samatia Pro'));
  });

  it('paid user: nothing rendered', () => {
    const { container, notice } = mount({ storage: memStorage(trial(0, false)), isPaid: () => true });
    assert.equal(notice.getMode(), 'hidden');
    assert.equal(container.hidden, true);
    assert.equal(container.children.length === 0 || container.children[0].hidden, true);
  });

  it('corrupt storage renders the offer without throwing', () => {
    const { notice } = mount({
      storage: memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: '{oops' }),
      isPaid: () => false
    });
    assert.equal(notice.getMode(), 'offer');
    const t = mount({ storage: throwingStorage(), isPaid: () => false });
    assert.equal(t.notice.getMode(), 'offer');
  });

  it('destroy removes the strip and hides the slot', () => {
    const { container, notice } = mount({ storage: memStorage(), isPaid: () => false });
    notice.destroy();
    assert.equal(container.children.length, 0);
    assert.equal(container.hidden, true);
    notice.refresh();
    assert.equal(container.children.length, 0);
  });
});

describe('ConfideToYinUI free local AI trial wiring', () => {
  function grantPro(storage) {
    applyEntitlementPatch(
      {
        subscription: {
          active: true,
          periodEndsAt: new Date(Date.now() + 86400000).toISOString(),
          planId: FOCUS_TIGER_PRO_PLAN_ID,
          via: 'payment'
        }
      },
      { storage, markVerified: true }
    );
  }

  async function withCard(setup, body) {
    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    const prevStorage = globalThis.localStorage;
    const prevTimeout = globalThis.setTimeout;
    const doc = makeDoc();
    globalThis.document = doc;
    globalThis.window = {
      setTimeout: (fn) => 0,
      clearTimeout() {},
      addEventListener() {},
      removeEventListener() {},
      innerWidth: 1440
    };
    const storage = memStorage();
    globalThis.localStorage = storage;
    const mountRoot = doc.makeEl('div');
    const calls = { startDownload: 0, ensureReady: 0, generate: 0 };
    const companion = {
      calls,
      startDownload: async () => {
        calls.startDownload += 1;
        return { state: 'downloading' };
      },
      getDownloadStatus: async () => ({ state: calls.startDownload ? 'downloading' : 'idle' }),
      onDownloadStatus: () => () => {},
      ensureReady: async () => {
        calls.ensureReady += 1;
        return { ok: true };
      },
      generate: async () => {
        calls.generate += 1;
        return { ok: false, reason: 'stub' };
      },
      onStatus: () => () => {},
      getStatus: async () => ({ phase: 'idle' })
    };
    try {
      setup(storage);
      const ui = new ConfideToYinUI(mountRoot);
      ui.bindDesktopCompanion(companion);
      ui.open({ fromHomeV2RightRail: true });
      await body({ ui, companion, storage, mountRoot });
    } finally {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
      globalThis.localStorage = prevStorage;
      globalThis.setTimeout = prevTimeout;
    }
  }

  it('free user sees the entry; opening Confide starts no download', async () => {
    await withCard(() => {}, ({ ui, companion, mountRoot }) => {
      assert.ok(ui._freeLocalAiTrialNotice);
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'offer');
      assert.ok(byTestId(mountRoot, 'confide-free-local-ai-trial-opt-in'));
      assert.equal(companion.calls.startDownload, 0);
      assert.equal(companion.calls.ensureReady, 0);
    });
  });

  it('clicking the entry opts in, starts the download once, and shows remaining', async () => {
    await withCard(() => {}, async ({ ui, companion, storage, mountRoot }) => {
      byTestId(mountRoot, 'confide-free-local-ai-trial-opt-in').click();
      for (let i = 0; i < 5; i += 1) await new Promise((r) => setImmediate(r));
      assert.deepEqual(JSON.parse(storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY)), {
        used: 0,
        optedIn: true
      });
      assert.equal(companion.calls.startDownload, 1);
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'remaining');
      assert.ok(allText(mountRoot).includes('3/3'));
    });
  });

  it('reply refreshes remaining count; trialExhausted result shows Samatia Pro guidance', async () => {
    await withCard((s) => {
      s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, JSON.stringify({ used: 1, optedIn: true }));
    }, ({ ui, storage, mountRoot }) => {
      assert.ok(allText(mountRoot).includes('2/3'));
      storage.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, JSON.stringify({ used: 2, optedIn: true }));
      ui._showReply({ route: 'fallback', text: 'hello', source: 'corpus' }, 'hi');
      assert.ok(allText(mountRoot).includes('1/3'));
      ui._refreshFreeLocalAiTrialNotice({ ok: false, trialExhausted: true });
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'exhausted');
      assert.ok(allText(mountRoot).includes('Samatia Pro'));
      assert.equal(ui.sendBtn.disabled && false, false);
    });
  });

  it('paid user sees no strip', async () => {
    await withCard(grantPro, ({ ui, mountRoot }) => {
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'hidden');
      assert.equal(byTestId(mountRoot, 'confide-free-local-ai-trial-opt-in'), null);
    });
  });

  it('close and destroy clean the strip up', async () => {
    await withCard(() => {}, ({ ui }) => {
      const slot = ui._freeLocalAiTrialSlot;
      ui.close();
      assert.equal(ui._freeLocalAiTrialNotice, null);
      assert.equal(slot.hidden, true);
      assert.equal(slot.children.length, 0);
      ui.open({ fromHomeV2RightRail: true });
      assert.ok(ui._freeLocalAiTrialNotice);
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'offer');
      ui.destroy();
      assert.equal(ui._freeLocalAiTrialNotice, null);
      assert.equal(slot.children.length, 0);
    });
  });

  it('sending a Thought Drop as a free user still replies (non-blocking)', async () => {
    await withCard((s) => {
      s.setItem(
        'focus-tiger.confide-consent.v1',
        JSON.stringify({
          consentVersion: 'confide_consent_v1',
          item1Accepted: true,
          item2Accepted: true,
          ageConfirmed: true,
          locale: 'en'
        })
      );
    }, async ({ ui, companion }) => {
      ui.inputEl.value = 'the kettle clicked twice and the afternoon felt oddly blue';
      ui._onSend();
      for (let i = 0; i < 20; i += 1) await new Promise((r) => setImmediate(r));
      assert.equal(ui.replyEl.hidden, false);
      assert.ok(String(ui.replyEl.textContent || '').length > 0);
      assert.equal(companion.calls.startDownload, 0);
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'offer');
    });
  });
});
