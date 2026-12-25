/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pack 1B: LocalModelDownloadStatusBanner mounted inside ConfideToYinUI.
 * Locks: visible while downloading / paused / failed, zero space when idle or
 * ready, opening Confide never starts a download, web (no bridge) fallback,
 * cleanup on close / destroy / reopen, and locale refresh.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ConfideToYinUI,
  confideLocalModelBannerShouldShow
} from './ConfideToYinUI.js';
import { getLocale, setLocale } from '../locales/i18n.js';

function makeHarness() {
  const previousDocument = globalThis.document;
  const previousWindow = globalThis.window;
  const previousStorage = globalThis.localStorage;

  const styles = new Map();
  const makeEl = (tag) => {
    const attrs = new Map();
    const listeners = new Map();
    const node = {
      tagName: String(tag).toUpperCase(),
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
      parentNode: null,
      classList: {
        add() {},
        remove() {},
        contains() {
          return false;
        },
        toggle() {}
      },
      append(...nodes) {
        for (const n of nodes) {
          if (n && typeof n === 'object') n.parentNode = node;
          node.children.push(n);
        }
      },
      appendChild(child) {
        if (child && typeof child === 'object') child.parentNode = node;
        node.children.push(child);
        return child;
      },
      replaceChildren(...nodes) {
        for (const c of node.children) if (c && typeof c === 'object') c.parentNode = null;
        node.children = [];
        node.append(...nodes);
      },
      removeChild(child) {
        const i = node.children.indexOf(child);
        if (i >= 0) node.children.splice(i, 1);
        if (child && typeof child === 'object') child.parentNode = null;
        return child;
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.has(k) ? attrs.get(k) : null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const list = listeners.get(type) || [];
        const i = list.indexOf(fn);
        if (i >= 0) list.splice(i, 1);
      },
      click() {
        for (const fn of [...(listeners.get('click') || [])]) fn({ target: node });
      },
      focus() {},
      getBoundingClientRect() {
        return { top: 0, left: 0, right: 360, bottom: 600, width: 360, height: 600 };
      },
      remove() {
        const p = node.parentNode;
        if (p && Array.isArray(p.children)) p.removeChild(node);
      }
    };
    return node;
  };

  const mountRoot = makeEl('div');
  globalThis.document = {
    head: {
      children: [],
      appendChild(n) {
        styles.set(n.id, n);
        this.children.push(n);
      }
    },
    body: makeEl('body'),
    getElementById: (id) => styles.get(id) || null,
    createElement: (tag) =>
      tag === 'style' ? { id: '', textContent: '', tagName: 'STYLE' } : makeEl(tag),
    addEventListener() {},
    removeEventListener() {}
  };
  globalThis.window = {
    setTimeout: (fn) => 0,
    clearTimeout() {},
    requestAnimationFrame: () => 0,
    addEventListener() {},
    removeEventListener() {},
    innerWidth: 1440
  };
  const map = {};
  globalThis.localStorage = {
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

  return {
    mountRoot,
    restore() {
      globalThis.document = previousDocument;
      globalThis.window = previousWindow;
      globalThis.localStorage = previousStorage;
    }
  };
}

function findByTestId(node, testId) {
  if (!node || typeof node !== 'object') return null;
  if (node.dataset?.testid === testId || node.getAttribute?.('data-testid') === testId) {
    return node;
  }
  for (const child of node.children || []) {
    const hit = findByTestId(child, testId);
    if (hit) return hit;
  }
  return null;
}

function makeDownloadCompanion(initialState, { reject = false } = {}) {
  const calls = {
    getDownloadStatus: 0,
    startDownload: 0,
    pauseDownload: 0,
    resumeDownload: 0,
    ensureReady: 0,
    subscribe: 0,
    unsubscribe: 0
  };
  const listeners = new Set();
  let state = initialState;
  const companion = {
    calls,
    listeners,
    emit(next) {
      state = next;
      for (const fn of [...listeners]) fn({ state });
    },
    ensureReady: async () => {
      calls.ensureReady += 1;
      return { ok: true };
    },
    onStatus: () => () => {},
    getStatus: async () => ({ phase: 'ready', generateEnabled: true }),
    getDownloadStatus: async () => {
      calls.getDownloadStatus += 1;
      if (reject) throw new Error('ipc_unavailable');
      return { state, downloadedBytes: 100, totalBytes: 1000, percent: 10 };
    },
    onDownloadStatus: (cb) => {
      calls.subscribe += 1;
      listeners.add(cb);
      return () => {
        calls.unsubscribe += 1;
        listeners.delete(cb);
      };
    },
    startDownload: async () => {
      calls.startDownload += 1;
      return { state: 'downloading' };
    },
    pauseDownload: async () => {
      calls.pauseDownload += 1;
      return { state: 'paused' };
    },
    resumeDownload: async () => {
      calls.resumeDownload += 1;
      return { state: 'downloading' };
    }
  };
  return companion;
}

const flush = () => new Promise((r) => setImmediate(r));

async function withConfide(companion, body) {
  const h = makeHarness();
  try {
    const ui = new ConfideToYinUI(h.mountRoot, {});
    if (companion !== undefined) ui.bindDesktopCompanion(companion);
    await body(ui, h);
  } finally {
    h.restore();
  }
}

function slotOf(ui) {
  return ui._localModelBannerSlot;
}

describe('ConfideToYinUI local model download banner (Pack 1B)', () => {
  it('shows the inline banner for downloading, paused and failed states', async () => {
    for (const state of ['downloading', 'paused', 'error', 'insufficient_space']) {
      const companion = makeDownloadCompanion(state);
      await withConfide(companion, async (ui) => {
        ui.open({ fromHomeV2RightRail: true });
        await flush();
        await flush();
        const slot = slotOf(ui);
        assert.equal(slot.hidden, false, state);
        const banner = findByTestId(slot, 'local-model-download-banner');
        assert.ok(banner, `banner mounted for ${state}`);
        assert.equal(banner.getAttribute('data-state'), state);
        assert.ok(ui.bodyEl.children.includes(slot), 'slot lives inside Confide body');
        ui.destroy();
      });
    }
  });

  it('takes no space when the download has not started or is ready', async () => {
    for (const state of ['idle', 'ready']) {
      const companion = makeDownloadCompanion(state);
      await withConfide(companion, async (ui) => {
        assert.equal(slotOf(ui).hidden, true, 'hidden before open');
        ui.open({ fromHomeV2RightRail: true });
        await flush();
        await flush();
        assert.equal(slotOf(ui).hidden, true, state);
        ui.destroy();
      });
    }
    assert.equal(confideLocalModelBannerShouldShow({ state: 'idle' }), false);
    assert.equal(confideLocalModelBannerShouldShow({ state: 'ready' }), false);
    assert.equal(confideLocalModelBannerShouldShow(null), false);
    assert.equal(confideLocalModelBannerShouldShow({ state: 'downloading' }), true);
  });

  it('follows pushed status changes and collapses when the download finishes', async () => {
    const companion = makeDownloadCompanion('idle');
    await withConfide(companion, async (ui) => {
      ui.open({ fromHomeV2RightRail: true });
      await flush();
      await flush();
      assert.equal(slotOf(ui).hidden, true);
      companion.emit('downloading');
      assert.equal(slotOf(ui).hidden, false);
      companion.emit('paused');
      assert.equal(slotOf(ui).hidden, false);
      companion.emit('ready');
      assert.equal(slotOf(ui).hidden, true);
      ui.destroy();
    });
  });

  it('never starts a download just by opening Confide', async () => {
    for (const state of ['idle', 'paused', 'downloading', 'error']) {
      const companion = makeDownloadCompanion(state);
      await withConfide(companion, async (ui) => {
        ui.open({ fromHomeV2RightRail: true });
        await flush();
        await flush();
        assert.equal(companion.calls.startDownload, 0, state);
        assert.equal(companion.calls.resumeDownload, 0, state);
        assert.ok(companion.calls.getDownloadStatus >= 1, 'status read only');
        ui.destroy();
      });
    }
  });

  it('pause and resume reach the bridge only after an explicit click', async () => {
    const companion = makeDownloadCompanion('downloading');
    await withConfide(companion, async (ui) => {
      ui.open({ fromHomeV2RightRail: true });
      await flush();
      await flush();
      const pause = findByTestId(slotOf(ui), 'local-model-download-pause');
      assert.ok(pause);
      assert.equal(companion.calls.pauseDownload, 0);
      pause.click();
      await flush();
      await flush();
      assert.equal(companion.calls.pauseDownload, 1);
      assert.equal(slotOf(ui).hidden, false);
      const resume = findByTestId(slotOf(ui), 'local-model-download-resume');
      assert.ok(resume);
      resume.click();
      await flush();
      await flush();
      assert.equal(companion.calls.resumeDownload, 1);
      assert.equal(companion.calls.startDownload, 0);
      ui.destroy();
    });
  });

  it('degrades cleanly on web (no desktop bridge) and on a bridge without download APIs', async () => {
    await withConfide(undefined, async (ui) => {
      ui.open({ fromHomeV2RightRail: true });
      await flush();
      assert.equal(slotOf(ui).hidden, true);
      assert.equal(slotOf(ui).children.length, 0);
      assert.equal(ui._localModelBanner, null);
      ui.close();
      ui.destroy();
    });
    const legacy = {
      ensureReady: async () => ({ ok: true }),
      onStatus: () => () => {},
      getStatus: async () => ({ phase: 'ready' })
    };
    await withConfide(legacy, async (ui) => {
      ui.open({ fromHomeV2RightRail: true });
      await flush();
      assert.equal(slotOf(ui).hidden, true);
      assert.equal(ui._localModelBanner, null);
      ui.destroy();
    });
  });

  it('keeps the slot collapsed when the status read rejects', async () => {
    const companion = makeDownloadCompanion('downloading', { reject: true });
    await withConfide(companion, async (ui) => {
      ui.open({ fromHomeV2RightRail: true });
      await flush();
      await flush();
      assert.equal(slotOf(ui).hidden, true);
      ui.destroy();
    });
  });

  it('cleans up subscription and banner on close, and remounts once on reopen', async () => {
    const companion = makeDownloadCompanion('downloading');
    await withConfide(companion, async (ui) => {
      ui.open({ fromHomeV2RightRail: true });
      await flush();
      await flush();
      assert.equal(companion.calls.subscribe, 1);
      assert.equal(slotOf(ui).hidden, false);

      ui.close();
      assert.equal(companion.calls.unsubscribe, 1);
      assert.equal(companion.listeners.size, 0);
      assert.equal(ui._localModelBanner, null);
      assert.equal(slotOf(ui).hidden, true);
      assert.equal(slotOf(ui).children.length, 0);
      companion.emit('downloading');
      assert.equal(slotOf(ui).hidden, true, 'late push after close stays hidden');

      ui.open({ fromHomeV2RightRail: true });
      await flush();
      await flush();
      assert.equal(companion.calls.subscribe, 2);
      assert.equal(companion.listeners.size, 1);
      assert.equal(slotOf(ui).children.length, 1, 'no duplicate banner');
      assert.equal(slotOf(ui).hidden, false);

      ui.destroy();
      assert.equal(companion.listeners.size, 0);
      assert.equal(ui._localModelBanner, null);
    });
  });

  it('ignores a status read that resolves after close', async () => {
    const companion = makeDownloadCompanion('downloading');
    let resolveStatus;
    companion.getDownloadStatus = () =>
      new Promise((r) => {
        resolveStatus = r;
      });
    await withConfide(companion, async (ui) => {
      ui.open({ fromHomeV2RightRail: true });
      ui.close();
      resolveStatus({ state: 'downloading' });
      await flush();
      await flush();
      assert.equal(slotOf(ui).hidden, true);
      ui.destroy();
    });
  });

  it('refreshes banner copy when the locale changes', async () => {
    const previous = getLocale();
    const companion = makeDownloadCompanion('downloading');
    await withConfide(companion, async (ui) => {
      try {
        ui.open({ fromHomeV2RightRail: true });
        await flush();
        await flush();
        const title = findByTestId(slotOf(ui), 'local-model-download-title');
        const before = title.textContent;
        setLocale('ja', { persist: false });
        ui._applyCopy();
        const after = title.textContent;
        if (getLocale() === 'ja') {
          assert.notEqual(after, before);
          assert.match(after, /[\u3040-\u30ff\u4e00-\u9fff]/);
        }
        assert.ok(after.length > 0);
      } finally {
        setLocale(previous, { persist: false });
        ui.destroy();
      }
    });
  });
});
