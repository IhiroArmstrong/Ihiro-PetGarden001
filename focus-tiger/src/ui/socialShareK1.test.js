/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #30 K1: unified offline social share core + light share sheet.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { downloadCanvasPng as legacyDownload } from '../core/dailyZenQuote.js';
import {
  buildSocialShareCanvas,
  buildLinkedInShareUrl,
  buildRedditSubmitUrl,
  buildThreadsIntentUrl,
  buildXIntentUrl,
  canvasToPngBlob,
  composeInstagram4x5Canvas,
  copyCanvasOrBlobToClipboard,
  downloadCanvasPng,
  isStrictHttpsUrl,
  openExternalHttps,
  runSocialShareAction,
  SOCIAL_SHARE_FOOTER_TEXT
} from '../core/socialShare/index.js';
import {
  SOCIAL_SHARE_PRIMARY_BUTTON_CSS,
  SOCIAL_SHARE_SECONDARY_BUTTON_CSS,
  SOCIAL_SHARE_SHEET_ID,
  SOCIAL_SHARE_SHEET_STYLE_TEXT,
  closeSocialShareSheet,
  openSocialShareSheet,
  socialShareText
} from './SocialShareSheetUI.js';
import {
  dispatchOverlayEscape,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { PRIMARY_BTN_BG, SECONDARY_BTN_BG } from './buttonStyles.js';
import slice from '../locales/slices/social-share.json' with { type: 'json' };

const here = join(dirname(fileURLToPath(import.meta.url)), '../core/socialShare');

function fakeCanvas(w = 1600, h = 1000) {
  const calls = [];
  const ctx = {
    calls,
    fillStyle: '',
    font: '',
    textAlign: '',
    fillRect() {},
    drawImage: (...a) => calls.push(['drawImage', ...a]),
    fillText: (...a) => calls.push(['fillText', ...a]),
    createRadialGradient: () => ({ addColorStop() {} }),
    save() {},
    restore() {}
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

function downloadDeps() {
  const clicks = [];
  return {
    clicks,
    createElement: (tag) => {
      if (tag === 'canvas') return fakeCanvas(0, 0);
      if (tag === 'a') {
        const a = { href: '', download: '', rel: '', click: () => clicks.push(a.download) };
        return a;
      }
      throw new Error('unexpected ' + tag);
    },
    createObjectURL: () => 'blob:x',
    revokeObjectURL: () => {}
  };
}

function clipboardDeps(available = true) {
  const written = [];
  class FakeItem {
    constructor(items) {
      this.items = items;
    }
  }
  return {
    written,
    clipboard: available
      ? { write: async (items) => written.push(items) }
      : undefined,
    ClipboardItem: available ? FakeItem : undefined
  };
}

test('dailyZenQuote re-exports the shared downloadCanvasPng unchanged', async () => {
  assert.equal(legacyDownload, downloadCanvasPng);
  const d = downloadDeps();
  assert.equal(await legacyDownload(fakeCanvas(), 'card.png', d), true);
  assert.deepEqual(d.clicks, ['card.png']);
  const blob = await canvasToPngBlob(fakeCanvas());
  assert.ok(blob);
});

test('platform compose URLs are https and encode text / url', () => {
  const x = buildXIntentUrl({ text: 'A quiet sit & tea', url: 'https://twinsology.com/share.html?practiceShare=abc' });
  assert.ok(x.startsWith('https://twitter.com/intent/tweet?'));
  assert.ok(x.includes('text=A%20quiet%20sit%20%26%20tea'));
  assert.ok(x.includes('url=https%3A%2F%2Ftwinsology.com'));

  const li = buildLinkedInShareUrl({ text: 'Reflection' });
  assert.ok(li.startsWith('https://www.linkedin.com/feed/?shareActive=true&mini=true&text=Reflection'));
  const liUrl = buildLinkedInShareUrl({ url: 'https://twinsology.com/share.html?practiceShare=abc' });
  assert.ok(liUrl.startsWith('https://www.linkedin.com/sharing/share-offsite/?url='));

  const rd = buildRedditSubmitUrl({ title: 'My practice', url: 'https://twinsology.com/share.html?practiceShare=abc' });
  assert.ok(rd.startsWith('https://www.reddit.com/submit?'));
  assert.ok(rd.includes('title=My%20practice') && rd.includes('&url='));

  const th = buildThreadsIntentUrl({ text: 'Stillness' });
  assert.equal(th, 'https://www.threads.net/intent/post?text=Stillness');

  for (const u of [x, li, liUrl, rd, th]) assert.equal(isStrictHttpsUrl(u), true);
});

test('non-https share links are dropped and non-https opens are blocked', async () => {
  for (const bad of ['focus-tiger://app/?practiceShare=x', 'javascript:alert(1)', 'file:///tmp/a', 'http://example.com']) {
    assert.equal(isStrictHttpsUrl(bad), false);
    assert.ok(!buildXIntentUrl({ text: 't', url: bad }).includes('url='));
    assert.ok(!buildThreadsIntentUrl({ text: 't', url: bad }).includes('focus-tiger'));
  }
  let opened = 0;
  const res = await openExternalHttps('focus-tiger://app/x', {
    desktopShell: { openExternal: async () => opened++ },
    open: () => opened++
  });
  assert.equal(res.ok, false);
  assert.equal(res.via, 'blocked');
  assert.equal(opened, 0);
});

test('openExternalHttps prefers the desktop bridge and falls back to window.open', async () => {
  const seen = [];
  const d = await openExternalHttps('https://twitter.com/intent/tweet', {
    desktopShell: { openExternal: async (u) => seen.push(['desktop', u]) },
    open: (u) => seen.push(['window', u])
  });
  assert.equal(d.via, 'desktop');
  const w = await openExternalHttps('https://twitter.com/intent/tweet', {
    desktopShell: null,
    open: (u, target, feat) => seen.push(['window', u, target, feat])
  });
  assert.equal(w.via, 'window');
  assert.deepEqual(seen[1].slice(2), ['_blank', 'noopener,noreferrer']);
});

test('clipboard copy writes image/png and degrades gracefully without ClipboardItem', async () => {
  const c = clipboardDeps(true);
  assert.equal(await copyCanvasOrBlobToClipboard(fakeCanvas(), c), true);
  assert.equal(c.written.length, 1);
  assert.ok('image/png' in c.written[0][0].items);
  const none = clipboardDeps(false);
  assert.equal(
    await copyCanvasOrBlobToClipboard(fakeCanvas(), { clipboard: null, ClipboardItem: null }),
    false
  );
  assert.equal(none.written.length, 0);
});

test('Instagram compositor outputs 1080x1350 and keeps the whole source visible', () => {
  const src = fakeCanvas(1600, 1000);
  const out = composeInstagram4x5Canvas({ source: src, createElement: () => fakeCanvas(0, 0) });
  assert.equal(out.width, 1080);
  assert.equal(out.height, 1350);
  assert.equal(out.width / out.height, 0.8);
  const draw = out.ctx.calls.find((c) => c[0] === 'drawImage');
  assert.ok(draw);
  const [, , x, y, w, h] = draw;
  assert.ok(Math.abs(w / h - 1.6) < 1e-9, 'aspect preserved');
  assert.ok(x >= 0 && y >= 0 && x + w <= 1080 && y + h <= 1350, 'contained');
  assert.ok(!out.ctx.calls.some((c) => c[0] === 'fillText'), 'footer off by default');

  const tall = composeInstagram4x5Canvas({ source: fakeCanvas(720, 1280), includeFooter: true, createElement: () => fakeCanvas(0, 0) });
  const d2 = tall.ctx.calls.find((c) => c[0] === 'drawImage');
  assert.ok(Math.abs(d2[4] / d2[5] - 720 / 1280) < 1e-9);
  assert.ok(tall.ctx.calls.some((c) => c[0] === 'fillText' && c[1] === SOCIAL_SHARE_FOOTER_TEXT));
});

test('compose actions copy the image and open the prefilled page; footer default off', async () => {
  for (const platform of ['x', 'linkedin', 'reddit', 'threads']) {
    const c = clipboardDeps(true);
    const opened = [];
    const res = await runSocialShareAction(platform, {
      canvas: fakeCanvas(1080, 1350),
      text: 'Quiet line',
      deps: { ...c, desktopShell: null, open: (u) => opened.push(u) }
    });
    assert.equal(res.ok, true, platform);
    assert.equal(res.copiedImage, true);
    assert.equal(res.hint, 'cmd-v');
    assert.equal(res.includeFooter, false);
    assert.equal(opened.length, 1);
    assert.equal(res.openedUrl, opened[0]);
    assert.ok(opened[0].startsWith('https://'));
    assert.equal(res.canvas.width, 1080, 'no footer overlay by default');
  }
});

test('opt-in footer is passed to renderCanvas and drawn on Instagram output', async () => {
  const seen = [];
  const renderCanvas = ({ includeFooter }) => {
    seen.push(includeFooter);
    return fakeCanvas(1080, 1350);
  };
  await runSocialShareAction('x', { renderCanvas, deps: { ...clipboardDeps(), desktopShell: null, open: () => {} } });
  await runSocialShareAction('x', { renderCanvas, includeFooter: true, deps: { ...clipboardDeps(), desktopShell: null, open: () => {} } });
  assert.deepEqual(seen, [false, true]);

  const ig = await buildSocialShareCanvas('instagram', {
    canvas: fakeCanvas(),
    includeFooter: true,
    createElement: () => fakeCanvas(0, 0)
  });
  assert.ok(ig.ctx.calls.some((c) => c[0] === 'fillText' && c[1] === SOCIAL_SHARE_FOOTER_TEXT));
});

test('Instagram / save / copy actions return structured status', async () => {
  const d = downloadDeps();
  const ig = await runSocialShareAction('instagram', {
    canvas: fakeCanvas(1600, 1000),
    filename: 'journey.png',
    createElement: () => fakeCanvas(0, 0),
    deps: { ...d, ...clipboardDeps(true) }
  });
  assert.equal(ig.aspect, '4:5');
  assert.equal(ig.width, 1080);
  assert.equal(ig.height, 1350);
  assert.equal(ig.copiedImage, true);
  assert.equal(ig.downloaded, true);
  assert.deepEqual(d.clicks, ['journey-instagram-4x5.png']);

  const d2 = downloadDeps();
  const save = await runSocialShareAction('save', { canvas: fakeCanvas(), filename: 'keepsake.png', deps: d2 });
  assert.equal(save.downloaded, true);
  assert.deepEqual(d2.clicks, ['keepsake.png']);

  const copy = await runSocialShareAction('copy', { canvas: fakeCanvas(), deps: clipboardDeps(true) });
  assert.equal(copy.copiedImage, true);
  const copyFail = await runSocialShareAction('copy', { canvas: fakeCanvas(), deps: { clipboard: null, ClipboardItem: null } });
  assert.equal(copyFail.ok, false);

  const unknown = await runSocialShareAction('facebook', { canvas: fakeCanvas() });
  assert.equal(unknown.ok, false);
});

test('core modules make no network calls and add no storage keys', async () => {
  const files = readdirSync(here).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'));
  assert.ok(files.length >= 4);
  for (const f of [...files.map((f) => join(here, f)), join(here, '../../ui/SocialShareSheetUI.js')]) {
    const body = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(body, /localStorage|sessionStorage|localStateKeys|XMLHttpRequest|sendBeacon/, f);
    assert.doesNotMatch(body, /\bfetch\s*\(/, f);
  }
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    throw new Error('network');
  };
  try {
    await runSocialShareAction('threads', { canvas: fakeCanvas(), deps: { ...clipboardDeps(), desktopShell: null, open: () => {} } });
    await runSocialShareAction('instagram', { canvas: fakeCanvas(), createElement: () => fakeCanvas(0, 0), deps: { ...downloadDeps(), ...clipboardDeps() } });
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(fetchCalls, 0);
});

// ---- sheet UI ----

function makeEl(tag, doc) {
  const listeners = new Map();
  const attrs = new Map();
  const el = {
    tagName: tag,
    id: '',
    className: '',
    textContent: '',
    title: '',
    children: [],
    parent: null,
    dataset: {},
    style: { cssText: '', zIndex: '' },
    checked: false,
    type: '',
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
    click() { el.dispatch('click'); },
    focus() { doc.activeElement = el; },
    queryAll(pred, out = []) {
      for (const c of el.children) {
        if (pred(c)) out.push(c);
        c.queryAll(pred, out);
      }
      return out;
    },
    byTestId(id) { return el.queryAll((c) => c.dataset?.testid === id)[0] ?? null; }
  };
  if (tag === 'canvas') Object.assign(el, fakeCanvas(0, 0), { tagName: 'canvas' });
  return el;
}

function makeDoc() {
  const doc = { activeElement: null };
  const find = (root, pred) => root.queryAll(pred)[0] ?? null;
  doc.createElement = (tag) => makeEl(tag, doc);
  doc.body = makeEl('body', doc);
  doc.head = makeEl('head', doc);
  doc.getElementById = (id) =>
    find(doc.body, (c) => c.id === id) || find(doc.head, (c) => c.id === id);
  doc.activeElement = makeEl('button', doc);
  return doc;
}

const tick = () => new Promise((r) => setTimeout(r, 0));

test('sheet: footer toggle default OFF, preview re-renders on opt-in, buttons + close', async () => {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const opener = doc.activeElement;
  const renders = [];
  const runs = [];
  const handle = openSocialShareSheet({
    doc,
    locale: 'en',
    canvas: fakeCanvas(1080, 1350),
    renderCanvas: ({ includeFooter }) => {
      renders.push(includeFooter);
      return fakeCanvas(1080, 1350);
    },
    runAction: async (action, o) => {
      runs.push([action, o.includeFooter]);
      return { ok: true, action, copiedImage: true, openedUrl: 'https://twitter.com/intent/tweet' };
    }
  });
  await tick();
  const root = doc.getElementById(SOCIAL_SHARE_SHEET_ID);
  assert.ok(root);
  assert.equal(root.getAttribute('role'), 'dialog');
  assert.equal(root.getAttribute('aria-modal'), 'true');
  const toggle = root.byTestId('social-share-footer-toggle');
  assert.equal(toggle.checked, false);
  assert.equal(handle.isFooterIncluded(), false);
  assert.deepEqual(renders, [false]);
  assert.equal(root.dataset.footer, 'off');

  toggle.checked = true;
  toggle.dispatch('change');
  await tick();
  assert.equal(handle.isFooterIncluded(), true);
  assert.deepEqual(renders, [false, true]);
  assert.equal(root.dataset.footer, 'on');

  for (const id of ['x', 'linkedin', 'reddit', 'threads', 'instagram', 'save', 'copy']) {
    assert.ok(root.byTestId('social-share-' + id), id);
  }
  root.byTestId('social-share-x').click();
  await tick();
  assert.deepEqual(runs, [['x', true]]);
  assert.equal(
    root.byTestId('social-share-status').textContent,
    slice.en.SOCIAL_SHARE_STATUS_COPIED_OPENED
  );

  assert.equal(doc.activeElement, root.byTestId('social-share-close-x'));
  dispatchOverlayEscape({ key: 'Escape' });
  assert.equal(doc.getElementById(SOCIAL_SHARE_SHEET_ID), null);
  assert.equal(doc.activeElement, opener, 'focus restored');
});

test('sheet: backdrop click and × close; Japanese copy resolves', async () => {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  let closed = 0;
  const h = openSocialShareSheet({ doc, locale: 'ja', canvas: fakeCanvas(), onClose: () => closed++ });
  const root = h.root;
  assert.equal(root.getAttribute('lang'), 'ja');
  assert.equal(root.byTestId('social-share-save').textContent, slice.ja.SOCIAL_SHARE_SAVE_PNG);
  root.dispatch('pointerdown', { target: root });
  assert.equal(closed, 1);
  const h2 = openSocialShareSheet({ doc, locale: 'zh', canvas: fakeCanvas(), onClose: () => closed++ });
  h2.root.byTestId('social-share-close-x').click();
  assert.equal(closed, 2);
  closeSocialShareSheet();
});

test('sheet: shared button tokens, ja phrase wrapping, trilingual slice', () => {
  assert.ok(SOCIAL_SHARE_PRIMARY_BUTTON_CSS.includes(PRIMARY_BTN_BG));
  assert.ok(SOCIAL_SHARE_SECONDARY_BUTTON_CSS.includes(SECONDARY_BTN_BG));
  const bgs = [SOCIAL_SHARE_PRIMARY_BUTTON_CSS, SOCIAL_SHARE_SECONDARY_BUTTON_CSS].map((c) => (c.match(/background:([^;]*)/) || [])[1]);
  for (const bg of bgs) assert.doesNotMatch(bg, /#2c1f14|#000|black/i);
  assert.match(SOCIAL_SHARE_SHEET_STYLE_TEXT, /word-break: auto-phrase/);
  assert.match(SOCIAL_SHARE_SHEET_STYLE_TEXT, /overflow-wrap: anywhere/);
  assert.match(SOCIAL_SHARE_SHEET_STYLE_TEXT, /line-break: strict/);
  assert.match(SOCIAL_SHARE_SHEET_STYLE_TEXT, /rgba\(255, 252, 245, 0\.88\)/);
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  assert.equal(socialShareText('SOCIAL_SHARE_CLOSE', 'ja-JP'), slice.ja.SOCIAL_SHARE_CLOSE);
  for (const v of Object.values(slice.en)) {
    assert.doesNotMatch(v, /\b(zen|buddh\w*|sacred|spiritual\w*|divine|holy|temple)\b/i);
  }
});
