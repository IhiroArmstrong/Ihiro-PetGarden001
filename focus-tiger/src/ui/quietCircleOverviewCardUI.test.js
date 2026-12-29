/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/quiet-circle-overview-card.json' with { type: 'json' };
import {
  createQuietCircleOverviewCardUI,
  quietCircleOverviewCardCss,
  QUIET_CIRCLE_PRESENCE_STATES
} from './QuietCircleOverviewCardUI.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG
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
    this.id = '';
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
  insertBefore(c, ref) {
    if (c.parentNode) c.parentNode.removeChild(c);
    const index = this.children.indexOf(ref);
    c.parentNode = this;
    if (index < 0) this.children.push(c);
    else this.children.splice(index, 0, c);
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
  const doc = { createElement: (tag) => new El(tag, doc), activeElement: null };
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
  });
  return { doc, host, track };
}

const find = (root, name) => root?.querySelector('[data-qco="' + name + '"]') || null;
const listenerCount = (root) => [root, ...root.descendants()]
  .reduce((sum, el) => sum + [...el.listeners.values()].reduce((n, list) => n + list.length, 0), 0);
const serialized = (root) => [root, ...root.descendants()]
  .filter((el) => el.tagName !== 'STYLE')
  .map((el) => JSON.stringify({ text: el._text, attrs: el.attrs }))
  .join('\n');

const PRIVATE = {
  rank: 'FORBIDDEN_RANK',
  streak: 'FORBIDDEN_STREAK',
  points: 'FORBIDDEN_POINTS',
  personalMinutes: 'FORBIDDEN_PERSONAL_MINUTES',
  confideText: 'FORBIDDEN_CONFIDE',
  journalText: 'FORBIDDEN_JOURNAL',
  crisisText: 'FORBIDDEN_CRISIS'
};

test('overview shows visited today, sitting together now, public seats and four presence states', (t) => {
  const env = setup(t);
  const card = env.track(createQuietCircleOverviewCardUI(env.host, {
    locale: 'en',
    visitedToday: 9,
    sittingNow: 4,
    seats: [
      ...QUIET_CIRCLE_PRESENCE_STATES.map((presenceState, i) => ({ displayName: 'Friend ' + (i + 1), presenceState })),
      { nickname: 'Friend 5', status: 'sitting' }
    ]
  }));
  const root = card.element;
  assert.equal(root.parentNode, env.host);
  assert.equal(root.getAttribute('data-testid'), 'quiet-circle-overview-card');
  assert.equal(root.getAttribute('aria-label'), 'The Quiet Circle');
  assert.match(find(root, 'visited-today').textContent, /Visited today\s+9/);
  assert.match(find(root, 'sitting-now').textContent, /Sitting together now\s+4/);
  assert.match(find(root, 'public-seats').textContent, /Public seats\s+5/);

  const seats = root.querySelectorAll('.qco-seat');
  assert.deepEqual(seats.map((s) => s.getAttribute('data-presence')), ['sitting', 'breathing', 'reflecting', 'finished', 'sitting']);
  assert.deepEqual(seats.map((s) => s.getAttribute('aria-label')), [
    'Friend 1: Sitting', 'Friend 2: Breathing', 'Friend 3: Reflecting', 'Friend 4: Finished', 'Friend 5: Sitting'
  ]);
  assert.match(seats[1].textContent, /Friend 2\s+Breathing/);
  for (const seat of seats) {
    assert.equal(seat.querySelectorAll('button').length, 0);
    assert.equal(listenerCount(seat), 0);
  }

  const legend = root.querySelectorAll('.qco-legend-item');
  assert.deepEqual(legend.map((l) => l.getAttribute('data-presence')), ['sitting', 'breathing', 'reflecting', 'finished']);
  assert.deepEqual(legend.map((l) => l.getAttribute('aria-label')), [
    'Sitting: 2', 'Breathing: 1', 'Reflecting: 1', 'Finished: 1'
  ]);
  assert.equal(root.querySelector('.qco-empty').hidden, true);
});

test('overview offers 5, 10 and 20 minute Sit Together entries and hands callbacks to the caller', (t) => {
  const env = setup(t);
  const calls = [];
  const joins = [];
  const card = env.track(createQuietCircleOverviewCardUI(env.host, {
    locale: 'en',
    onSitTogether: (detail) => calls.push(detail),
    onJoinSitTogether: (detail) => joins.push(detail)
  }));
  const root = card.element;
  assert.equal(find(root, 'duration-10').getAttribute('aria-pressed'), 'true');
  find(root, 'duration-5').click();
  assert.equal(find(root, 'duration-5').getAttribute('aria-pressed'), 'true');
  assert.equal(find(root, 'duration-10').getAttribute('aria-pressed'), 'false');
  find(root, 'sit-together').click();
  find(root, 'duration-20').click();
  find(root, 'sit-together').click();
  assert.deepEqual(calls, [
    { durationMin: 5, mode: 'start' },
    { durationMin: 20, mode: 'start' }
  ]);
  assert.equal(find(root, 'sit-together').textContent, 'Sit Together');

  card.update({ activeSession: { durationMin: 10 } });
  assert.equal(find(root, 'sit-together').textContent, 'Join now');
  assert.equal(find(root, 'duration-10').getAttribute('aria-pressed'), 'true');
  assert.equal(find(root, 'duration-20').disabled, true);
  find(root, 'duration-5').click();
  find(root, 'sit-together').click();
  assert.deepEqual(joins, [{ durationMin: 10, mode: 'join' }]);
  assert.equal(calls.length, 2);

  card.update({ hasActiveSession: false, activeSession: null });
  assert.equal(find(root, 'sit-together').textContent, 'Sit Together');
  assert.equal(find(root, 'duration-5').disabled, false);
});

test('overview drops private companions, gamification and private text', (t) => {
  const env = setup(t);
  const card = env.track(createQuietCircleOverviewCardUI(env.host, {
    locale: 'en',
    ...PRIVATE,
    visitedToday: '3',
    sittingNow: -2,
    seats: [
      { displayName: 'Public', status: 'sitting', ...PRIVATE },
      { displayName: 'Hidden person', status: 'sitting', isPublic: false },
      { displayName: 'Another hidden', status: 'breathing', visibility: 'private' },
      { displayName: PRIVATE.crisisText, status: 'reflecting' },
      { displayName: 'Unknown state', status: 'speaking' },
      { displayName: '<b>Plain</b>', status: 'finished' }
    ]
  }));
  const output = serialized(card.element);
  for (const value of Object.values(PRIVATE)) assert.equal(output.includes(value), false, value);
  assert.doesNotMatch(output, /Hidden person|Another hidden|Unknown state/);
  assert.match(find(card.element, 'sitting-now').textContent, /0/);
  assert.match(find(card.element, 'visited-today').textContent, /3/);
  // A public seat whose name repeats private text stays visible, but the name is blanked.
  assert.match(find(card.element, 'public-seats').textContent, /3/);
  const names = card.element.querySelectorAll('.qco-seat-name').map((n) => n.textContent);
  assert.deepEqual(names, ['Public', 'A quiet companion', '<b>Plain</b>']);

  card.update({ seats: [] });
  assert.equal(card.element.querySelectorAll('.qco-seat').length, 0);
  assert.equal(card.element.querySelector('.qco-empty').hidden, false);
  assert.match(card.element.querySelector('.qco-empty').textContent, /quiet seat is waiting/);
});

test('overview caps visible seats, reports the rest and honours an explicit public seat count', (t) => {
  const env = setup(t);
  const seats = Array.from({ length: 15 }, (_, i) => ({ displayName: 'P' + i, status: i % 2 ? 'breathing' : 'sitting' }));
  const card = env.track(createQuietCircleOverviewCardUI(env.host, { locale: 'en', seats }));
  assert.equal(card.element.querySelectorAll('.qco-seat').length, 12);
  assert.match(find(card.element, 'public-seats').textContent, /15/);
  const more = card.element.querySelector('.qco-more');
  assert.equal(more.hidden, false);
  assert.equal(more.textContent, 'And 3 more sharing this quiet time.');
  const legend = card.element.querySelectorAll('.qco-legend-item').map((l) => l.getAttribute('aria-label'));
  assert.deepEqual(legend.slice(0, 2), ['Sitting: 8', 'Breathing: 7']);

  card.update({ publicSeats: 20 });
  assert.match(find(card.element, 'public-seats').textContent, /20/);
  assert.equal(more.textContent, 'And 8 more sharing this quiet time.');
  assert.equal(card.getSnapshot().publicSeats, 20);
});

test('overview renders untrusted strings as text, switches locale and cleans up', (t) => {
  const env = setup(t);
  const xss = '<img src=x onerror="alert(1)">';
  const card = env.track(createQuietCircleOverviewCardUI(env.host, {
    locale: 'en',
    seats: [{ displayName: xss, status: 'sitting' }]
  }));
  const root = card.element;
  assert.equal(root.querySelector('.qco-seat-name').textContent, xss);
  assert.equal(root.querySelectorAll('img').length, 0);

  card.setLocale('ja');
  assert.equal(root.getAttribute('lang'), 'ja');
  assert.equal(root.querySelector('.qco-title').textContent, slice.ja.QUIET_CIRCLE_OVERVIEW_TITLE);
  assert.equal(find(root, 'sit-together').textContent, slice.ja.QUIET_CIRCLE_OVERVIEW_SIT_TOGETHER);
  card.setLocale('zh-CN');
  assert.equal(root.querySelector('.qco-title').textContent, slice.zh.QUIET_CIRCLE_OVERVIEW_TITLE);

  const again = env.track(createQuietCircleOverviewCardUI(env.host, { locale: 'en' }));
  assert.equal(env.host.children.length, 1, 'remount on one container reuses the root');
  assert.equal(again.element, root);
  again.destroy();
  assert.equal(env.host.children.length, 0);
  assert.equal(listenerCount(root), 0);
  again.update({ visitedToday: 5 });
  find(root, 'sit-together')?.click();
});

test('overview uses warm rice-paper styling and shared warm button tokens', () => {
  const css = quietCircleOverviewCardCss();
  assert.ok(css.includes(PRIMARY_BTN_BG));
  assert.ok(css.includes(PRIMARY_BTN_TEXT));
  assert.ok(css.includes(SECONDARY_BTN_BG));
  assert.match(css, /rgba\(255, 252, 245, 0\.90\)/);
  assert.match(css, /backdrop-filter:/);
  assert.doesNotMatch(css, /background(?:-color)?:\s*#2c1f14/i);
  assert.doesNotMatch(css, /#(?:000|000000|111|1a1a1a|22c55e|10b981|16a34a|4ade80|2dd4bf)\b/i);
  assert.doesNotMatch(css, /position\s*:\s*fixed/);
  const source = readFileSync(new URL('./QuietCircleOverviewCardUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /localStorage|sessionStorage|fetch\(|XMLHttpRequest|innerHTML/);
});

test('overview locale slice is complete, calm and non-religious in English', () => {
  assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
  const keys = Object.keys(slice.en).sort();
  for (const lang of ['ja', 'zh']) assert.deepEqual(Object.keys(slice[lang]).sort(), keys);
  const banned = /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|sutras?|mantras?|monks?|karma|nirvana|dharma|prayers?|pray|bless\w*|worship\w*|sangha|zazen|badge)\b/i;
  const competitive = /\b(rank|ranking|leaderboard|streak|points|check-in)\b/i;
  const source = readFileSync(new URL('./QuietCircleOverviewCardUI.js', import.meta.url), 'utf8');
  for (const key of keys) {
    assert.match(key, /^QUIET_CIRCLE_OVERVIEW_[A-Z0-9_]+$/);
    const params = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const lang of ['en', 'ja', 'zh']) {
      assert.ok(slice[lang][key].trim(), lang + ':' + key);
      assert.deepEqual(params(slice[lang][key]), params(slice.en[key]));
    }
    assert.notEqual(slice.ja[key], slice.en[key]);
    assert.match(slice.ja[key], /[\u3040-\u30ff\u3400-\u9fff]/);
    assert.match(slice.zh[key], /[\u3400-\u9fff]/);
    assert.doesNotMatch(slice.en[key], banned);
    assert.doesNotMatch(slice.en[key], competitive);
    assert.ok(source.includes("'" + key.replace('QUIET_CIRCLE_OVERVIEW_', '') + "'"), 'unused key ' + key);
  }
});
