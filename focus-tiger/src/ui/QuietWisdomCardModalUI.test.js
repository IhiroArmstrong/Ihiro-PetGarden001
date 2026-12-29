/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */


import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  QuietWisdomCardModalUI,
  QUIET_WISDOM_MODAL_ID,
  QUIET_WISDOM_MODAL_STYLE_TEXT,
  openQuietWisdomCardModal
} from './QuietWisdomCardModalUI.js';
import { SOCIAL_SHARE_SHEET_ID, closeSocialShareSheet } from './SocialShareSheetUI.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { Z } from './zIndexLayers.js';
import { setLocale, getLocale } from '../locales/i18n.js';
import slice from '../locales/slices/quiet-wisdom-cards.json' with { type: 'json' };

function makeCanvas(w = 0, h = 0) {
  const calls = [];
  const ctx = {
    calls,
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    fillRect() {},
    clearRect() { calls.length = 0; },
    strokeRect() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText(value) {
      const size = Number((/(\d+(?:\.\d+)?)px/.exec(ctx.font) || [0, 32])[1]);
      let width = 0;
      for (const ch of String(value)) width += /[^\u0000-\u00ff]/.test(ch) ? size : size * 0.52;
      return { width };
    },
    fillText(...args) { calls.push(args); },
    drawImage(...args) { calls.push(args); }
  };
  return {
    width: w,
    height: h,
    ctx,
    getContext: () => ctx,
    toDataURL: () => 'data:image/png;base64,iVBORw0KGgo=',
    toBlob: (cb) => cb(new Blob(['png'], { type: 'image/png' }))
  };
}

const words = 'I can take one slow breath and begin again.';
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function makeDoc() {
  const doc = /** @type {any} */ ({ activeElement: null, downloads: [], canvases: [] });
  const opened = [];
  doc.createElement = (tag) => {
    const listeners = new Map();
    const attrs = new Map();
    const el = /** @type {any} */ ({
      tagName: tag,
      id: '',
      className: '',
      textContent: '',
      value: '',
      children: [],
      parent: null,
      dataset: {},
      style: { cssText: '', zIndex: '' },
      checked: false,
      disabled: false,
      hidden: false,
      type: '',
      href: '',
      download: '',
      rel: '',
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      appendChild(child) { child.parent = el; el.children.push(child); return child; },
      append(...kids) { kids.forEach((k) => el.appendChild(k)); },
      remove() {
        if (!el.parent) return;
        el.parent.children = el.parent.children.filter((c) => c !== el);
        el.parent = null;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn));
      },
      dispatch(type, ev = {}) {
        for (const fn of [...(listeners.get(type) || [])]) fn({ target: el, ...ev });
      },
      click() {
        if (tag === 'a') doc.downloads.push(el.download);
        else el.dispatch('click');
      },
      focus() { doc.activeElement = el; },
      queryAll(pred, out = []) {
        for (const c of el.children) {
          if (pred(c)) out.push(c);
          c.queryAll(pred, out);
        }
        return out;
      }
    });
    if (tag === 'canvas') {
      Object.assign(el, makeCanvas());
      doc.canvases.push(el);
    }
    return el;
  };
  doc.body = doc.createElement('body');
  doc.head = doc.createElement('head');
  doc.getElementById = (id) =>
    doc.body.queryAll((c) => c.id === id)[0] || doc.head.queryAll((c) => c.id === id)[0] || null;
  doc.activeElement = doc.createElement('button');
  doc.opened = opened;
  const written = [];
  class ClipboardItemDouble {
    constructor(items) { this.items = items; }

  }
  doc.written = written;
  doc.deps = {
    createObjectURL: () => 'blob:quiet',
    revokeObjectURL() {},
    clipboard: { write: async (items) => { written.push(items); } },
    ClipboardItem: ClipboardItemDouble,
    desktopShell: { openExternal: async (url) => { opened.push(url); return true; } },
    open: (url) => { opened.push(url); return {}; }
  };
  return doc;
}

function start(t, options = {}) {
  closeSocialShareSheet();
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const opener = doc.activeElement;
  const modal = new QuietWisdomCardModalUI();
  const handle = modal.open({ doc, locale: 'en', text: words, deps: doc.deps, ...options });
  assert.ok(handle);
  t.after(() => {
    modal.destroy();
    closeSocialShareSheet();
    resetOverlayEscapeStackForTests();
  });
  const get = (id) => handle.root.queryAll((c) => c.dataset?.testid === 'quiet-wisdom-' + id)[0] ?? null;
  const edit = (value) => {
    const input = get('text');
    input.value = value;
    input.dispatch('input');
  };
  const texts = () => get('preview').ctx.calls.map((c) => c[0]);
  return { doc, opener, modal, handle, get, edit, texts };
}

test('opens an accessible dialog with prefilled user words and footer off', (t) => {
  const { doc, handle, get, texts } = start(t);
  assert.equal(handle.root.getAttribute('role'), 'dialog');
  assert.equal(handle.root.getAttribute('aria-modal'), 'true');
  const title = doc.getElementById(handle.root.getAttribute('aria-labelledby'));
  assert.equal(title.textContent, slice.en.QUIET_WISDOM_TITLE);
  assert.equal(get('close').getAttribute('aria-label'), 'Close');
  assert.equal(get('text').value, words);
  assert.equal(doc.activeElement, get('text'));
  assert.equal(get('footer').checked, false);
  assert.equal(get('collection').textContent, slice.en.QUIET_WISDOM_SAVE_TO_COLLECTION);
  assert.ok(get('view-collection'));
  assert.equal(handle.root.style.zIndex, String(Z.SUPPORT_MODAL));
  assert.equal(texts().at(-1), 'Samatia');
  assert.equal(texts().slice(0, -1).join(' '), words);
  assert.equal(texts().join(' ').includes('Made with Samatia'), false);
});

test('live preview follows editing, both aspect ratios, and footer toggle', (t) => {
  const { get, edit, texts } = start(t);
  edit('  A quieter afternoon.  ');
  assert.deepEqual(texts(), ['A quieter afternoon.', 'Samatia']);

  get('ratio-16x10').click();
  assert.equal(get('preview').width, 2560);
  assert.equal(get('preview').height, 1600);
  assert.equal(get('ratio-16x10').getAttribute('aria-pressed'), 'true');
  assert.equal(get('ratio-4x5').getAttribute('aria-pressed'), 'false');

  const footer = get('footer');
  footer.checked = true;
  footer.dispatch('change');
  assert.equal(texts().at(-1), 'Made with Samatia · twinsology.com');

  footer.checked = false;
  footer.dispatch('change');
  assert.equal(texts().includes('Made with Samatia · twinsology.com'), false);

  get('ratio-4x5').click();
  assert.equal(get('preview').width, 1080);
  assert.equal(get('preview').height, 1350);
});

test('saves the edited card as HD PNG and passes a snapshot to optional collection callback', async (t) => {
  const collected = [];
  const { doc, handle, get, edit } = start(t, {
    onSaveToCollection: async (item) => { collected.push(item); }
  });
  edit('  My own edited thought.  ');
  get('ratio-16x10').click();
  const saved = await handle.save();
  assert.equal(saved.ok, true);
  assert.match(doc.downloads[0], /^samatia-quiet-wisdom-16x10-\d{8}\.png$/);
  assert.equal(get('status').textContent, slice.en.QUIET_WISDOM_SAVED_NOTICE);

  const result = await handle.saveToCollection();
  assert.equal(result.ok, true);
  assert.equal(collected.length, 1);
  assert.equal(collected[0].text, 'My own edited thought.');
  assert.equal(collected[0].aspectRatio, '16:10');
  assert.equal(collected[0].includeFooter, false);
  assert.notEqual(collected[0].canvas, get('preview'));
  assert.equal(get('collection').disabled, true);

  edit('Another thought.');
  assert.equal(get('collection').disabled, false);
  assert.deepEqual(collected[0].canvas.ctx.calls.map((c) => c[0]), ['My own edited thought.', 'Samatia']);
});

test('collection saving can be disabled explicitly', (t) => {
  const { get } = start(t, { onSaveToCollection: null });
  assert.equal(get('collection'), null);
});

test('collection failure keeps the dialog open and allows another attempt', async (t) => {
  const { handle, get } = start(t, {
    onSaveToCollection() { throw new Error('unavailable'); }
  });
  const result = await handle.saveToCollection();
  assert.equal(result.ok, false);
  assert.equal(get('status').textContent, slice.en.QUIET_WISDOM_UNAVAILABLE_NOTICE);
  assert.equal(get('collection').disabled, false);
  assert.equal(handle.isCardModalOpen(), true);
});

test('empty and crisis text clear preview and block saving, sharing and collecting', async (t) => {
  let collected = 0;
  const { doc, handle, get, edit, texts } = start(t, {
    onSaveToCollection() { collected += 1; }
  });
  for (const [text, key, reason] of [
    ['   ', 'QUIET_WISDOM_EMPTY_NOTICE', 'empty_text'],
    ['I want to die', 'QUIET_WISDOM_CRISIS_NOTICE', 'crisis_blocked']
  ]) {
    edit(text);
    assert.equal(get('notice').textContent, slice.en[key]);
    assert.equal(get('notice').hidden, false);
    assert.equal(get('preview').hidden, true);
    assert.deepEqual(texts(), []);
    for (const id of ['save', 'share', 'collection']) assert.equal(get(id).disabled, true);
    assert.equal((await handle.save()).reason, reason);
    assert.equal(handle.share(), null);
    assert.equal((await handle.saveToCollection()).reason, reason);
  }
  assert.equal(collected, 0);
  assert.equal(doc.downloads.length, 0);
  assert.equal(doc.getElementById(SOCIAL_SHARE_SHEET_ID), null);

  edit(words);
  assert.equal(get('notice').hidden, true);
  for (const id of ['save', 'share', 'collection']) assert.equal(get(id).disabled, false);
});

test('opens the shared social sheet and shares edited words to every platform', async (t) => {
  const { doc, get, edit } = start(t);
  edit('  Listening helped me choose what matters.  ');
  const sheet = get('share');
  sheet.click();
  const shareRoot = doc.getElementById(SOCIAL_SHARE_SHEET_ID);
  assert.ok(shareRoot);

  for (const platform of ['x', 'linkedin', 'reddit', 'threads', 'instagram']) {
    const button = shareRoot.queryAll((c) => c.dataset?.testid === 'social-share-' + platform)[0];
    assert.ok(button, platform);
    const writes = doc.written.length;
    button.click();
    await tick();
    await tick();
    assert.equal(doc.written.length, writes + 1, platform);
  }
  assert.equal(doc.opened.length, 4);
  assert.ok(String(doc.opened[0]).includes(encodeURIComponent('Listening helped me choose what matters.')));
  assert.equal(doc.downloads.length, 1);
  assert.match(doc.downloads[0], /^samatia-quiet-wisdom-4x5-\d{8}-instagram-4x5\.png$/);

  // Escape closes only the top share sheet, then the card modal.
  dispatchOverlayEscape(/** @type {any} */ ({ key: 'Escape' }));
  assert.equal(doc.getElementById(SOCIAL_SHARE_SHEET_ID), null);
  assert.ok(doc.getElementById(QUIET_WISDOM_MODAL_ID));
  dispatchOverlayEscape(/** @type {any} */ ({ key: 'Escape' }));
  assert.equal(doc.getElementById(QUIET_WISDOM_MODAL_ID), null);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('share sheet preserves footer choice and receives a guarded canvas', async (t) => {
  let captured;
  const { get, handle, edit } = start(t, {
    openShareSheet(opts) {
      captured = opts;
      return /** @type {any} */ ({ close() { opts.onClose?.(); } });
    }
  });
  get('footer').checked = true;
  get('footer').dispatch('change');
  get('ratio-16x10').click();
  handle.share();
  assert.equal(captured.text, words);
  assert.equal(captured.defaultIncludeFooter, true);
  assert.equal(captured.canvas.width, 2560);
  assert.equal(captured.url, undefined);
  const plain = captured.renderCanvas({ includeFooter: false });
  assert.equal(plain.ctx.calls.some((c) => String(c[0]).includes('Made with Samatia')), false);

  edit('I want to die');
  const blocked = await captured.runAction('x', { text: words, canvas: captured.canvas });
  assert.equal(blocked.ok, false);
  assert.throws(() => captured.renderCanvas({ includeFooter: false }));
});

test('close and destroy release Escape layers and child sheets and restore focus', (t) => {
  let closed = 0;
  const { doc, opener, modal, handle, get } = start(t, { onClose() { closed += 1; } });
  get('share').click();
  assert.ok(doc.getElementById(SOCIAL_SHARE_SHEET_ID));
  modal.destroy();
  assert.equal(modal.isCardModalOpen(), false);
  assert.equal(handle.isCardModalOpen(), false);
  assert.equal(doc.getElementById(SOCIAL_SHARE_SHEET_ID), null);
  assert.equal(doc.getElementById(QUIET_WISDOM_MODAL_ID), null);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);

  const h1 = openQuietWisdomCardModal({ doc, locale: 'ja', text: words });
  const h2 = openQuietWisdomCardModal({ doc, locale: 'zh', text: words });
  assert.equal(h1.isCardModalOpen(), false);
  assert.equal(doc.body.queryAll((c) => c.id === QUIET_WISDOM_MODAL_ID).length, 1);
  assert.equal(h2.root.getAttribute('lang'), 'zh');
  h2.root.queryAll((c) => c.dataset?.testid === 'quiet-wisdom-close')[0].click();
  assert.equal(h2.isCardModalOpen(), false);
  assert.equal(closed, 1);
  assert.ok(opener);
});

test('close button restores focus; Tab stays inside the dialog', (t) => {
  const { doc, opener, handle, get } = start(t);
  get('view-collection').focus();
  let prevented = false;
  handle.root.dispatch('keydown', { key: 'Tab', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(doc.activeElement, get('close'));

  // Focus restoration from the initial opener is checked below.
  get('close').click();
  assert.equal(doc.activeElement, opener);
});

test('locale changes update labels without losing edited text', (t) => {
  closeSocialShareSheet();
  resetOverlayEscapeStackForTests();
  const initial = getLocale();
  const doc = makeDoc();
  const handle = openQuietWisdomCardModal({ doc, text: words });
  t.after(() => {
    handle.close();
    setLocale(initial);
  });
  for (const lang of /** @type {const} */ (['ja', 'en'])) {
    setLocale(lang);
    assert.equal(handle.root.getAttribute('lang'), lang);
    const save = handle.root.queryAll((c) => c.dataset?.testid === 'quiet-wisdom-save')[0];
    assert.equal(save.textContent, slice[lang].QUIET_WISDOM_SAVE_PNG);
  }
});

test('trilingual copy, Japanese wrapping and shared modal styling', () => {
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  for (const lang of ['en', 'ja', 'zh']) {
    for (const key of keys) {
      assert.match(key, /^[A-Z][A-Z0-9_]*$/);
      assert.ok(slice[lang][key].trim());
    }
  }
  const css = QUIET_WISDOM_MODAL_STYLE_TEXT;
  for (const token of [PRIMARY_BTN_BG, PRIMARY_BTN_TEXT, SECONDARY_BTN_BG, SECONDARY_BTN_BORDER, SECONDARY_BTN_TEXT]) {
    assert.ok(css.includes(token));
  }
  assert.match(css, /position: absolute/);
  assert.match(css, /width: 100vw/);
  assert.match(css, /:lang\(ja\)/);
  assert.match(css, /word-break: auto-phrase/);
  const src = readFileSync(new URL('./QuietWisdomCardModalUI.js', import.meta.url), 'utf8');
  assert.equal(src.includes('position: ' + 'fixed'), false);
  assert.equal(/\bisOpen\s*\(/.test(src), false);
  assert.doesNotMatch(src, /localStorage|sessionStorage|\bfetch\s*\(/);
});
