/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/apple-widget-card.json' with { type: 'json' };
import { PRIMARY_BTN_BG, PRIMARY_BTN_TEXT, SECONDARY_BTN_BG } from './buttonStyles.js';
import {
  appleWidgetCardCss,
  appleWidgetCardText,
  buildAppleWidgetPreview,
  createAppleWidgetCardUI,
  splitAppleWidgetCardJapanese
} from './AppleWidgetCardUI.js';

class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.listeners = {};
    this.style = {};
    this.className = '';
    this.hidden = false;
    this.disabled = false;
    this._text = '';
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  set innerHTML(_) { throw new Error('innerHTML must not be used'); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  remove() {
    if (!this.parentNode) return;
    this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    this.parentNode = null;
  }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  removeEventListener(t, fn) { this.listeners[t] = (this.listeners[t] || []).filter((f) => f !== fn); }
  listenerCount() { return Object.values(this.listeners).reduce((n, l) => n + l.length, 0); }
  dispatch(t) { for (const fn of [...(this.listeners[t] || [])]) fn({ target: this, currentTarget: this }); }
  click() { this.dispatch('click'); }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  querySelectorAll(sel) {
    const attr = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel);
    return this.descendants().filter((e) => {
      if (!attr) return e.tagName.toLowerCase() === sel;
      const value = e.getAttribute(attr[1]);
      return value !== null && (attr[2] === undefined || value === attr[2]);
    });
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

const SNAPSHOT = Object.freeze({
  lastPracticeTitle: 'Morning sit',
  lastPracticeAt: '2026-12-29T08:30:00+08:00',
  quote: 'One quiet breath is enough.',
  dayPhase: 'morning'
});

function mount(options = {}) {
  const doc = { documentElement: { lang: 'en' }, createElement: (tag) => new El(tag, doc) };
  const container = doc.createElement('div');
  const ui = createAppleWidgetCardUI({ container, snapshot: SNAPSHOT, windowObj: {}, ...options });
  const find = (id) => ui.element.querySelector('[data-testid="' + id + '"]');
  return {
    doc,
    container,
    ui,
    find,
    practice: find('apple-widget-card-practice'),
    time: find('apple-widget-card-time'),
    quote: find('apple-widget-card-quote'),
    phase: find('apple-widget-card-phase'),
    privacy: find('apple-widget-card-privacy'),
    sync: find('apple-widget-card-sync'),
    guideBtn: find('apple-widget-card-guide-toggle'),
    guide: find('apple-widget-card-guide'),
    status: find('apple-widget-card-status')
  };
}

function assertLocalTime(actual, tag) {
  const date = new Date(SNAPSHOT.lastPracticeAt);
  const expected = new Intl.DateTimeFormat(tag, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  }).format(date);
  assert.ok(actual.trim().length > 0);
  assert.equal(actual, expected);
  assert.ok(!actual.includes(SNAPSHOT.lastPracticeAt));
  assert.ok(!actual.includes(date.toISOString()));
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('slice has matching EN/JA/ZH keys and no Badge wording', () => {
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  for (const loc of ['en', 'ja', 'zh']) {
    for (const key of keys) {
      assert.match(key, /^APPLE_WIDGET_CARD_[A-Z0-9_]+$/);
      assert.doesNotMatch(slice[loc][key], /badge/i);
    }
  }
  assert.equal(appleWidgetCardText('APPLE_WIDGET_CARD_TITLE', 'ja'), slice.ja.APPLE_WIDGET_CARD_TITLE);
  assert.equal(appleWidgetCardText('APPLE_WIDGET_CARD_MISSING', 'ja'), 'APPLE_WIDGET_CARD_MISSING');
});

test('previews the four de-identified fields and the privacy note', () => {
  const m = mount();
  assert.equal(m.practice.textContent, 'Morning sit');
  assert.match(m.time.textContent, /2026/);
  assertLocalTime(m.time.textContent, 'en-US');
  assert.equal(m.quote.textContent, 'One quiet breath is enough.');
  assert.equal(m.phase.textContent, 'Morning');
  assert.equal(m.privacy.textContent, slice.en.APPLE_WIDGET_CARD_PRIVACY);
  assert.match(m.privacy.textContent, /journal/);
  const fields = m.ui.element.querySelectorAll('[data-widget-field]').map((e) => e.getAttribute('data-widget-field'));
  assert.deepEqual(fields, ['lastPracticeTitle', 'lastPracticeAt', 'quote', 'dayPhase']);
});

test('bounds title to 60 and quote to 140 characters and drops extra fields', () => {
  const p = buildAppleWidgetPreview({
    ...SNAPSHOT,
    lastPracticeTitle: 'a'.repeat(90),
    quote: 'word '.repeat(60),
    journalText: 'secret diary',
    remainingMinutes: 12
  });
  assert.ok(Array.from(p.lastPracticeTitle).length <= 60);
  assert.ok(Array.from(p.quote).length <= 140);
  assert.deepEqual(Object.keys(p).sort(), ['dayPhase', 'lastPracticeAt', 'lastPracticeTitle', 'quote']);
});

test('missing or damaged data shows gentle placeholders', () => {
  for (const bad of [undefined, null, 'broken', 42, [], () => { throw new Error('read failed'); }]) {
    const m = mount({ snapshot: bad });
    assert.equal(m.practice.textContent, slice.en.APPLE_WIDGET_CARD_EMPTY_PRACTICE);
    assert.equal(m.time.textContent, slice.en.APPLE_WIDGET_CARD_EMPTY_TIME);
    assert.equal(m.quote.textContent, slice.en.APPLE_WIDGET_CARD_EMPTY_QUOTE);
    assert.equal(m.phase.textContent, slice.en.APPLE_WIDGET_CARD_EMPTY_PHASE);
    assert.equal(m.practice.getAttribute('data-empty'), 'true');
  }
  const m = mount({ snapshot: { ...SNAPSHOT, lastPracticeAt: 'not a date', dayPhase: 'noon' } });
  assert.equal(m.time.textContent, slice.en.APPLE_WIDGET_CARD_EMPTY_TIME);
  assert.equal(m.phase.textContent, slice.en.APPLE_WIDGET_CARD_EMPTY_PHASE);
  const g = mount({ getSnapshot: () => SNAPSHOT });
  assert.equal(g.practice.textContent, 'Morning sit');
});

test('crisis and private content never appears in the preview or sync payload', async () => {
  const cases = [
    { ...SNAPSHOT, quote: 'I want to kill myself' },
    { ...SNAPSHOT, lastPracticeTitle: '死にたい' },
    { ...SNAPSHOT, quote: '我想自杀' },
    { ...SNAPSHOT, quote: { text: 'A calm line', isPrivate: true } },
    { ...SNAPSHOT, lastPracticeTitle: 'Evening note', lastPracticeTitleRoute: 'safety_redirect' },
    { ...SNAPSHOT, quote: 'Evening note', source: 'journal' },
    { ...SNAPSHOT, quote: 'Evening note', journalText: 'Evening note' }
  ];
  for (const snapshot of cases) {
    const calls = [];
    const m = mount({ snapshot, onSyncWidget: (p) => { calls.push(p); } });
    const shown = m.ui.element.textContent;
    for (const secret of ['kill myself', '死にたい', '我想自杀', 'A calm line', 'Evening note']) {
      assert.ok(!shown.includes(secret), secret + ' leaked for ' + JSON.stringify(snapshot));
    }
    await m.ui.sync();
    const payload = JSON.stringify(calls[0]);
    for (const secret of ['kill myself', '死にたい', '我想自杀', 'A calm line', 'Evening note', 'journal']) {
      assert.ok(!payload.includes(secret), secret + ' leaked into payload');
    }
  }
  const priv = mount({ snapshot: { ...SNAPSHOT, isPrivate: true } });
  assert.equal(priv.practice.textContent, slice.en.APPLE_WIDGET_CARD_EMPTY_PRACTICE);
  assert.equal(priv.quote.textContent, slice.en.APPLE_WIDGET_CARD_EMPTY_QUOTE);
});

test('buttons use warm ochre gold primary and warm cream secondary styles', () => {
  const m = mount();
  assert.equal(m.sync.style.background, PRIMARY_BTN_BG);
  assert.equal(m.sync.style.background, 'linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)');
  assert.equal(m.sync.style.color, PRIMARY_BTN_TEXT);
  assert.equal(m.sync.style.color, '#fffaf2');
  assert.equal(m.guideBtn.style.background, SECONDARY_BTN_BG);
  assert.equal(m.sync.textContent, 'Sync widget snapshot');
  assert.equal(m.guideBtn.textContent, 'See how to add the widget');
  const css = appleWidgetCardCss();
  assert.doesNotMatch(css, /position:\s*fixed/);
  assert.doesNotMatch(css, /:lang\(ja\)[^{]*\{[^}]*overflow-wrap:\s*anywhere/);
  const source = readFileSync(new URL('./AppleWidgetCardUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /innerHTML/);
  assert.doesNotMatch(source, /isOpen/);
  assert.doesNotMatch(source, /focus-tiger\.[a-z0-9-]+\.v\d/);
  assert.doesNotMatch(source, /core\/appleWidget/);
  assert.doesNotMatch(source, /localStorage/);
});

test('sync calls injected onSyncWidget with the sanitized four-field payload', async () => {
  const calls = [];
  const m = mount({ onSyncWidget: async (p) => { calls.push(p); return { ok: true }; }, desktopShell: { writeWidgetSnapshot: () => { throw new Error('should not be called'); } } });
  m.sync.click();
  await tick();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], {
    lastPracticeTitle: 'Morning sit',
    lastPracticeAt: '2026-12-29T00:30:00.000Z',
    quote: 'One quiet breath is enough.',
    dayPhase: 'morning'
  });
  assert.equal(m.status.textContent, slice.en.APPLE_WIDGET_CARD_STATUS_SYNCED);
  assert.equal(m.sync.disabled, false);
});

test('sync falls back to desktopShell and window desktopShell writeWidgetSnapshot', async () => {
  const a = [];
  const m1 = mount({ desktopShell: { writeWidgetSnapshot(p) { a.push(p); return Promise.resolve({ ok: true }); } } });
  assert.deepEqual(await m1.ui.sync(), { status: 'synced' });
  assert.equal(a.length, 1);

  const b = [];
  const m2 = mount({ windowObj: { desktopShell: { writeWidgetSnapshot(p) { b.push(p); } } } });
  assert.deepEqual(await m2.ui.sync(), { status: 'synced' });
  assert.equal(b.length, 1);
  assert.equal(m2.status.textContent, slice.en.APPLE_WIDGET_CARD_STATUS_SYNCED);
});

test('web or unavailable desktop bridge shows a gentle localized note', async () => {
  for (const options of [{}, { windowObj: {} }, { windowObj: { desktopShell: {} } }, { desktopShell: { writeWidgetSnapshot: 'nope' } }]) {
    const m = mount({ ...options, locale: 'ja' });
    assert.deepEqual(await m.ui.sync(), { status: 'unavailable' });
    assert.equal(m.status.textContent, slice.ja.APPLE_WIDGET_CARD_STATUS_UNAVAILABLE);
  }
});

test('sync failure, throw or rejection shows a gentle note without raw errors', async () => {
  const failures = [
    () => ({ ok: false, error: 'EACCES /Users/secret' }),
    () => false,
    () => { throw new Error('IPC exploded'); },
    () => Promise.reject(new Error('IPC rejected'))
  ];
  for (const onSyncWidget of failures) {
    const m = mount({ onSyncWidget, locale: 'zh' });
    assert.deepEqual(await m.ui.sync(), { status: 'failed' });
    assert.equal(m.status.textContent, slice.zh.APPLE_WIDGET_CARD_STATUS_FAILED);
    assert.doesNotMatch(m.status.textContent, /EACCES|IPC|secret/);
    assert.equal(m.sync.disabled, false);
  }
});

test('add-widget guide expands and collapses with aria-expanded', () => {
  const m = mount();
  assert.equal(m.guideBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(m.guide.hidden, true);
  m.guideBtn.click();
  assert.equal(m.guideBtn.getAttribute('aria-expanded'), 'true');
  assert.equal(m.guide.hidden, false);
  assert.equal(m.guide.getAttribute('hidden'), null);
  assert.ok(m.guide.textContent.includes(slice.en.APPLE_WIDGET_CARD_GUIDE_STEP1));
  m.guideBtn.click();
  assert.equal(m.guideBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(m.guide.hidden, true);
  assert.equal(m.ui.isGuideShown(), false);
});

test('setLocale switches EN/JA/ZH copy and localizes day phase', () => {
  const m = mount({ snapshot: { ...SNAPSHOT, dayPhase: 'evening' } });
  m.ui.setLocale('ja-JP');
  assertLocalTime(m.time.textContent, 'ja-JP');
  assert.equal(m.ui.getLocale(), 'ja');
  assert.equal(m.ui.element.getAttribute('lang'), 'ja');
  assert.equal(m.sync.textContent, slice.ja.APPLE_WIDGET_CARD_SYNC);
  assert.equal(m.phase.textContent, '夕方');
  assert.equal(m.privacy.textContent, slice.ja.APPLE_WIDGET_CARD_PRIVACY);
  const phrases = m.privacy.querySelectorAll('span');
  assert.ok(phrases.length >= 2, 'Japanese copy is grouped into phrases');
  assert.equal(phrases.map((s) => s.textContent).join(''), slice.ja.APPLE_WIDGET_CARD_PRIVACY);

  m.ui.setLocale('zh');
  assertLocalTime(m.time.textContent, 'zh-CN');
  assert.equal(m.sync.textContent, slice.zh.APPLE_WIDGET_CARD_SYNC);
  assert.equal(m.phase.textContent, '傍晚');
  assert.equal(m.privacy.querySelectorAll('span').length, 0);

  m.ui.setLocale('fr');
  assertLocalTime(m.time.textContent, 'en-US');
  assert.equal(m.ui.getLocale(), 'en');
  assert.equal(m.phase.textContent, 'Evening');
});

test('Japanese phrases keep ここに and 十分です together', () => {
  const parts = splitAppleWidgetCardJapanese('ここに、十分です。');
  assert.equal(parts.join(''), 'ここに、十分です。');
  assert.ok(parts.some((p) => p.startsWith('ここに')), JSON.stringify(parts));
  assert.ok(parts.some((p) => p.includes('十分です')), JSON.stringify(parts));
});

test('refresh and update replace the preview; destroy removes the card and listeners', () => {
  const m = mount();
  m.ui.refresh({ ...SNAPSHOT, lastPracticeTitle: 'Evening sit', dayPhase: 'night' });
  assert.equal(m.practice.textContent, 'Evening sit');
  assert.equal(m.phase.textContent, 'Night');
  m.ui.update({ ...SNAPSHOT, quote: 'Slow is fine.' });
  assert.equal(m.quote.textContent, 'Slow is fine.');
  assert.equal(m.ui.getPreview().quote, 'Slow is fine.');
  m.ui.refresh();
  assert.equal(m.quote.textContent, 'Slow is fine.');

  m.ui.destroy();
  assert.equal(m.container.children.length, 0);
  assert.equal(m.sync.listenerCount(), 0);
  assert.equal(m.guideBtn.listenerCount(), 0);
  m.ui.destroy();
  m.ui.setLocale('ja');
  m.guideBtn.click();
  assert.equal(m.guideBtn.getAttribute('aria-expanded'), 'false');
});
