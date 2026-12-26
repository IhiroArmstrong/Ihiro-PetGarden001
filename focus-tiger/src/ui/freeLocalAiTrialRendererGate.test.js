/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Directed tests for the renderer-side free Local AI trial gate (Thought Drop + Reflection)
 * after an explicit opt-in.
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

function trialState(used, optedIn) {
  return JSON.stringify({ used, optedIn });
}

import {
  freeLocalAiTrialRendererGenerateAllowed,
  freeLocalAiTrialRendererOptedIn
} from '../core/freeLocalAiTrialRendererGate.js';
import { reflectionCompanionGenerateAllowed } from '../core/reflectionCompanionValidation.js';
import { TigerReflectionMoment } from './TigerReflectionMoment.js';
import { setLocale, getLocale } from '../locales/i18n.js';

const tick = async (n = 12) => {
  for (let i = 0; i < n; i += 1) await new Promise((r) => setImmediate(r));
};

function grantConsent(storage) {
  storage.setItem(
    'focus-tiger.confide-consent.v1',
    JSON.stringify({
      consentVersion: 'confide_consent_v1',
      item1Accepted: true,
      item2Accepted: true,
      ageConfirmed: true,
      locale: 'en'
    })
  );
}

const OPEN_LINE = 'the kettle clicked twice and the afternoon felt oddly blue';

describe('freeLocalAiTrialRendererGate helper', () => {
  it('allows only explicit opt-in with trials left; never throws', () => {
    const mk = (v) => memStorage(v === undefined ? {} : { [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: v });
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(mk()), false);
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(mk(trialState(0, false))), false);
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(mk(trialState(2, false))), false);
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(mk(trialState(0, true))), true);
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(mk(trialState(2, true))), true);
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(mk(trialState(3, true))), false);
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(mk('{oops')), false);
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(throwingStorage()), false);
    assert.equal(freeLocalAiTrialRendererGenerateAllowed(null), false);
    assert.equal(freeLocalAiTrialRendererOptedIn(mk(trialState(3, true))), true);
    assert.equal(freeLocalAiTrialRendererOptedIn(mk(trialState(0, false))), false);
  });

  it('is read-only: checking the gate never writes storage', () => {
    const s = memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: trialState(1, true) });
    freeLocalAiTrialRendererGenerateAllowed(s);
    freeLocalAiTrialRendererOptedIn(s);
    assert.equal(s.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY), trialState(1, true));
  });
});

describe('Thought Drop renderer trial gate', () => {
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

  async function withCard(setup, body, companionOpts = {}) {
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
    const downloadState = companionOpts.downloadState ?? 'idle';
    const companion = {
      calls,
      startDownload: async () => {
        calls.startDownload += 1;
        return { state: 'downloading' };
      },
      getDownloadStatus: async () => ({
        state: calls.startDownload ? 'downloading' : downloadState
      }),
      onDownloadStatus: () => () => {},
      ensureReady: async () => {
        calls.ensureReady += 1;
        return { ok: true };
      },
      generate: async () => {
        calls.generate += 1;
        if (typeof companionOpts.onGenerate === 'function') {
          return companionOpts.onGenerate(storage, calls.generate);
        }
        return { ok: false, reason: 'stub' };
      },
      scoreSemanticCrisis: async () => ({ embeddingOk: true, score: 0 }),
      onStatus: () => () => {},
      getStatus: async () => ({ phase: companionOpts.phase ?? 'idle' })
    };
    try {
      setup(storage);
      const ui = new ConfideToYinUI(mountRoot);
      ui.bindDesktopCompanion(companion);
      ui.open({ fromHomeV2RightRail: true });
      await tick();
      await body({ ui, companion, storage, mountRoot });
    } finally {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
      globalThis.localStorage = prevStorage;
      globalThis.setTimeout = prevTimeout;
    }
  }

  async function send(ui, text = OPEN_LINE) {
    ui.inputEl.value = text;
    ui._onSend();
    await tick(24);
  }

  it('free user before clicking trial: opening and sending never load, download or generate', async () => {
    await withCard((s) => grantConsent(s), async ({ ui, companion, storage }) => {
      assert.equal(companion.calls.ensureReady, 0);
      assert.equal(companion.calls.startDownload, 0);
      assert.equal(ui._generateLayerOpen, false);
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui);
      assert.equal(companion.calls.generate, 0);
      assert.equal(companion.calls.ensureReady, 0);
      assert.equal(storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY), null);
    });
  });

  it('free user with trials left but no opt-in stays on fixed lines', async () => {
    await withCard((s) => {
      grantConsent(s);
      s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, trialState(1, false));
    }, async ({ ui, companion }) => {
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui);
      assert.equal(companion.calls.generate, 0);
      assert.equal(ui._generateLayerOpen, false);
    });
  });

  it('clicking trial opens the generate layer without a second model call, and sending reaches generate', async () => {
    await withCard((s) => grantConsent(s), async ({ ui, companion, mountRoot }) => {
      byTestId(mountRoot, 'confide-free-local-ai-trial-opt-in').click();
      await tick();
      assert.equal(companion.calls.startDownload, 1);
      // The click itself is the only model action; the layer sync adds no ensureReady.
      assert.equal(companion.calls.ensureReady, 0);
      assert.equal(ui._generateLayerOpen, true);
      assert.equal(ui.localAiToggleWrap.hidden, true, 'Local AI switch stays paid-only');
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui);
      assert.equal(companion.calls.generate, 1);
    });
  });

  it('opted-in trial reopening: model not cached means no ensureReady (no silent download)', async () => {
    await withCard((s) => {
      grantConsent(s);
      s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, trialState(1, true));
    }, async ({ ui, companion }) => {
      assert.equal(ui._generateLayerOpen, true);
      assert.equal(companion.calls.ensureReady, 0);
      assert.equal(companion.calls.startDownload, 0);
    }, { downloadState: 'downloading', phase: 'idle' });
  });

  it('opted-in trial reopening: fully cached model is warmed via ensureReady', async () => {
    await withCard((s) => {
      grantConsent(s);
      s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, trialState(1, true));
    }, async ({ ui, companion }) => {
      assert.equal(ui._generateLayerOpen, true);
      assert.equal(companion.calls.ensureReady, 1);
    }, { downloadState: 'ready', phase: 'idle' });
  });

  it('opted-in trial with model ready generates, and the 3rd reply flips the strip to exhausted', async () => {
    await withCard((s) => {
      grantConsent(s);
      s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, trialState(2, true));
    }, async ({ ui, companion, storage, mountRoot }) => {
      assert.ok(allText(mountRoot).includes('1/3'));
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui);
      assert.equal(companion.calls.generate, 1);
      assert.equal(JSON.parse(storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY)).used, 3);
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'exhausted');
      assert.ok(allText(mountRoot).includes('Samatia Pro'));
      // Turn 4: back to fixed companion lines, no generate.
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui, 'rain on the window made the room feel slower than usual');
      assert.equal(companion.calls.generate, 1);
      ui._syncGenerateLayerForViewport();
      assert.equal(ui._generateLayerOpen, false);
    }, {
      phase: 'ready',
      downloadState: 'ready',
      onGenerate: (storage) => {
        const cur = JSON.parse(storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY));
        storage.setItem(
          FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
          JSON.stringify({ used: cur.used + 1, optedIn: true })
        );
        return { ok: false, reason: 'stub' };
      }
    });
  });

  it('exhausted trial (used 3) falls back to fixed lines and shows gentle upgrade', async () => {
    await withCard((s) => {
      grantConsent(s);
      s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, trialState(3, true));
    }, async ({ ui, companion, mountRoot }) => {
      assert.equal(ui._generateLayerOpen, false);
      assert.equal(companion.calls.ensureReady, 0);
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'exhausted');
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui);
      assert.equal(companion.calls.generate, 0);
      assert.ok(allText(mountRoot).includes('Samatia Pro'));
    }, { phase: 'ready', downloadState: 'ready' });
  });

  it('paid user generates normally and never consumes or sees the trial', async () => {
    await withCard((s) => {
      grantConsent(s);
      grantPro(s);
    }, async ({ ui, companion, storage }) => {
      assert.ok(companion.calls.ensureReady >= 1);
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui);
      assert.ok(companion.calls.generate >= 1);
      assert.equal(storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY), null);
      assert.equal(ui._freeLocalAiTrialNotice.getMode(), 'hidden');
      assert.equal(ui._freeLocalAiTrialGenerateAllowed(), false);
    });
  });
  it('crisis line never generates for an opted-in trial user', async () => {
    await withCard((s) => {
      grantConsent(s);
      s.setItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, trialState(0, true));
    }, async ({ ui, companion }) => {
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui, "I don't want to live");
      assert.equal(companion.calls.generate, 0);
    }, { phase: 'ready', downloadState: 'ready' });
  });

});

describe('Reflection renderer trial gate', () => {
  const ADDON_KEY = 'focus-tiger.companion-entitlement.v1';

  function installEnv({ paid = false, companion = null, trialState = null } = {}) {
    const init = {};
    if (paid) {
      init[ADDON_KEY] = JSON.stringify({
        active: true,
        itemId: 'companion.addon.lifetime',
        via: 'mock'
      });
    }
    if (trialState) init[FREE_LOCAL_AI_TRIAL_STORAGE_KEY] = trialState;
    const storage = memStorage(init);
    globalThis.localStorage = storage;
    globalThis.location = { search: '?product=1' };
    globalThis.innerWidth = 1440;
    if (companion) globalThis.desktopShell = { isDesktop: true, companion };
    else delete globalThis.desktopShell;
    return storage;
  }

  function makeInstance(answers = { notice: 'A quiet morning', emotion: 'Calm', nextFocus: 'Tea' }) {
    const inst = Object.create(TigerReflectionMoment.prototype);
    inst._reflectionCompanionBusy = false;
    inst._reflectionCompanionSettled = false;
    inst.flow = { hasAnyAnswer: () => true, getResult: () => answers };
    inst.shown = [];
    inst.noticeCalls = [];
    inst._syncReflectionCompanionOffer = function () {};
    inst._showReflectionCompanionObservation = function (resolved) {
      this.shown.push({ ...resolved });
      this._reflectionCompanionSettled = true;
    };
    inst._freeLocalAiTrialNotice = {
      refresh() {
        inst.noticeCalls.push('refresh');
      },
      noteResult(r) {
        inst.noticeCalls.push(['noteResult', r]);
      }
    };
    return inst;
  }

  function makeBridge({ phase = 'idle', downloadState = 'ready', generateResult } = {}) {
    const calls = [];
    const state = { phase };
    return {
      calls,
      async getStatus() {
        calls.push('getStatus');
        return { ...state };
      },
      async getDownloadStatus() {
        calls.push('getDownloadStatus');
        return { state: downloadState };
      },
      async ensureReady() {
        calls.push('ensureReady');
        state.phase = 'ready';
        return { ok: true };
      },
      async generate() {
        calls.push('generate');
        return generateResult ?? { ok: true, gateVersion: 'g1', text: 'Tea is cooling.' };
      }
    };
  }

  async function withNoticeSpy(fn) {
    const prevDoc = globalThis.document;
    // showFreeUserPaidFeatureNotice needs a document; count creations instead.
    const created = [];
    globalThis.document = {
      getElementById: () => null,
      createElement: (tag) => {
        created.push(tag);
        return makeDoc().createElement(tag);
      },
      body: makeDoc().body,
      head: makeDoc().head,
      addEventListener() {},
      removeEventListener() {}
    };
    try {
      await fn(created);
    } finally {
      globalThis.document = prevDoc;
    }
  }

  it('gate: free + opted in + trials left allows en/ja only; exhausted or not opted in denies', () => {
    const prev = globalThis.localStorage;
    try {
      globalThis.localStorage = memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: trialState(0, true) });
      assert.equal(reflectionCompanionGenerateAllowed({ locale: 'en' }), true);
      assert.equal(reflectionCompanionGenerateAllowed({ locale: 'ja' }), true);
      assert.equal(reflectionCompanionGenerateAllowed({ locale: 'zh' }), false);
      globalThis.localStorage = memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: trialState(3, true) });
      assert.equal(reflectionCompanionGenerateAllowed({ locale: 'en' }), false);
      globalThis.localStorage = memStorage({ [FREE_LOCAL_AI_TRIAL_STORAGE_KEY]: trialState(0, false) });
      assert.equal(reflectionCompanionGenerateAllowed({ locale: 'en' }), false);
    } finally {
      globalThis.localStorage = prev;
    }
  });

  it('free before clicking trial: invite keeps fixed line, bridge untouched', async () => {
    const bridge = makeBridge();
    installEnv({ companion: bridge });
    const inst = makeInstance();
    await inst._onReflectionCompanionInvite();
    assert.deepEqual(bridge.calls, []);
    assert.equal(inst.shown[0].source, 'corpus_fallback');
  });

  it('free opted-in with cached model: ensureReady then generate, no blocking paid notice', async () => {
    const bridge = makeBridge({ phase: 'idle', downloadState: 'ready' });
    installEnv({ companion: bridge, trialState: trialState(1, true) });
    const inst = makeInstance();
    await withNoticeSpy(async (created) => {
      await inst._onReflectionCompanionInvite();
      assert.equal(created.length, 0, 'no blocking notice element created');
    });
    assert.ok(bridge.calls.includes('ensureReady'));
    assert.ok(bridge.calls.includes('generate'));
    assert.equal(inst.shown[0].source, 'generate');
    assert.ok(inst.noticeCalls.includes('refresh'));
  });

  it('free opted-in but model not cached: no ensureReady, no generate, fixed line', async () => {
    const bridge = makeBridge({ phase: 'idle', downloadState: 'idle' });
    installEnv({ companion: bridge, trialState: trialState(0, true) });
    const inst = makeInstance();
    await inst._onReflectionCompanionInvite();
    assert.equal(bridge.calls.includes('ensureReady'), false);
    assert.equal(bridge.calls.includes('generate'), false);
    assert.equal(inst.shown[0].source, 'corpus_fallback');
  });

  it('exhausted trial: fixed line, no bridge calls, gentle strip instead of blocking notice', async () => {
    const bridge = makeBridge({ phase: 'ready' });
    installEnv({ companion: bridge, trialState: trialState(3, true) });
    const inst = makeInstance();
    await withNoticeSpy(async (created) => {
      await inst._onReflectionCompanionInvite();
      assert.equal(created.length, 0);
    });
    assert.deepEqual(bridge.calls, []);
    assert.equal(inst.shown[0].source, 'corpus_fallback');
    assert.ok(inst.noticeCalls.includes('refresh'));
  });

  it('trial generate reply carrying trialExhausted is noted on the strip', async () => {
    const bridge = makeBridge({
      phase: 'ready',
      generateResult: { ok: false, trialExhausted: true }
    });
    installEnv({ companion: bridge, trialState: trialState(2, true) });
    const inst = makeInstance();
    await inst._onReflectionCompanionInvite();
    assert.equal(inst._freeLocalAiTrialExhaustedSeen, true);
    assert.ok(inst.noticeCalls.some((c) => Array.isArray(c) && c[0] === 'noteResult'));
  });

  it('crisis answer never generates for an opted-in trial user', async () => {
    const bridge = makeBridge({ phase: 'ready' });
    installEnv({ companion: bridge, trialState: trialState(0, true) });
    const inst = makeInstance({ notice: 'fine', emotion: 'ok', nextFocus: "I don't want to live" });
    await inst._onReflectionCompanionInvite();
    assert.deepEqual(bridge.calls, []);
    assert.equal(inst.shown[0].source, 'corpus_safety');
  });

  it('non-en/ja locale stays gated for an opted-in trial user', async () => {
    const bridge = makeBridge({ phase: 'ready' });
    installEnv({ companion: bridge, trialState: trialState(0, true) });
    const prevLocale = getLocale();
    try {
      setLocale('zh');
      if (getLocale() === 'zh') {
        const inst = makeInstance();
        await inst._onReflectionCompanionInvite();
        assert.equal(bridge.calls.includes('generate'), false);
      } else {
        assert.equal(reflectionCompanionGenerateAllowed({ locale: 'zh' }), false);
      }
    } finally {
      setLocale(prevLocale);
    }
  });

  it('paid user still generates and never touches trial storage', async () => {
    const bridge = makeBridge({ phase: 'ready' });
    const storage = installEnv({ paid: true, companion: bridge });
    const inst = makeInstance();
    await inst._onReflectionCompanionInvite();
    assert.ok(bridge.calls.includes('generate'));
    assert.equal(storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY), null);
  });
});
