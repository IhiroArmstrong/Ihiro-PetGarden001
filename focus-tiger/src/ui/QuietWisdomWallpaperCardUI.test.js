/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/quiet-wisdom-wallpaper-card.json' with { type: 'json' };
import {
  createQuietWisdomWallpaperCardUI,
  quietWisdomWallpaperCardCss,
  QUIET_WISDOM_WALLPAPER_PALETTE_IDS,
  QUIET_WISDOM_WALLPAPER_MARGIN_IDS,
  QUIET_WISDOM_WALLPAPER_DEFAULTS
} from './QuietWisdomWallpaperCardUI.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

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
    this.className = '';
    this.hidden = false;
    this.disabled = false;
    this._text = '';
  }
  set textContent(v) {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    this._text = String(v);
  }
  get textContent() {
    if (this.tagName === 'STYLE') return this._text;
    return this._text + this.children.filter((c) => c.tagName !== 'STYLE').map((c) => c.textContent).join(' ');
  }
  set innerHTML(_v) { throw new Error('innerHTML must not be used'); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return Object.hasOwn(this.attrs, k) ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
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
    this.dispatchEvent({ type: 'click', target: this });
  }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const full = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
    if (full) return this.getAttribute(full[1]) === full[2];
    return this.tagName.toLowerCase() === sel;
  }
  querySelector(sel) { return this.descendants().find((e) => e.matches(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((e) => e.matches(sel)); }
}

function setup(t) {
  const previousDocument = globalThis.document;
  const previousWindow = globalThis.window;
  const doc = { createElement: (tag) => new El(tag, doc) };
  doc.body = new El('body', doc);
  const host = doc.createElement('div');
  doc.body.appendChild(host);
  globalThis.document = doc;
  const created = [];
  const track = (instance) => { created.push(instance); return instance; };
  t.after(() => {
    for (const instance of created) instance.destroy();
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  });
  return { doc, host, track };
}

const find = (root, name) => root?.querySelector('[data-qww="' + name + '"]') || null;
const listenerCount = (root) => [root, ...root.descendants()]
  .reduce((sum, el) => sum + [...el.listeners.values()].reduce((n, list) => n + list.length, 0), 0);
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('renders warm preview with default quote, palettes, margins and three actions', (t) => {
  const env = setup(t);
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, { locale: 'en', quote: 'Begin where you are.' }));
  const root = card.root;
  assert.equal(root.parentNode, env.host);
  assert.equal(root.getAttribute('data-testid'), 'quiet-wisdom-wallpaper-card');
  assert.equal(find(root, 'quote').textContent, 'Begin where you are.');
  assert.equal(find(root, 'attribution').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_DEFAULT_ATTRIBUTION);
  assert.deepEqual(QUIET_WISDOM_WALLPAPER_PALETTE_IDS, ['warm-rice', 'morning-mist', 'soft-parchment']);
  assert.deepEqual(QUIET_WISDOM_WALLPAPER_MARGIN_IDS, ['generous', 'balanced', 'compact']);
  assert.equal(find(root, 'preview').getAttribute('data-palette'), 'warm-rice');
  assert.equal(find(root, 'preview').getAttribute('data-margin'), 'balanced');
  assert.equal(find(root, 'apply').textContent, 'Set as desktop wallpaper');
  assert.equal(find(root, 'reveal').textContent, 'Reveal in Finder');
  assert.equal(find(root, 'reset').textContent, 'Restore default');
  assert.equal(find(root, 'palette:morning-mist').textContent.trim(), 'Morning mist');
  assert.equal(find(root, 'margin:generous').getAttribute('aria-pressed'), 'false');
  assert.equal(find(root, 'margin:balanced').getAttribute('aria-pressed'), 'true');
  for (const el of [root, ...root.descendants()]) {
    assert.equal(el.getAttribute('title'), null, 'no native title attributes');
  }
});

test('uses the localized fallback quote when none is given, and update changes the quote', (t) => {
  const env = setup(t);
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, { locale: 'ja' }));
  assert.equal(find(card.root, 'quote').textContent, slice.ja.QUIET_WISDOM_WALLPAPER_CARD_DEFAULT_QUOTE);
  card.update({ text: '  One   breath  ' });
  assert.equal(find(card.root, 'quote').textContent, 'One breath');
  card.update({ attribution: '' });
  assert.equal(find(card.root, 'attribution').hidden, true);
  card.update({ palette: 'not-a-palette', margin: 'nope' });
  assert.equal(card.getSnapshot().palette, 'warm-rice');
  assert.equal(card.getSnapshot().margin, 'balanced');
});

test('switching palette and margin presets updates the preview immediately', (t) => {
  const env = setup(t);
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, { locale: 'en' }));
  const preview = find(card.root, 'preview');
  const before = { bg: preview.style.background, pad: preview.style.padding };
  find(card.root, 'palette:soft-parchment').click();
  assert.equal(preview.getAttribute('data-palette'), 'soft-parchment');
  assert.notEqual(preview.style.background, before.bg);
  assert.equal(find(card.root, 'palette:soft-parchment').getAttribute('aria-pressed'), 'true');
  assert.equal(find(card.root, 'palette:warm-rice').getAttribute('aria-pressed'), 'false');
  find(card.root, 'margin:generous').click();
  assert.equal(preview.getAttribute('data-margin'), 'generous');
  assert.notEqual(preview.style.padding, before.pad);
  const generous = preview.style.padding;
  find(card.root, 'margin:compact').click();
  assert.notEqual(preview.style.padding, generous);
  assert.equal(card.getSnapshot().margin, 'compact');
});

test('dynamic text is set via textContent and never parsed as markup', (t) => {
  const env = setup(t);
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, {
    locale: 'en',
    quote: '<img src=x onerror=alert(1)>',
    attribution: '<b>note</b>'
  }));
  const quote = find(card.root, 'quote');
  assert.equal(quote._text, '<img src=x onerror=alert(1)>');
  assert.equal(quote.children.length, 0);
  assert.equal(find(card.root, 'attribution')._text, '<b>note</b>');
  const source = readFileSync(new URL('./QuietWisdomWallpaperCardUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML|localStorage|sessionStorage/);
  assert.doesNotMatch(source, /position:\s*fixed/);
});

test('apply, reveal and reset callbacks receive the current selection payload', async (t) => {
  const env = setup(t);
  const calls = { apply: [], reveal: [], reset: [] };
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, {
    locale: 'en',
    quote: 'Stay with this breath.',
    onApplyWallpaper: (p) => { calls.apply.push(p); },
    onRevealInFinder: (p) => { calls.reveal.push(p); return { ok: true }; },
    onResetDefault: (p) => { calls.reset.push(p); }
  }));
  find(card.root, 'palette:morning-mist').click();
  find(card.root, 'margin:compact').click();
  find(card.root, 'apply').click();
  await tick();
  assert.equal(calls.apply.length, 1);
  assert.deepEqual(calls.apply[0], {
    action: 'apply',
    palette: 'morning-mist',
    margin: 'compact',
    quote: 'Stay with this breath.',
    attribution: slice.en.QUIET_WISDOM_WALLPAPER_CARD_DEFAULT_ATTRIBUTION,
    locale: 'en',
    aspectRatio: '16:10'
  });
  assert.equal(find(card.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_APPLIED);

  find(card.root, 'reveal').click();
  await tick();
  assert.equal(calls.reveal.length, 1);
  assert.equal(calls.reveal[0].action, 'reveal');
  assert.equal(find(card.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_REVEALED);

  find(card.root, 'reset').click();
  await tick();
  assert.equal(calls.reset.length, 1);
  assert.equal(calls.reset[0].palette, QUIET_WISDOM_WALLPAPER_DEFAULTS.palette);
  assert.equal(calls.reset[0].margin, QUIET_WISDOM_WALLPAPER_DEFAULTS.margin);
  assert.equal(find(card.root, 'preview').getAttribute('data-palette'), 'warm-rice');
  assert.equal(find(card.root, 'preview').getAttribute('data-margin'), 'balanced');
  assert.equal(find(card.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_RESET);
});

test('falls back to window.desktopShell.applyQuietWisdomWallpaper and reveal methods', async (t) => {
  const env = setup(t);
  const calls = [];
  globalThis.window = {
    desktopShell: {
      applyQuietWisdomWallpaper(p) { calls.push(['apply', p.palette]); return { ok: true }; },
      revealInFinder(p) { calls.push(['reveal', p.margin]); }
    }
  };
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, { locale: 'en' }));
  await card.apply();
  await card.reveal();
  assert.deepEqual(calls, [['apply', 'warm-rice'], ['reveal', 'balanced']]);
  assert.equal(find(card.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_REVEALED);

  const preferred = [];
  globalThis.window = {
    desktopShell: {
      revealQuietWisdomWallpaperInFinder() { preferred.push('preferred'); },
      revealInFinder() { preferred.push('legacy'); }
    }
  };
  await card.reveal();
  assert.deepEqual(preferred, ['preferred']);
});

test('caller callback wins over the desktop shell', async (t) => {
  const env = setup(t);
  let shellCalls = 0;
  let cbCalls = 0;
  globalThis.window = { desktopShell: { applyQuietWisdomWallpaper() { shellCalls += 1; } } };
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, {
    locale: 'en',
    onApplyWallpaper: () => { cbCalls += 1; }
  }));
  await card.apply();
  assert.equal(cbCalls, 1);
  assert.equal(shellCalls, 0);
});

test('web or missing bridge shows a gentle notice; errors never leak raw messages', async (t) => {
  const env = setup(t);
  delete globalThis.window;
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, { locale: 'en' }));
  const res = await card.apply();
  assert.equal(res.status, 'unavailable');
  assert.equal(find(card.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_UNAVAILABLE);
  await card.reveal();
  assert.equal(find(card.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_REVEAL_UNAVAILABLE);

  const secret = 'ENOENT /Users/secret/wallpaper.png stack trace';
  const failing = env.track(createQuietWisdomWallpaperCardUI(env.doc.createElement('div'), {
    locale: 'en',
    onApplyWallpaper: async () => { throw new Error(secret); },
    onRevealInFinder: () => ({ ok: false, reason: secret }),
    onResetDefault: () => { throw new Error(secret); }
  }));
  await failing.apply();
  assert.equal(find(failing.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_FAILED);
  await failing.reveal();
  assert.equal(find(failing.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_FAILED);
  find(failing.root, 'palette:morning-mist').click();
  await failing.reset();
  assert.equal(find(failing.root, 'status').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_STATUS_FAILED);
  assert.equal(failing.getSnapshot().palette, 'warm-rice');
  const all = [failing.root, ...failing.root.descendants()].map((e) => e._text).join(' ');
  assert.doesNotMatch(all, /ENOENT|secret|stack/);
  assert.equal(failing.applyButton.disabled, false);
});

test('double clicks while applying are ignored and buttons show busy feedback', async (t) => {
  const env = setup(t);
  let calls = 0;
  let release;
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, {
    locale: 'en',
    onApplyWallpaper: () => { calls += 1; return new Promise((resolve) => { release = resolve; }); }
  }));
  const first = card.apply();
  await tick();
  assert.equal(card.getSnapshot().busy, 'apply');
  assert.equal(find(card.root, 'apply').disabled, true);
  assert.equal(find(card.root, 'reveal').disabled, true);
  assert.equal(find(card.root, 'apply').textContent, slice.en.QUIET_WISDOM_WALLPAPER_CARD_APPLYING);
  assert.equal(card.root.getAttribute('aria-busy'), 'true');
  find(card.root, 'apply').click();
  const second = await card.apply();
  assert.equal(second.status, 'busy');
  assert.equal(calls, 1);
  release({ ok: true });
  await first;
  assert.equal(card.getSnapshot().busy, null);
  assert.equal(find(card.root, 'apply').disabled, false);
  assert.equal(find(card.root, 'apply').textContent, 'Set as desktop wallpaper');
});

test('setLocale switches EN / JA / ZH copy', (t) => {
  const env = setup(t);
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, { locale: 'en' }));
  for (const lang of ['en', 'ja', 'zh']) {
    card.setLocale(lang);
    assert.equal(card.root.getAttribute('lang'), lang);
    assert.equal(find(card.root, 'apply').textContent, slice[lang].QUIET_WISDOM_WALLPAPER_CARD_APPLY);
    assert.equal(find(card.root, 'reveal').textContent, slice[lang].QUIET_WISDOM_WALLPAPER_CARD_REVEAL);
    assert.equal(find(card.root, 'reset').textContent, slice[lang].QUIET_WISDOM_WALLPAPER_CARD_RESET);
    assert.equal(card.getSnapshot().locale, lang);
  }
  card.setLocale('ja-JP');
  assert.equal(card.getSnapshot().locale, 'ja');
  card.update({ locale: 'zh-Hans' });
  assert.equal(card.getSnapshot().locale, 'zh');
});

test('destroy removes listeners and the root; recreating on the same container cleans up', (t) => {
  const env = setup(t);
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, { locale: 'en' }));
  assert.ok(listenerCount(card.root) >= 9);
  const again = env.track(createQuietWisdomWallpaperCardUI(env.host, { locale: 'en' }));
  assert.equal(card.getSnapshot().destroyed, true);
  assert.equal(env.host.children.length, 1);
  assert.equal(env.host.children[0], again.root);
  const root = again.root;
  again.destroy();
  assert.equal(listenerCount(root), 0);
  assert.equal(env.host.children.length, 0);
  again.destroy();
  again.setLocale('ja');
  again.update({ palette: 'morning-mist' });
  assert.equal(again.getSnapshot().destroyed, true);
});

test('a pending action that settles after destroy does not touch the DOM', async (t) => {
  const env = setup(t);
  let release;
  const card = env.track(createQuietWisdomWallpaperCardUI(env.host, {
    locale: 'en',
    onApplyWallpaper: () => new Promise((resolve) => { release = resolve; })
  }));
  const pending = card.apply();
  await tick();
  card.destroy();
  release({ ok: true });
  const res = await pending;
  assert.equal(res.status, 'destroyed');
});

test('button styles use warm ochre-gold primary and warm frosted beige secondary', () => {
  const css = quietWisdomWallpaperCardCss();
  assert.ok(css.includes(PRIMARY_BTN_BG));
  assert.ok(css.includes(PRIMARY_BTN_TEXT));
  assert.ok(css.includes(SECONDARY_BTN_BG));
  assert.ok(css.includes(SECONDARY_BTN_TEXT));
  const backgrounds = [...css.matchAll(/background:\s*([^;]+);/g)].map((m) => m[1].toLowerCase());
  for (const bg of backgrounds) {
    assert.doesNotMatch(bg, /#2c1f14|#000\b|black|#1f|#2b|#1a|mint|#7f|#8f|teal/);
  }
  assert.doesNotMatch(css, /position:\s*fixed/);
});

test('locale slice is complete for EN / JA / ZH and English copy has no religious words or Badge', () => {
  const keys = Object.keys(slice.en).sort();
  assert.ok(keys.length >= 20);
  for (const lang of ['en', 'zh', 'ja']) {
    assert.deepEqual(Object.keys(slice[lang]).sort(), keys);
    for (const key of keys) {
      assert.match(key, /^QUIET_WISDOM_WALLPAPER_CARD_[A-Z_]+$/);
      assert.equal(typeof slice[lang][key], 'string');
      assert.ok(slice[lang][key].trim().length > 0);
    }
  }
  for (const key of keys) {
    assert.match(slice.ja[key], /[\u3040-\u30FF\u3400-\u9FFF]/);
    assert.notEqual(slice.ja[key], slice.en[key]);
    assert.doesNotMatch(slice.en[key], /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|sutras?|mantras?|monks?|karma|nirvana|enlighten\w*|dharma|prayers?|bless\w*|badge)\b/i);
    for (const lang of ['en', 'zh', 'ja']) assert.doesNotMatch(slice[lang][key], /badge/i);
  }
});
