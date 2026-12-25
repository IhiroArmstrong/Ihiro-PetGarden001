/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Settings: LocalModelDownloadStatusBanner mounted in the Privacy sheet
 * (settings surface for on-device AI), under section "1. How AI inference…".
 * Locks: production (non-DEV) mount path, web / no-download-API fallback,
 * no silent download on open, all states incl. idle + ready rendered,
 * clean teardown on close and a single banner on reopen, locale refresh,
 * and the OnboardingHintsUI open / close / dispose wiring.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createSettingsLocalModelDownloadBannerHost,
  settingsLocalModelBridgeCanRead,
  SETTINGS_LOCAL_MODEL_BANNER_SLOT_TESTID
} from './settingsLocalModelDownloadBanner.js';

const here = dirname(fileURLToPath(import.meta.url));
const hintsSrc = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
const hostSrc = readFileSync(join(here, 'settingsLocalModelDownloadBanner.js'), 'utf8');

function makeDoc() {
  const byId = new Map();
  const makeEl = (tag) => {
    const attrs = new Map();
    const listeners = new Map();
    const node = {
      tagName: String(tag).toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      textContent: '',
      style: {},
      dataset: {},
      children: [],
      parentNode: null,
      ownerDocument: null,
      get nextSibling() {
        if (!node.parentNode) return null;
        const i = node.parentNode.children.indexOf(node);
        return node.parentNode.children[i + 1] || null;
      },
      append(...nodes) {
        for (const n of nodes) node.appendChild(n);
      },
      appendChild(child) {
        if (child.parentNode) child.parentNode.removeChild(child);
        child.parentNode = node;
        node.children.push(child);
        if (child.id) byId.set(child.id, child);
        return child;
      },
      insertBefore(child, ref) {
        if (child.parentNode) child.parentNode.removeChild(child);
        const i = ref ? node.children.indexOf(ref) : -1;
        child.parentNode = node;
        if (i >= 0) node.children.splice(i, 0, child);
        else node.children.push(child);
        return child;
      },
      replaceChildren(...nodes) {
        for (const c of node.children) c.parentNode = null;
        node.children = [];
        node.append(...nodes);
      },
      removeChild(child) {
        const i = node.children.indexOf(child);
        if (i >= 0) node.children.splice(i, 1);
        child.parentNode = null;
        return child;
      },
      remove() {
        node.parentNode?.removeChild(node);
      },
      querySelector(sel) {
        const wantId = sel.startsWith('#') ? sel.slice(1) : null;
        const walk = (n) => {
          for (const c of n.children) {
            if (wantId && c.id === wantId) return c;
            const hit = walk(c);
            if (hit) return hit;
          }
          return null;
        };
        return walk(node);
      },
      querySelectorAll(sel) {
        const out = [];
        const testid = /\[data-testid="([^"]+)"\]/.exec(sel)?.[1];
        const walk = (n) => {
          for (const c of n.children) {
            if (testid && c.getAttribute('data-testid') === testid) out.push(c);
            walk(c);
          }
        };
        walk(node);
        return out;
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') {
          node.id = String(v);
          byId.set(node.id, node);
        }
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
        for (const fn of [...(listeners.get('click') || [])]) fn({ type: 'click' });
      },
      listenerCount(type) {
        return (listeners.get(type) || []).length;
      }
    };
    return node;
  };
  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (tag) => {
      const el = makeEl(tag);
      el.ownerDocument = doc;
      return el;
    },
    getElementById: (id) => byId.get(id) || null
  };
  doc.head.ownerDocument = doc;
  doc.body.ownerDocument = doc;
  return doc;
}

/** Privacy sheet body shaped like OnboardingHintsUI._ensurePrivacySheet. */
function makePrivacyBody(doc) {
  const body = doc.createElement('div');
  body.className = 'onboarding-privacy-sheet__body';
  const intro = doc.createElement('p');
  body.appendChild(intro);
  for (const id of ['ai', 'confide-consent', 'storage']) {
    const h = doc.createElement('h3');
    h.id = id;
    body.appendChild(h);
    body.appendChild(doc.createElement('p'));
  }
  doc.body.appendChild(body);
  return body;
}

function makeBridge(initial = { state: 'idle' }) {
  const calls = { get: 0, start: 0, pause: 0, resume: 0, sub: 0, unsub: 0 };
  const subs = new Set();
  let snap = initial;
  return {
    calls,
    subs,
    push(next) {
      snap = next;
      for (const cb of subs) cb(next);
    },
    bridge: {
      getDownloadStatus: async () => {
        calls.get += 1;
        return snap;
      },
      onDownloadStatus: (cb) => {
        calls.sub += 1;
        subs.add(cb);
        return () => {
          calls.unsub += 1;
          subs.delete(cb);
        };
      },
      startDownload: async () => {
        calls.start += 1;
        return { state: 'checking_disk' };
      },
      pauseDownload: async () => {
        calls.pause += 1;
        return { state: 'paused' };
      },
      resumeDownload: async () => {
        calls.resume += 1;
        return { state: 'downloading' };
      }
    }
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function bannersIn(body) {
  return body.querySelectorAll('[data-testid="local-model-download-banner"]');
}

function setup(initial, locale = 'en') {
  const doc = makeDoc();
  const body = makePrivacyBody(doc);
  const b = makeBridge(initial);
  let loc = locale;
  const host = createSettingsLocalModelDownloadBannerHost({
    body,
    doc,
    getBridge: () => b.bridge,
    getLocale: () => loc
  });
  return { doc, body, host, ...b, setLocale: (l) => (loc = l) };
}

describe('settings · local Gemma download banner host', () => {
  it('mounts under the on-device AI section on open (production path) and reads status only', async () => {
    const s = setup({ state: 'idle' });
    s.host.open();
    await flush();
    const slot = s.host.getSlot();
    assert.ok(slot, 'slot created');
    assert.equal(slot.dataset.testid, SETTINGS_LOCAL_MODEL_BANNER_SLOT_TESTID);
    const ai = s.body.querySelector('#ai');
    assert.equal(s.body.children.indexOf(slot), s.body.children.indexOf(ai) + 2);
    assert.equal(slot.hidden, false);
    assert.equal(bannersIn(s.body).length, 1);
    assert.equal(s.calls.get, 1);
    assert.equal(s.calls.sub, 1);
    assert.equal(s.calls.start, 0, 'opening settings never starts the download');
    assert.equal(s.calls.resume, 0);
  });

  it('shows idle with an explicit Start button; Start only runs on click', async () => {
    const s = setup({ state: 'idle' });
    s.host.open();
    await flush();
    const banner = s.host.getBanner().element;
    assert.equal(banner.getAttribute('data-state'), 'idle');
    const btn = banner.children[0].children[1];
    assert.equal(btn.getAttribute('data-testid'), 'local-model-download-start');
    assert.equal(s.calls.start, 0);
    btn.click();
    await flush();
    assert.equal(s.calls.start, 1);
  });

  for (const [state, expectAction] of [
    ['checking_disk', null],
    ['downloading', 'local-model-download-pause'],
    ['paused', 'local-model-download-resume'],
    ['verifying', null],
    ['ready', null],
    ['insufficient_space', 'local-model-download-retry'],
    ['error', 'local-model-download-retry']
  ]) {
    it(`renders ${state} state pushed from the bridge`, async () => {
      const s = setup({ state: 'idle' });
      s.host.open();
      await flush();
      s.push({
        state,
        downloadedBytes: 2_000_000_000,
        percent: 47,
        requiredBytes: 5_500_000_000,
        availableBytes: 1_000_000_000
      });
      const banner = s.host.getBanner().element;
      assert.equal(banner.getAttribute('data-state'), state);
      assert.equal(s.host.getSlot().hidden, false, 'settings shows every state');
      const btn = banner.children[0].children[1];
      if (expectAction) {
        assert.equal(btn.hidden, false);
        assert.equal(btn.getAttribute('data-testid'), expectAction);
      } else {
        assert.equal(btn.hidden, true);
      }
      if (state === 'downloading' || state === 'paused') {
        const progress = banner.children[2];
        assert.equal(progress.hidden, false);
        assert.match(progress.children[1].textContent, /47%/);
      }
      assert.equal(s.calls.start, 0);
    });
  }

  it('pause and resume reach the bridge only from the banner button', async () => {
    const s = setup({ state: 'downloading', percent: 10 });
    s.host.open();
    await flush();
    const btn = s.host.getBanner().element.children[0].children[1];
    assert.equal(btn.getAttribute('data-testid'), 'local-model-download-pause');
    btn.click();
    await flush();
    assert.equal(s.calls.pause, 1);
    assert.equal(s.host.getBanner().element.getAttribute('data-state'), 'paused');
    btn.click();
    await flush();
    assert.equal(s.calls.resume, 1);
    assert.equal(s.calls.start, 0);
  });

  it('web fallback: no desktop bridge mounts nothing and creates no slot', () => {
    const doc = makeDoc();
    const body = makePrivacyBody(doc);
    const before = body.children.length;
    const host = createSettingsLocalModelDownloadBannerHost({
      body,
      doc,
      getBridge: () => null
    });
    assert.equal(host.open(), null);
    assert.equal(host.getSlot(), null);
    assert.equal(body.children.length, before);
    host.close();
    host.dispose();
  });

  it('bridge without download API (older desktop shell) mounts nothing', () => {
    assert.equal(settingsLocalModelBridgeCanRead({ generate: () => {} }), false);
    const doc = makeDoc();
    const body = makePrivacyBody(doc);
    const host = createSettingsLocalModelDownloadBannerHost({
      body,
      doc,
      getBridge: () => ({ generate: async () => ({}) })
    });
    assert.equal(host.open(), null);
    assert.equal(bannersIn(body).length, 0);
  });

  it('default bridge lookup is the production desktopShell companion bridge', () => {
    assert.match(hostSrc, /getDesktopCompanionBridge/);
    assert.doesNotMatch(hostSrc, /import\.meta\.env|__DEV__|window\.__/);
  });

  it('close destroys the banner, unsubscribes and hides the slot; reopen mounts one', async () => {
    const s = setup({ state: 'downloading', percent: 20 });
    s.host.open();
    s.host.open(); // idempotent
    await flush();
    assert.equal(bannersIn(s.body).length, 1);
    assert.equal(s.calls.sub, 1);
    s.host.close();
    assert.equal(s.calls.unsub, 1);
    assert.equal(s.host.isMounted(), false);
    assert.equal(s.host.getSlot().hidden, true);
    assert.equal(bannersIn(s.body).length, 0);
    s.host.close(); // safe twice
    // Late push after close does not resurrect the banner.
    s.push({ state: 'paused' });
    assert.equal(bannersIn(s.body).length, 0);
    s.host.open();
    await flush();
    assert.equal(bannersIn(s.body).length, 1);
    assert.equal(s.body.children.filter((c) => c === s.host.getSlot()).length, 1);
    assert.equal(s.host.getSlot().hidden, false);
    s.host.dispose();
    assert.equal(s.calls.unsub, 2);
    assert.equal(s.host.getSlot(), null);
    s.host.open();
    assert.equal(bannersIn(s.body).length, 0, 'disposed host never remounts');
  });

  it('locale refresh updates banner copy', async () => {
    const s = setup({ state: 'downloading', percent: 5 }, 'en');
    s.host.open();
    await flush();
    const title = s.host.getBanner().element.children[0].children[0];
    const en = title.textContent;
    s.setLocale('ja');
    s.host.refreshLocale();
    assert.notEqual(title.textContent, en);
    assert.ok(title.textContent.length > 0);
  });
});

describe('settings · OnboardingHintsUI privacy sheet wiring', () => {
  const method = (name) => {
    const start = hintsSrc.indexOf(`  ${name}(`);
    assert.ok(start >= 0, `${name} exists`);
    const next = hintsSrc.indexOf('\n  _', start + 5);
    const nextPlain = hintsSrc.indexOf('\n  dispose(', start + 5);
    const ends = [next, nextPlain].filter((i) => i > 0);
    return hintsSrc.slice(start, Math.min(...ends));
  };

  it('creates the host on the privacy sheet body', () => {
    assert.match(hintsSrc, /createSettingsLocalModelDownloadBannerHost\(\{\s*body,/);
  });

  it('mounts on both privacy sheet open paths', () => {
    assert.match(method('_openPrivacySheetStandalone'), /_settingsLocalModelBannerHost\?\.open\(\)/);
    assert.match(method('_openPrivacySheetFromPurpose'), /_settingsLocalModelBannerHost\?\.open\(\)/);
  });

  it('tears down on both privacy sheet close paths and on dispose', () => {
    assert.match(method('_closePrivacySheetToPurpose'), /_settingsLocalModelBannerHost\?\.close\(\)/);
    assert.match(method('_hidePrivacySheet'), /_settingsLocalModelBannerHost\?\.close\(\)/);
    assert.match(hintsSrc, /_settingsLocalModelBannerHost\?\.dispose\(\)/);
  });

  it('refreshes banner locale with the privacy sheet copy', () => {
    assert.match(method('_refreshPrivacySheetCopy'), /_settingsLocalModelBannerHost\?\.refreshLocale\(\)/);
  });

  it('never calls start / resume / check-disk from the settings host', () => {
    assert.doesNotMatch(hostSrc, /checkDiskSpace|ensureReady/);
    const openBody = hostSrc.slice(hostSrc.indexOf('function open()'), hostSrc.indexOf('function close()'));
    assert.doesNotMatch(openBody, /startDownload\?\.\(\)|resumeDownload\?\.\(\)/);
  });
});
