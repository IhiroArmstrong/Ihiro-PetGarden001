/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Behavioral lock for PO 2026-12-21 10:43: free users may not use Local AI.
 * Drives the real ConfideToYinUI against a minimal DOM harness.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConfideToYinUI } from './ConfideToYinUI.js';
import { FOCUS_TIGER_PRO_PLAN_ID } from '../core/companionEntitlement.js';
import { markCompanionAddonFromPayment } from '../core/companionAddonCheckout.js';
import { applyEntitlementPatch } from '../core/entitlement/entitlementGate.js';


function makeQueuedRafHarness() {
  const previousDocument = globalThis.document;
  const previousSetTimeout = globalThis.setTimeout;
  const previousWindow = globalThis.window;
  const previousRaf = globalThis.requestAnimationFrame;

  const timers = [];
  const rafQueue = [];
  const mockSetTimeout = (fn, ms) => {
    timers.push({ fn, ms });
    return timers.length;
  };
  const mockRaf = (fn) => {
    rafQueue.push(fn);
    return rafQueue.length;
  };

  globalThis.setTimeout = mockSetTimeout;
  globalThis.requestAnimationFrame = mockRaf;
  globalThis.window = {
    setTimeout: mockSetTimeout,
    clearTimeout() {},
    requestAnimationFrame: mockRaf,
    addEventListener() {},
    removeEventListener() {},
    innerWidth: 1280
  };

  const styles = new Map();
  const mountRoot = {
    children: [],
    append(node) {
      this.children.push(node);
    },
    appendChild(node) {
      this.children.push(node);
    }
  };

  const makeEl = (tag) => {
    const classes = new Set();
    const listeners = new Map();
    const attrs = new Map();
    let focusCount = 0;
    let rectCalls = 0;
    const node = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      disabled: false,
      checked: false,
      value: '',
      textContent: '',
      style: {},
      dataset: {},
      children: [],
      get focusCount() {
        return focusCount;
      },
      get rectCalls() {
        return rectCalls;
      },
      classList: {
        add(...names) {
          for (const n of names) classes.add(n);
          node.className = Array.from(classes).join(' ');
        },
        remove(...names) {
          for (const n of names) classes.delete(n);
          node.className = Array.from(classes).join(' ');
        },
        contains(name) {
          return classes.has(name);
        },
        toggle(name, force) {
          if (force === true) classes.add(name);
          else if (force === false) classes.delete(name);
          else if (classes.has(name)) classes.delete(name);
          else classes.add(name);
          node.className = Array.from(classes).join(' ');
        }
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
      replaceChildren(...nodes) {
        this.children = [...nodes];
      },
      appendChild(child) {
        this.children.push(child);
        return child;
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
        for (const fn of listeners.get('click') || []) fn({ target: node, currentTarget: node });
      },
      focus() {
        focusCount += 1;
      },
      getBoundingClientRect() {
        rectCalls += 1;
        return { top: 0, left: 0, right: 360, bottom: 600, width: 360, height: 600 };
      },
      remove() {}
    };
    return node;
  };

  const doc = {
    head: {
      appendChild(node) {
        styles.set(node.id, node);
      }
    },
    body: {
      classList: {
        add() {},
        remove() {},
        contains() {
          return false;
        },
        toggle() {}
      }
    },
    getElementById: (id) => styles.get(id) || null,
    createElement: (tag) => {
      if (tag === 'style') return { id: '', textContent: '', tagName: 'STYLE' };
      return makeEl(tag);
    },
    addEventListener() {},
    removeEventListener() {}
  };
  globalThis.document = doc;

  return {
    mountRoot,
    timers,
    rafQueue,
    styles,
    restore() {
      globalThis.document = previousDocument;
      globalThis.setTimeout = previousSetTimeout;
      globalThis.window = previousWindow;
      globalThis.requestAnimationFrame = previousRaf;
    }
  };
}

function memStorage() {
  const map = {};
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

function makeCompanion() {
  const calls = { ensureReady: 0, generate: 0, classifyReadTool: 0 };
  return {
    calls,
    ensureReady: async () => {
      calls.ensureReady += 1;
      return { ok: true };
    },
    generate: async () => {
      calls.generate += 1;
      return { ok: false, reason: 'stub' };
    },
    classifyReadTool: async () => {
      calls.classifyReadTool += 1;
      return { ok: false, reason: 'stub' };
    },
    scoreSemanticCrisis: async () => ({ embeddingOk: true, score: 0 }),
    onStatus: () => () => {},
    getStatus: async () => ({ phase: 'ready', generateEnabled: true })
  };
}

/**
 * @param {(storage: object) => void} setup
 * @param {(ui: ConfideToYinUI, companion: ReturnType<typeof makeCompanion>) => Promise<void> | void} body
 */
async function withCard(setup, body) {
  const harness = makeQueuedRafHarness();
  const prevStorage = globalThis.localStorage;
  const storage = memStorage();
  globalThis.localStorage = storage;
  try {
    setup(storage);
    const ui = new ConfideToYinUI(harness.mountRoot);
    const companion = makeCompanion();
    ui.bindDesktopCompanion(companion);
    ui.open({ fromHomeV2RightRail: true });
    await body(ui, companion);
  } finally {
    globalThis.localStorage = prevStorage;
    harness.restore();
  }
}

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

async function send(ui, text) {
  ui.inputEl.value = text;
  ui._onSend();
  for (let i = 0; i < 20; i += 1) await new Promise((r) => setImmediate(r));
}

const OPEN_LINE = 'the kettle clicked twice and the afternoon felt oddly blue';
// Read-hybrid paraphrases; KB retrieval is switched off in these cases because
// the product-knowledge path otherwise runs first and skips read-hybrid.
const MEMORY_ASK = '列出你记得的';

async function withKbRetrievalOff(fn) {
  const prev = process.env.FT_CONFIDE_KB_RETRIEVAL;
  process.env.FT_CONFIDE_KB_RETRIEVAL = 'off';
  try {
    await fn();
  } finally {
    if (prev === undefined) delete process.env.FT_CONFIDE_KB_RETRIEVAL;
    else process.env.FT_CONFIDE_KB_RETRIEVAL = prev;
  }
}

describe('ConfideToYinUI Local AI paid gate (behavioral)', () => {
  it('free user: opening the card does not load the model and hides the Local AI switch', async () => {
    await withCard(() => {}, (ui, companion) => {
      assert.equal(companion.calls.ensureReady, 0);
      assert.equal(ui._generateLayerOpen, false);
      assert.equal(ui.localAiToggleWrap.hidden, true);
      assert.equal(ui._localAiPaidEntitled(), false);
    });
  });

  it('Pro user: opening the card loads the model and shows the Local AI switch', async () => {
    await withCard(grantPro, (ui, companion) => {
      assert.equal(ui._localAiPaidEntitled(), true);
      assert.ok(companion.calls.ensureReady >= 1);
      assert.equal(ui._generateLayerOpen, true);
      assert.equal(ui.localAiToggleWrap.hidden, false);
    });
  });

  it('lifetime add-on user: opening the card loads the model and shows the Local AI switch', async () => {
    await withCard((s) => markCompanionAddonFromPayment(s), (ui, companion) => {
      assert.equal(ui._localAiPaidEntitled(), true);
      assert.ok(companion.calls.ensureReady >= 1);
      assert.equal(ui.localAiToggleWrap.hidden, false);
    });
  });

  it('free user: sending does not generate and does not run read-hybrid classify', async () => {
    await withKbRetrievalOff(() => withCard(grantConsent, async (ui, companion) => {
      await send(ui, OPEN_LINE);
      await send(ui, MEMORY_ASK);
      assert.equal(companion.calls.generate, 0);
      assert.equal(companion.calls.classifyReadTool, 0);
      assert.equal(companion.calls.ensureReady, 0);
    }));
  });

  it('Pro user with switch on: sending reaches Local AI generate', async () => {
    await withCard((s) => {
      grantConsent(s);
      grantPro(s);
    }, async (ui, companion) => {
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui, OPEN_LINE);
      assert.ok(companion.calls.generate >= 1, 'Pro generates');
    });
  });

  it('lifetime add-on user with switch on: sending reaches Local AI generate', async () => {
    await withCard((s) => {
      grantConsent(s);
      markCompanionAddonFromPayment(s);
    }, async (ui, companion) => {
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui, OPEN_LINE);
      assert.ok(companion.calls.generate >= 1, 'lifetime add-on generates');
    });
  });

  it('Pro user with "Local AI replies" switch off: no generate and no read-hybrid classify', async () => {
    await withCard((s) => {
      grantConsent(s);
      grantPro(s);
      s.setItem('focus-tiger.thought-drop-local-ai-replies.v1', '0');
    }, async (ui, companion) => withKbRetrievalOff(async () => {
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui, OPEN_LINE);
      await send(ui, MEMORY_ASK);
      assert.equal(companion.calls.generate, 0);
      assert.equal(companion.calls.classifyReadTool, 0);
    }));
  });

  it('Pro user with switch on: memory ask reaches read-hybrid classify', async () => {
    await withCard((s) => {
      grantConsent(s);
      grantPro(s);
    }, async (ui, companion) => withKbRetrievalOff(async () => {
      ui._companionStatus = { phase: 'ready', generateEnabled: true };
      await send(ui, MEMORY_ASK);
      assert.ok(companion.calls.classifyReadTool >= 1, 'paid + switch on classifies');
    }));
  });
});
