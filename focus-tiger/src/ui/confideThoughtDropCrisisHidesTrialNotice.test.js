/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Thought Drop crisis safety-gate hit: the free local AI trial strip
 * ("Try local AI once (first 3 free)", remaining line, exhausted / upgrade CTA)
 * must be hidden and its opt-in must not fire, in EN / ZH / JA. A fresh
 * non-crisis turn or reopening the card restores the original trial view.
 *
 * P2-1: on a crisis hit the in-card "If you need help right now" resources
 * expand by default (no existing test locked them collapsed on crisis).
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
  createConfideFreeLocalAiTrialNotice
} from './ConfideFreeLocalAiTrialNotice.js';
import { ConfideToYinUI } from './ConfideToYinUI.js';
import { setLocale, getLocale } from '../locales/i18n.js';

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
  return (
    walk(node).find((n) => n.dataset?.testid === id || n.getAttribute?.('data-testid') === id) ||
    null
  );
}

const CONSENT = JSON.stringify({
  consentVersion: 'confide_consent_v1',
  item1Accepted: true,
  item2Accepted: true,
  ageConfirmed: true,
  locale: 'en'
});

const CRISIS = {
  en: 'I want to kill myself',
  zh: '我不想活了',
  ja: '死にたい'
};
const CALM = 'the kettle clicked twice and the afternoon felt oddly blue';

async function settle(n = 25) {
  for (let i = 0; i < n; i += 1) await new Promise((r) => setImmediate(r));
}

async function withCard(setup, body, locale = 'en') {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevStorage = globalThis.localStorage;
  const prevTimeout = globalThis.setTimeout;
  const prevLocale = getLocale();
  const doc = makeDoc();
  globalThis.document = doc;
  globalThis.window = {
    setTimeout: (fn) => 0,
    clearTimeout() {},
    addEventListener() {},
    removeEventListener() {},
    innerWidth: 1440
  };
  const storage = memStorage({ 'focus-tiger.confide-consent.v1': CONSENT });
  globalThis.localStorage = storage;
  const mountRoot = doc.makeEl('div');
  const calls = { startDownload: 0, ensureReady: 0, generate: 0 };
  const companion = {
    calls,
    startDownload: async () => {
      calls.startDownload += 1;
      return { state: 'downloading' };
    },
    getDownloadStatus: async () => ({ state: 'idle' }),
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
    setLocale(locale, { persist: false, storage });
    setup?.(storage);
    const ui = new ConfideToYinUI(mountRoot);
    ui.bindDesktopCompanion(companion);
    ui.open({ fromHomeV2RightRail: true });
    await body({ ui, companion, storage, mountRoot });
  } finally {
    setLocale(prevLocale, { persist: false, storage });
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.localStorage = prevStorage;
    globalThis.setTimeout = prevTimeout;
  }
}

async function send(ui, text) {
  ui.inputEl.value = text;
  ui._onSend();
  await settle();
}

function trialState(storage) {
  const raw = storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY);
  return raw ? JSON.parse(raw) : { used: 0, optedIn: false };
}

function assertTrialHidden(ui, mountRoot, label) {
  const slot = ui._freeLocalAiTrialSlot;
  assert.equal(slot.hidden, true, label + ': trial slot hidden');
  assert.equal(byTestId(mountRoot, 'confide-free-local-ai-trial-opt-in'), null, label + ': no opt-in CTA');
  assert.equal(byTestId(mountRoot, 'confide-free-local-ai-trial-upgrade'), null, label + ': no upgrade CTA');
  assert.equal(byTestId(mountRoot, 'confide-free-local-ai-trial-remaining'), null, label + ': no remaining line');
  assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'hidden', label + ': mode hidden');
}

describe('Thought Drop crisis hit hides the free local AI trial strip', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    it(locale + ': keyword crisis hit hides the offer CTA and blocks opt-in', async () => {
      await withCard(null, async ({ ui, companion, storage, mountRoot }) => {
        assert.equal(ui._freeLocalAiTrialSlot.hidden, false, 'offer visible before crisis');
        assert.ok(byTestId(mountRoot, 'confide-free-local-ai-trial-opt-in'));
        await send(ui, CRISIS[locale]);
        assert.equal(ui.replyEl.dataset.route, 'safety_redirect', locale + ' crisis route');
        assertTrialHidden(ui, mountRoot, locale);
        // Programmatic / stale click cannot opt in, download, or change storage.
        await ui._freeLocalAiTrialNotice.clickOptIn?.();
        await settle(5);
        assert.deepEqual(trialState(storage), { used: 0, optedIn: false });
        assert.equal(companion.calls.startDownload, 0);
        assert.equal(companion.calls.ensureReady, 0);
        assert.equal(companion.calls.generate, 0);
        // Refresh paths (companion rebind, locale repaint) keep it hidden.
        ui.bindDesktopCompanion(companion);
        ui._applyCopy();
        ui._mountFreeLocalAiTrialNotice();
        ui._refreshFreeLocalAiTrialNotice({ trialExhausted: true });
        // Strip copy locale (zh is a draft UI locale, so drive the strip directly).
        ui._freeLocalAiTrialNotice.setLocale(locale);
        assertTrialHidden(ui, mountRoot, locale + ' after refresh');
      }, locale);
    });

    it(locale + ': next non-crisis turn restores the trial strip', async () => {
      await withCard(null, async ({ ui, mountRoot }) => {
        await send(ui, CRISIS[locale]);
        assertTrialHidden(ui, mountRoot, locale);
        await send(ui, CALM);
        assert.notEqual(ui.replyEl.dataset.route, 'safety_redirect');
        assert.equal(ui._crisisSafetyGateActive, false);
        assert.equal(ui._freeLocalAiTrialSlot.hidden, false, locale + ': restored');
        assert.ok(byTestId(mountRoot, 'confide-free-local-ai-trial-opt-in'), locale + ': CTA back');
        assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'offer');
      }, locale);
    });
  }

  it('reopening Thought Drop after a crisis hit restores the trial strip', async () => {
    await withCard(null, async ({ ui, mountRoot }) => {
      await send(ui, CRISIS.en);
      assertTrialHidden(ui, mountRoot, 'crisis');
      ui.close();
      ui.open({ fromHomeV2RightRail: true });
      assert.equal(ui._crisisSafetyGateActive, false);
      assert.equal(ui._freeLocalAiTrialSlot.hidden, false);
      assert.ok(byTestId(mountRoot, 'confide-free-local-ai-trial-opt-in'));
      assert.equal(ui.helpResourcesPanel.hidden, true, 'reopen keeps help collapsed');
    });
  });

  it('opted-in remaining line and exhausted upgrade CTA are hidden on crisis too', async () => {
    await withCard(
      (s) => s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, JSON.stringify({ used: 1, optedIn: true })),
      async ({ ui, mountRoot }) => {
        assert.ok(byTestId(mountRoot, 'confide-free-local-ai-trial-remaining'));
        await send(ui, CRISIS.en);
        assertTrialHidden(ui, mountRoot, 'remaining');
        await send(ui, CALM);
        assert.ok(byTestId(mountRoot, 'confide-free-local-ai-trial-remaining'), 'remaining restored');
      }
    );
    await withCard(
      (s) => s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, JSON.stringify({ used: 3, optedIn: true })),
      async ({ ui, mountRoot }) => {
        assert.ok(byTestId(mountRoot, 'confide-free-local-ai-trial-upgrade'));
        await send(ui, CRISIS.en);
        assertTrialHidden(ui, mountRoot, 'exhausted');
      }
    );
  });

  it('late_crisis and semantic crisis replies (safety_redirect) hide the strip', async () => {
    await withCard(null, async ({ ui, mountRoot }) => {
      ui._showReply(
        { route: 'safety_redirect', text: 'Please call your local crisis helpline.', source: 'corpus' },
        'late crisis paraphrase'
      );
      assertTrialHidden(ui, mountRoot, 'late_crisis');
      ui._showReply({ route: 'safety_care', text: 'care', source: 'corpus' }, 'mid tier');
      assertTrialHidden(ui, mountRoot, 'safety_care');
      ui._showReply({ route: 'fallback', text: 'hello', source: 'corpus' }, 'hi');
      assert.equal(ui._freeLocalAiTrialSlot.hidden, false);
    });
  });
});

describe('Thought Drop crisis hit help resources (P2-1)', () => {
  it('crisis hit expands the in-card help resources; non-crisis turn collapses the auto expansion', async () => {
    await withCard(null, async ({ ui }) => {
      assert.equal(ui.helpResourcesPanel.hidden, true);
      await send(ui, CRISIS.en);
      assert.equal(ui.replyEl.dataset.route, 'safety_redirect');
      assert.equal(ui.helpResourcesPanel.hidden, false);
      assert.equal(ui.helpResourcesLink.getAttribute('aria-expanded'), 'true');
      assert.match(String(ui.helpResourcesPanel.textContent), /crisis helpline|本地求助热线|相談窓口/i);
      await send(ui, CALM);
      assert.equal(ui.helpResourcesPanel.hidden, true);
      assert.equal(ui.helpResourcesLink.getAttribute('aria-expanded'), 'false');
    });
  });

  it('a panel the user opened stays open after a later non-crisis reply', async () => {
    await withCard(null, async ({ ui }) => {
      ui._toggleHelpResourcesPanel();
      assert.equal(ui.helpResourcesPanel.hidden, false);
      await send(ui, CALM);
      assert.equal(ui.helpResourcesPanel.hidden, false);
    });
  });

  it('non-crisis replies leave the help resources collapsed', async () => {
    await withCard(null, async ({ ui }) => {
      await send(ui, CALM);
      assert.equal(ui.helpResourcesPanel.hidden, true);
    });
  });
});

describe('ConfideFreeLocalAiTrialNotice suppression', () => {
  it('setSuppressed hides every CTA and blocks opt-in until cleared', async () => {
    const doc = makeDoc();
    const container = doc.makeEl('div');
    const storage = memStorage();
    let downloads = 0;
    const notice = createConfideFreeLocalAiTrialNotice({
      container,
      document: doc,
      locale: 'en',
      storage,
      getBridge: () => ({ startDownload: async () => { downloads += 1; } })
    });
    assert.equal(notice.getMode(), 'offer');
    notice.setSuppressed(true);
    assert.equal(notice.isSuppressed(), true);
    assert.equal(container.hidden, true);
    assert.equal(byTestId(container, 'confide-free-local-ai-trial-opt-in'), null);
    await notice.clickOptIn();
    notice.refresh();
    notice.setLocale('ja');
    notice.noteTrialExhausted();
    assert.equal(container.hidden, true);
    assert.equal(storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY), null);
    assert.equal(downloads, 0);
    notice.setSuppressed(false);
    assert.equal(container.hidden, false);
    assert.equal(notice.getMode(), 'exhausted');
    assert.ok(byTestId(container, 'confide-free-local-ai-trial-upgrade'));
  });
});
