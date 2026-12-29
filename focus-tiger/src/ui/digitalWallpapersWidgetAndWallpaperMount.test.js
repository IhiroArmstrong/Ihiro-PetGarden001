/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K3b — Quiet Wisdom wallpaper card + Apple Widget card mounted inside
 * DigitalWallpapersCardUI, wired to the PNG renderer and the renderer bridges.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import zlib from 'node:zlib';
import { DigitalWallpapersCardUI } from './DigitalWallpapersCardUI.js';
import {
  createQuietWisdomWallpaperActions,
  createAppleWidgetShellAdapter
} from './digitalWallpapersWidgetAndWallpaperMount.js';
import { renderQuietWisdomWallpaperPng } from '../core/quietWisdomWallpaper/renderQuietWisdomWallpaperPng.js';
import { getLocale, setLocale } from '../locales/i18n.js';
import slice from '../locales/slices/quiet-wisdom-wallpaper-card.json' with { type: 'json' };
import widgetSlice from '../locales/slices/apple-widget-card.json' with { type: 'json' };

// --- minimal DOM -------------------------------------------------------------

class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.listeners = new Map();
    this.style = {};
    this.dataset = {};
    this.hidden = false;
    this.disabled = false;
    this.id = '';
    this._className = '';
    this._text = '';
    const self = this;
    this.classList = {
      add(...c) { const s = new Set(self.className.split(/\s+/).filter(Boolean)); c.forEach((x) => s.add(x)); self._className = [...s].join(' '); },
      remove(...c) { const s = new Set(self.className.split(/\s+/).filter(Boolean)); c.forEach((x) => s.delete(x)); self._className = [...s].join(' '); },
      contains(c) { return self.className.split(/\s+/).includes(c); },
      toggle(c, f) { const on = f === undefined ? !this.contains(c) : Boolean(f); if (on) this.add(c); else this.remove(c); return on; }
    };
  }
  get className() { return this._className; }
  set className(v) { this._className = String(v || ''); }
  set textContent(v) {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    this._text = String(v ?? '');
  }
  get textContent() {
    if (this.tagName === 'STYLE') return this._text;
    return this._text + this.children.filter((c) => c.tagName !== 'STYLE').map((c) => c.textContent).join(' ');
  }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return Object.hasOwn(this.attrs, k) ? this.attrs[k] : null; }
  hasAttribute(k) { return Object.hasOwn(this.attrs, k); }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...nodes) { for (const n of nodes) this.appendChild(n); }
  appendChild(c) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter((x) => x !== c);
    c.parentNode = null;
    return c;
  }
  remove() { this.parentNode?.removeChild(this); }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners.set(type, (this.listeners.get(type) || []).filter((f) => f !== fn));
  }
  dispatchEvent(event) {
    for (const fn of [...(this.listeners.get(event.type) || [])]) fn(event);
    return true;
  }
  click() {
    if (this.disabled) return;
    this.dispatchEvent({ type: 'click', target: this, currentTarget: this, preventDefault() {} });
  }
  focus() {}
  getBoundingClientRect() { return { width: 400, height: 300, top: 0, left: 0, right: 400, bottom: 300 }; }
  contains(n) { return n === this || this.children.some((c) => c.contains?.(n)); }
  closest() { return null; }
  descendants() { return this.children.flatMap((c) => [c, ...(c.descendants ? c.descendants() : [])]); }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const full = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
    if (full) {
      if (this.getAttribute(full[1]) === full[2]) return true;
      const data = /^data-(.+)$/.exec(full[1]);
      if (data) {
        const key = data[1].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        return this.dataset?.[key] === full[2];
      }
      return false;
    }
    return this.tagName.toLowerCase() === sel;
  }
  querySelector(sel) { return this.descendants().find((e) => e.matches?.(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((e) => e.matches?.(sel)); }
}

function installDom(t) {
  const prev = { document: globalThis.document, window: globalThis.window };
  const docListeners = new Map();
  const doc = {
    documentElement: null,
    createElement: (tag) => new El(tag, doc),
    getElementById(id) {
      const all = [...doc.head.descendants(), ...doc.body.descendants()];
      return all.find((e) => e.id === id) || null;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      docListeners.set(type, (docListeners.get(type) || []).filter((f) => f !== fn));
    }
  };
  doc.documentElement = new El('html', doc);
  doc.documentElement.lang = 'en';
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  const win = {
    innerWidth: 1440, innerHeight: 900,
    setTimeout: (...a) => setTimeout(...a), clearTimeout: (x) => clearTimeout(x),
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  };
  globalThis.document = doc;
  globalThis.window = win;
  const downloads = [];
  const origCreate = doc.createElement;
  doc.createElement = (tag) => {
    const el = origCreate(tag);
    if (String(tag).toLowerCase() === 'a') {
      const click = el.click.bind(el);
      el.click = () => { downloads.push({ href: el.href, download: el.download }); click(); };
    }
    return el;
  };
  const cleanup = [];
  t.after(() => {
    for (const fn of cleanup.splice(0)) { try { fn(); } catch {} }
    if (prev.document === undefined) delete globalThis.document; else globalThis.document = prev.document;
    if (prev.window === undefined) delete globalThis.window; else globalThis.window = prev.window;
  });
  return { doc, win, downloads, cleanup };
}

// --- fake canvas producing a real PNG of the requested size -------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function encodePng(width, height) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}
function fakeCanvasFactory(width, height) {
  const canvas = { width, height };
  const ctx = {
    font: '', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, textAlign: 'start', textBaseline: 'alphabetic',
    fillRect() {}, strokeRect() {}, fillText() {},
    measureText(text) {
      const size = Number(/(\d+(?:\.\d+)?)px/.exec(ctx.font) || [0, 32])[1];
      return { width: Array.from(String(text)).length * size * 0.55 };
    },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    save() {}, restore() {}, beginPath() {}, roundRect() {}, fill() {}
  };
  canvas.getContext = () => ctx;
  canvas.toDataURL = () => 'data:image/png;base64,' + encodePng(canvas.width, canvas.height).toString('base64');
  return canvas;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const q = (root, sel) => root.querySelector(sel);

function openCard(env, handlers = {}) {
  const ui = new DigitalWallpapersCardUI(env.doc.body, {
    companionOptions: { canvasFactory: fakeCanvasFactory, windowObj: env.win },
    ...handlers
  });
  ui.open();
  return ui;
}

describe('T151-K3b companion cards inside DigitalWallpapersCardUI', () => {
  it('mounts both cards on open and destroys them on close, re-open mounts fresh ones', (t) => {
    const env = installDom(t);
    const ui = openCard(env);
    env.cleanup.push(() => ui.destroy());
    const host = ui.companionsEl;
    assert.ok(q(host, '[data-testid="quiet-wisdom-wallpaper-card"]'), 'Quiet Wisdom card mounted');
    assert.ok(q(host, '[data-testid="apple-widget-card"]'), 'Apple Widget card mounted');
    const firstQw = ui._companions.quietWisdomCard;
    const firstWidget = ui._companions.appleWidgetCard;

    ui.close();
    assert.equal(firstQw.destroyed, true);
    assert.equal(ui._companions, null);
    assert.equal(q(host, '[data-testid="quiet-wisdom-wallpaper-card"]'), null);
    assert.equal(q(host, '[data-testid="apple-widget-card"]'), null);
    assert.equal(host.children.length, 0);

    ui.open();
    assert.ok(q(host, '[data-testid="quiet-wisdom-wallpaper-card"]'));
    assert.ok(q(host, '[data-testid="apple-widget-card"]'));
    assert.notEqual(ui._companions.quietWisdomCard, firstQw);
    assert.notEqual(ui._companions.appleWidgetCard, firstWidget);
    assert.equal(host.children.length, 2, 'no duplicate companion hosts');

    const qw = ui._companions.quietWisdomCard;
    ui.destroy();
    assert.equal(qw.destroyed, true);
    assert.equal(ui._companions, null);
  });

  it('existing wallpaper tiles, save and share controls stay in place', (t) => {
    const env = installDom(t);
    const ui = openCard(env);
    env.cleanup.push(() => ui.destroy());
    assert.ok(q(ui.root, '[data-testid="digital-wallpapers-save"]'));
    assert.ok(q(ui.root, '[data-testid="digital-wallpapers-share"]'));
    assert.ok(ui.root.children.indexOf(ui.actions) < ui.root.children.indexOf(ui.companionsEl));
  });

  it('Apply renders the PNG and sends it through the wallpaper bridge to the desktop shell', async (t) => {
    const env = installDom(t);
    const calls = [];
    env.win.desktopShell = {
      applyQuietWisdomWallpaper: async (payload) => { calls.push(payload); return { ok: true, status: 'applied', method: 'native' }; }
    };
    const renders = [];
    const ui = openCard(env, {
      companionOptions: {
        windowObj: env.win,
        canvasFactory: fakeCanvasFactory,
        renderPng: (opts) => { renders.push(opts); return renderQuietWisdomWallpaperPng({ ...opts, canvasFactory: fakeCanvasFactory }); }
      }
    });
    env.cleanup.push(() => ui.destroy());
    const qwRoot = q(ui.companionsEl, '[data-testid="quiet-wisdom-wallpaper-card"]');
    q(qwRoot, '[data-qww="palette:morning-mist"]').click();
    q(qwRoot, '[data-qww="apply"]').click();
    await tick(); await tick();
    assert.equal(renders.length, 1);
    assert.equal(renders[0].palette, 'morning-mist');
    assert.equal(calls.length, 1);
    assert.ok(calls[0].data instanceof Uint8Array);
    assert.deepEqual([...calls[0].data.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
    assert.equal(q(qwRoot, '.qww-status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_APPLIED);
    assert.equal(env.downloads.length, 0);
  });

  it('Web without desktopShell: Apply offers a PNG download and shows the gentle notice', async (t) => {
    const env = installDom(t);
    const ui = openCard(env);
    env.cleanup.push(() => ui.destroy());
    const qwRoot = q(ui.companionsEl, '[data-testid="quiet-wisdom-wallpaper-card"]');
    q(qwRoot, '[data-qww="apply"]').click();
    await tick(); await tick();
    assert.equal(env.downloads.length, 1);
    assert.ok(env.downloads[0].href.startsWith('data:image/png;base64,'));
    assert.equal(env.downloads[0].download, 'quiet-wisdom-wallpaper.png');
    assert.equal(q(qwRoot, '.qww-status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_UNAVAILABLE);

    q(qwRoot, '[data-qww="reveal"]').click();
    await tick(); await tick();
    assert.equal(q(qwRoot, '.qww-status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_REVEAL_UNAVAILABLE);
  });

  it('Reveal in Finder calls the desktop reveal with the card description', async (t) => {
    const env = installDom(t);
    const reveals = [];
    env.win.desktopShell = {
      revealQuietWisdomWallpaperInFinder: async (payload) => { reveals.push(payload); return { ok: true, status: 'revealed' }; }
    };
    const ui = openCard(env);
    env.cleanup.push(() => ui.destroy());
    const qwRoot = q(ui.companionsEl, '[data-testid="quiet-wisdom-wallpaper-card"]');
    q(qwRoot, '[data-qww="reveal"]').click();
    await tick(); await tick();
    assert.equal(reveals.length, 1);
    assert.equal(reveals[0].action, 'reveal');
    assert.equal(q(qwRoot, '.qww-status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_REVEALED);
  });

  it('desktop apply failure stays gentle (no raw error text)', async (t) => {
    const env = installDom(t);
    env.win.desktopShell = {
      applyQuietWisdomWallpaper: async () => { throw new Error('IPC exploded: /Users/secret/path'); }
    };
    const ui = openCard(env);
    env.cleanup.push(() => ui.destroy());
    const qwRoot = q(ui.companionsEl, '[data-testid="quiet-wisdom-wallpaper-card"]');
    q(qwRoot, '[data-qww="apply"]').click();
    await tick(); await tick();
    const status = q(qwRoot, '.qww-status').textContent;
    assert.equal(status, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_FAILED);
    assert.ok(!status.includes('IPC') && !status.includes('secret'));
  });

  it('Apple Widget sync goes through the widget snapshot bridge', async (t) => {
    const env = installDom(t);
    const writes = [];
    env.win.desktopShell = {
      writeWidgetSnapshot: async (payload) => { writes.push(payload); return { ok: true, status: 'synced', written: true }; }
    };
    const ui = openCard(env, {
      companionOptions: {
        windowObj: env.win,
        appleWidget: { snapshot: { lastPracticeTitle: 'Morning sit', quote: 'One slow breath.', confirmed: true } }
      }
    });
    env.cleanup.push(() => ui.destroy());
    const sync = q(ui.companionsEl, '[data-testid="apple-widget-card-sync"]');
    sync.click();
    await tick(); await tick();
    assert.equal(writes.length, 1);
    assert.deepEqual(Object.keys(writes[0]).sort(), ['dayPhase', 'lastPracticeAt', 'lastPracticeTitle', 'quote']);
    assert.equal(q(ui.companionsEl, '[data-testid="apple-widget-card-status"]').textContent, widgetSlice.en.APPLE_WIDGET_CARD_STATUS_SYNCED);
  });

  it('Apple Widget sync on the Web shows the gentle unavailable notice', async (t) => {
    const env = installDom(t);
    const ui = openCard(env);
    env.cleanup.push(() => ui.destroy());
    q(ui.companionsEl, '[data-testid="apple-widget-card-sync"]').click();
    await tick(); await tick();
    assert.equal(
      q(ui.companionsEl, '[data-testid="apple-widget-card-status"]').textContent,
      widgetSlice.en.APPLE_WIDGET_CARD_STATUS_UNAVAILABLE
    );
  });

  it('locale change updates both mounted cards', (t) => {
    const env = installDom(t);
    const before = getLocale();
    const ui = openCard(env);
    env.cleanup.push(() => { ui.destroy(); setLocale(before, { persist: false }); });
    setLocale('ja', { persist: false });
    const qwRoot = q(ui.companionsEl, '[data-testid="quiet-wisdom-wallpaper-card"]');
    assert.equal(q(qwRoot, '[data-qww="apply"]').textContent, slice.ja.QUIET_WISDOM_WALLPAPER_CARD_APPLY);
    const widgetRoot = q(ui.companionsEl, '[data-testid="apple-widget-card"]');
    assert.equal(widgetRoot.getAttribute('lang'), 'ja');
    setLocale('en', { persist: false });
    assert.equal(q(qwRoot, '[data-qww="apply"]').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_APPLY);
    assert.equal(widgetRoot.getAttribute('lang'), 'en');
  });

  it('action helpers never throw on hostile input', async () => {
    const actions = createQuietWisdomWallpaperActions({
      renderPng: () => { throw new Error('boom'); },
      downloadPng: () => { throw new Error('boom'); }
    });
    assert.deepEqual(await actions.onApplyWallpaper(null), { ok: false, status: 'failed' });
    const adapter = createAppleWidgetShellAdapter({ windowObj: { get desktopShell() { throw new Error('hostile'); } } });
    assert.equal(adapter.writeWidgetSnapshot, undefined);
  });
});
