/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/quiet-circle-shared-practice.json' with { type: 'json' };
import {
  createQuietCircleHomeRailCardUI,
  quietCircleHomeRailCardCss,
  QUIET_CIRCLE_PRESENCE_STATES
} from './QuietCircleHomeRailCardUI.js';
import {
  createQuietCircleWelcomeModal,
  createQuietCircleMemorialModal,
  quietCircleWelcomeAndMemorialCss
} from './QuietCircleWelcomeAndMemorialUI.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';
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
    this.value = '';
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
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') this.id = String(v);
  }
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
    if (!event.target) event.target = this;
    for (const fn of [...(this.listeners.get(event.type) || [])]) fn(event);
    return !event.defaultPrevented;
  }
  fire(type, extra = {}) {
    const event = {
      type,
      target: this,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() {},
      ...extra
    };
    this.dispatchEvent(event);
    return event;
  }
  click() { if (!this.disabled) return this.fire('click'); return null; }
  focus() { this.ownerDocument.activeElement = this; }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const full = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
    if (full) return this.getAttribute(full[1]) === full[2];
    const attr = /^\[([\w-]+)\]$/.exec(sel);
    if (attr) return this.getAttribute(attr[1]) !== null;
    return this.tagName.toLowerCase() === sel;
  }
  querySelector(sel) { return this.descendants().find((e) => e.matches(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((e) => e.matches(sel)); }
}

function setup(t) {
  const previousDocument = globalThis.document;
  const listeners = new El('document', null);
  const doc = {
    createElement: (tag) => new El(tag, doc),
    addEventListener: (...args) => listeners.addEventListener(...args),
    removeEventListener: (...args) => listeners.removeEventListener(...args),
    getElementById(id) {
      return [doc.head, doc.body, ...doc.head.descendants(), ...doc.body.descendants()]
        .find((e) => e.id === id) || null;
    },
    activeElement: null,
    listeners: listeners.listeners
  };
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  const rail = doc.createElement('div');
  const overlay = doc.createElement('div');
  overlay.setAttribute('id', 'ui-overlay');
  doc.body.appendChild(rail);
  doc.body.appendChild(overlay);
  globalThis.document = doc;
  resetOverlayEscapeStackForTests();

  const created = [];
  const track = (instance) => { created.push(instance); return instance; };
  t.after(() => {
    for (const instance of created) instance.destroy();
    resetOverlayEscapeStackForTests();
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  });
  const escape = () => {
    const event = {
      type: 'keydown', key: 'Escape', defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() {}
    };
    listeners.dispatchEvent(event);
    return event;
  };
  return { doc, rail, overlay, track, escape };
}

const find = (root, name) => root?.querySelector('[data-qc="' + name + '"]') || null;
const listenerCount = (root) => [root, ...root.descendants()]
  .reduce((sum, el) => sum + [...el.listeners.values()].reduce((n, list) => n + list.length, 0), 0);
const serialized = (root) => [root, ...root.descendants()]
  .filter((el) => el.tagName !== 'STYLE')
  .map((el) => JSON.stringify({ text: el._text, attrs: el.attrs, value: el.value }))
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
function assertPrivateAbsent(root) {
  const output = serialized(root);
  for (const value of Object.values(PRIVATE)) assert.equal(output.includes(value), false, value);
}

const XSS = '<img src=x onerror="alert(1)"><script>alert(2)</script>';

test('home card renders aggregate counts and four display-only silent states', (t) => {
  const env = setup(t);
  let calls = 0;
  const card = env.track(createQuietCircleHomeRailCardUI(env.rail, {
    locale: 'en',
    visitedToday: 8,
    sittingNow: 3,
    companions: QUIET_CIRCLE_PRESENCE_STATES.map((status, i) => ({ displayName: 'Friend ' + (i + 1), status })),
    onJoinSitTogether() { calls += 1; },
    onOpenCircle() { calls += 1; }
  }));
  const root = card.element;
  assert.equal(root.getAttribute('aria-label'), 'The Quiet Circle');
  assert.match(find(root, 'visited-today').textContent, /Visited today\s+8/);
  assert.match(find(root, 'sitting-now').textContent, /Sitting quietly now\s+3/);
  const seats = root.querySelectorAll('.qc-seat');
  assert.deepEqual(seats.map((s) => s.getAttribute('data-presence')), ['sitting', 'breathing', 'reflecting', 'finished']);
  assert.deepEqual(seats.map((s) => s.getAttribute('aria-label')), [
    'Friend 1: Sitting', 'Friend 2: Breathing', 'Friend 3: Reflecting', 'Friend 4: Finished'
  ]);
  for (const seat of seats) {
    assert.equal(seat.tagName, 'LI');
    assert.equal(seat.getAttribute('tabindex'), null);
    assert.equal(seat.querySelectorAll('button').length, 0);
    assert.equal(listenerCount(seat), 0);
    seat.click();
    seat.fire('keydown', { key: 'Enter' });
  }
  assert.equal(calls, 0);
  assert.equal(root.querySelector('.qc-greeting').textContent, slice.en.QUIET_CIRCLE_SHARED_GREETING);
});

test('home card selects 5, 10 and 20 minutes and calls join and open', (t) => {
  const env = setup(t);
  const joins = [];
  const opens = [];
  const card = env.track(createQuietCircleHomeRailCardUI(env.rail, {
    locale: 'en',
    onJoinSitTogether: (payload) => joins.push(payload),
    onOpenCircle: (...args) => opens.push(args)
  }));
  const root = card.element;
  assert.equal(find(root, 'join-sit-together').textContent, 'Sit Together');
  for (const durationMin of [5, 10, 20]) {
    find(root, 'duration-' + durationMin).click();
    assert.equal(find(root, 'duration-' + durationMin).getAttribute('aria-pressed'), 'true');
    assert.equal(root.querySelectorAll('.qc-duration').filter((b) => b.getAttribute('aria-pressed') === 'true').length, 1);
    find(root, 'join-sit-together').click();
  }
  assert.deepEqual(joins, [{ durationMin: 5 }, { durationMin: 10 }, { durationMin: 20 }]);
  find(root, 'open-circle').click();
  assert.deepEqual(opens, [[]]);

  card.update({ durationMin: 7 });
  find(root, 'join-sit-together').click();
  assert.deepEqual(joins.at(-1), { durationMin: 20 });

  card.update({ activeSession: { durationMin: 5 } });
  assert.equal(find(root, 'join-sit-together').textContent, 'Join now');
  find(root, 'duration-20').click();
  find(root, 'join-sit-together').click();
  assert.deepEqual(joins.at(-1), { durationMin: 5 });
  card.update({ activeSession: null });
  assert.equal(find(root, 'join-sit-together').textContent, 'Sit Together');
  assert.equal(find(root, 'duration-20').getAttribute('aria-pressed'), 'true');
});

test('home card reuses DOM, changes locale and cleans up on destruction', (t) => {
  const env = setup(t);
  let locale = 'en';
  let opens = 0;
  const card = env.track(createQuietCircleHomeRailCardUI(env.rail, {
    localeResolver: () => locale,
    visitedToday: 1,
    companions: [{ nickname: 'Aki', presenceState: 'sitting' }]
  }));
  const root = card.element;
  const seat = root.querySelector('.qc-seat');
  const listeners = listenerCount(root);
  for (let i = 0; i < 5; i += 1) {
    card.update({ visitedToday: i + 2, companions: [{ nickname: 'Aki', presenceState: 'breathing' }] });
  }
  assert.equal(card.element, root);
  assert.equal(root.querySelector('.qc-seat'), seat);
  assert.equal(listenerCount(root), listeners);
  assert.match(find(root, 'visited-today').textContent, /6/);

  locale = 'ja';
  card.update({});
  assert.equal(root.getAttribute('lang'), 'ja');
  assert.equal(root.getAttribute('aria-label'), slice.ja.QUIET_CIRCLE_SHARED_TITLE);
  card.setLocale('zh-CN');
  assert.equal(root.getAttribute('aria-label'), slice.zh.QUIET_CIRCLE_SHARED_TITLE);

  card.mount();
  assert.equal(env.rail.children.length, 1);
  const replacement = env.track(createQuietCircleHomeRailCardUI(env.rail, {
    locale: 'en',
    t: (key) => key === 'QUIET_CIRCLE_SHARED_TITLE' ? 'Custom quiet title' : key,
    onOpenCircle: () => { opens += 1; }
  }));
  assert.equal(replacement.element, root);
  assert.equal(env.rail.children.length, 1);
  assert.equal(root.querySelectorAll('style').length, 1);
  assert.equal(root.querySelector('.qc-title').textContent, 'Custom quiet title');
  assert.equal(listenerCount(root), listeners);
  const open = find(root, 'open-circle');
  const oldHandler = open.listeners.get('click')[0];
  open.click();
  assert.equal(opens, 1);

  replacement.destroy();
  replacement.destroy();
  replacement.update({ visitedToday: 99 });
  oldHandler();
  assert.equal(opens, 1);
  assert.equal(env.rail.children.length, 0);
  assert.equal(listenerCount(root), 0);
});

test('home card drops private companions, gamification and personal data', (t) => {
  const env = setup(t);
  const card = env.track(createQuietCircleHomeRailCardUI(env.rail, {
    locale: 'en',
    ...PRIVATE,
    visitedToday: 2,
    sittingNow: -4,
    greeting: PRIVATE.journalText,
    companions: [
      { displayName: 'Public', status: 'sitting', ...PRIVATE },
      { displayName: 'Hidden person', status: 'sitting', isPublic: false },
      { displayName: 'Another hidden', status: 'breathing', visibility: 'private' },
      { displayName: PRIVATE.crisisText, status: 'reflecting' },
      { displayName: 'Unknown state', status: 'speaking' },
      { displayName: 'Duplicated secret', ...PRIVATE, status: 'sitting' }
    ]
  }));
  assertPrivateAbsent(card.element);
  assert.doesNotMatch(serialized(card.element), /Hidden person|Another hidden|Unknown state/);
  assert.match(find(card.element, 'sitting-now').textContent, /0/);

  card.update({ greeting: 'A gentle hello', sittingNow: 1 });
  assert.equal(card.element.querySelector('.qc-greeting').textContent, 'A gentle hello');
  card.update({ journalText: 'A gentle hello', ...{ rank: PRIVATE.rank } });
  assert.equal(card.element.querySelector('.qc-greeting').textContent, slice.en.QUIET_CIRCLE_SHARED_GREETING);
  card.update({ companions: [] });
  assert.equal(card.element.querySelectorAll('.qc-seat').length, 0);
  assert.match(card.element.textContent, /A quiet seat is waiting/);
});

test('all Quiet Circle components render untrusted strings as text', (t) => {
  const env = setup(t);
  const card = env.track(createQuietCircleHomeRailCardUI(env.rail, {
    locale: 'en',
    greeting: XSS,
    companions: [{ displayName: XSS, status: 'sitting' }],
    t: (key) => key === 'QUIET_CIRCLE_SHARED_OPEN_CIRCLE' ? XSS : undefined
  }));
  assert.equal(card.element.querySelector('.qc-seat-name').textContent, Array.from(XSS).slice(0, 24).join(''));
  assert.equal(card.element.querySelector('.qc-greeting').textContent, XSS);
  assert.equal(find(card.element, 'open-circle').textContent, XSS);

  const welcome = env.track(createQuietCircleWelcomeModal({
    locale: 'en',
    circleName: XSS,
    groupCustoms: [XSS, { text: XSS }],
    nextSessionLabel: XSS
  }));
  assert.equal(find(welcome.element, 'circle-name').textContent, XSS);
  assert.equal(find(welcome.element, 'next-session').textContent, XSS);
  assert.equal(find(welcome.element, 'group-customs').children[0].textContent, XSS);
  welcome.destroy();

  let saved;
  const memorial = env.track(createQuietCircleMemorialModal({
    locale: 'en',
    participantCount: 2,
    onRecordSharedQuietSummary: (s) => { saved = s; }
  }));
  for (const root of [card.element, memorial.element]) {
    assert.equal(root.querySelectorAll('img').length, 0);
    assert.equal(root.querySelectorAll('script').length, 0);
  }
  find(memorial.element, 'reflection').value = XSS;
  memorial.element.querySelector('form').fire('submit');
  assert.equal(saved.reflectionLine, XSS);
  for (const file of ['QuietCircleHomeRailCardUI.js', 'QuietCircleWelcomeAndMemorialUI.js']) {
    const source = readFileSync(new URL('./' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|localStorage|sessionStorage|\bfetch\s*\(/);
  }
});

test('cards and layers use compact layout and warm restrained styling', () => {
  const home = quietCircleHomeRailCardCss();
  const layers = quietCircleWelcomeAndMemorialCss();
  assert.match(home, /position:\s*relative/);
  assert.match(home, /max-height:\s*min\(190px, 22vh\)/);
  assert.match(home, /padding:\s*10px 12px/);
  for (const css of [home, layers]) {
    assert.ok(css.includes(PRIMARY_BTN_BG));
    assert.ok(css.includes(PRIMARY_BTN_TEXT));
    assert.ok(css.includes(SECONDARY_BTN_BG));
    assert.match(css, /rgba\(255, 252, 245, 0\.8[26]\)/);
    assert.match(css, /backdrop-filter:/);
    assert.doesNotMatch(css, /#(?:fff|ffffff|00ff00|22c55e|10b981|16a34a|4ade80)\b/i);
    assert.doesNotMatch(css, /background(?:-color)?:\s*#2c1f14/i);
    assert.doesNotMatch(css, /position\s*:\s*fixed/);
  }
  assert.equal(PRIMARY_BTN_BG, 'linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)');
});

test('welcome layer shows customs, next session and reassurance for quiet observers', (t) => {
  const env = setup(t);
  const events = [];
  const welcome = env.track(createQuietCircleWelcomeModal({
    locale: 'en',
    circleName: 'Morning Circle',
    groupCustoms: ['Arrive whenever you are ready.', { text: 'Leave quietly.' }, { text: 'Hidden custom', private: true }],
    nextSessionLabel: 'Tomorrow, 8:00',
    ...PRIVATE,
    onEnterQuietly: () => events.push('enter'),
    onLookAround: () => events.push('look'),
    onClose: ({ reason }) => events.push(reason === 'enter' ? 'closed' : reason + '-closed')
  }));
  const root = welcome.element;
  assert.match(root.textContent, /A Gentle Welcome/);
  assert.ok(root.textContent.includes("Welcome. We're glad you're here."));
  assert.match(root.textContent, /Arrive whenever you are ready/);
  assert.equal(find(root, 'group-customs').children.length, 2);
  assert.equal(find(root, 'next-session').textContent, 'Tomorrow, 8:00');
  assert.match(root.textContent, /silently|quietly and observe/);
  assert.match(root.textContent, /no need to speak or introduce yourself/);
  assertPrivateAbsent(root);
  find(root, 'enter-quietly').click();
  assert.deepEqual(events, ['enter', 'closed']);
  assert.equal(welcome.element, null);

  welcome.open({ locale: 'en' });
  find(welcome.element, 'look-around').click();
  assert.deepEqual(events.slice(2), ['look', 'look-around-closed']);
});

test('welcome layer formats dates and provides localized fallbacks', (t) => {
  const env = setup(t);
  let joined = 0;
  const welcome = env.track(createQuietCircleWelcomeModal({
    locale: 'ja',
    mode: 'join',
    nextSessionAt: '2026-12-30T01:00:00Z',
    timeZone: 'Asia/Tokyo',
    onJoinQuietly: () => { joined += 1; }
  }));
  assert.equal(find(welcome.element, 'group-customs').children.length, 3);
  assert.match(find(welcome.element, 'next-session').textContent, /12月30日/);
  assert.equal(find(welcome.element, 'enter-quietly').textContent, slice.ja.QUIET_CIRCLE_SHARED_JOIN);
  welcome.update({ locale: 'zh', nextSessionAt: null });
  assert.equal(find(welcome.element, 'next-session').textContent, slice.zh.QUIET_CIRCLE_SHARED_NO_NEXT_SESSION);
  welcome.update({ nextSessionAt: 'invalid', nextSessionLabel: '' });
  assert.equal(find(welcome.element, 'next-session').textContent, slice.zh.QUIET_CIRCLE_SHARED_NO_NEXT_SESSION);
  find(welcome.element, 'enter-quietly').click();
  assert.equal(joined, 1);
});

test('memorial shows shared summary and sends optional reflection only to personal callback', (t) => {
  const env = setup(t);
  const saved = [];
  const publicEvents = [];
  const memorial = env.track(createQuietCircleMemorialModal({
    locale: 'en',
    participantCount: 4,
    sharedQuietCount: 9,
    durationMinutes: 20,
    reflectionLine: PRIVATE.journalText,
    ...PRIVATE,
    now: () => new Date('2026-12-29T08:00:00Z'),
    onRecordSharedQuietSummary: (summary) => saved.push(summary),
    onClose: (event) => publicEvents.push(event),
    onEnterQuietly: (...args) => publicEvents.push(args)
  }));
  const root = memorial.element;
  assert.ok(root.textContent.includes('We Sat Together Today'));
  assert.ok(root.textContent.includes('We begin together. We sit together. We finish together.'));
  assert.match(find(root, 'participant-count').textContent, /4/);
  assert.match(find(root, 'shared-quiet-count').textContent, /9/);
  assert.match(find(root, 'duration').textContent, /20 min/);
  assertPrivateAbsent(root);

  const input = find(root, 'reflection');
  assert.equal(input.getAttribute('type'), 'text');
  assert.equal(input.getAttribute('required'), null);
  assert.equal(input.value, '');
  const skip = find(root, 'skip');
  assert.equal(skip.textContent, 'Skip');
  assert.equal(skip.hidden, false);
  assert.equal(skip.disabled, false);
  assert.equal(saved.length, 0);

  input.value = '  A calm pause in the afternoon.  ';
  const event = root.querySelector('form').fire('submit');
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(saved, [{
    participantCount: 4,
    sharedQuietCount: 9,
    durationMinutes: 20,
    reflectionLine: 'A calm pause in the afternoon.',
    completedAt: '2026-12-29T08:00:00.000Z'
  }]);
  assert.deepEqual(publicEvents, [{ reason: 'submit' }]);
  assert.equal(memorial.element, null);
  memorial.close();
  assert.equal(saved.length, 1);
});

test('memorial skip, empty submission and Escape close without friction', (t) => {
  const env = setup(t);
  const saved = [];
  const options = {
    locale: 'en',
    participantCount: 3,
    sharedQuietCount: 2,
    durationMinutes: 10,
    completedAt: '2026-12-29T07:00:00.000Z',
    onRecordSharedQuietSummary: (s) => saved.push(s)
  };

  for (const action of ['skip', 'empty', 'escape']) {
    const memorial = env.track(createQuietCircleMemorialModal(options));
    const root = memorial.element;
    if (action === 'skip') {
      find(root, 'reflection').value = 'Discard this draft';
      find(root, 'skip').click();
    } else if (action === 'empty') {
      assert.doesNotThrow(() => root.querySelector('form').fire('submit'));
    } else {
      find(root, 'reflection').value = 'Discard this draft too';
      assert.equal(env.escape().defaultPrevented, true);
    }
    assert.equal(memorial.element, null);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  }
  assert.equal(saved.length, 3);
  for (const summary of saved) {
    assert.deepEqual(summary, {
      participantCount: 3,
      sharedQuietCount: 2,
      durationMinutes: 10,
      reflectionLine: '',
      completedAt: '2026-12-29T07:00:00.000Z'
    });
  }
});

test('both layers use supported overlay stacking and clean listeners, focus and Escape entries', (t) => {
  const env = setup(t);
  const trigger = env.doc.createElement('button');
  env.rail.appendChild(trigger);
  trigger.focus();

  const welcome = env.track(createQuietCircleWelcomeModal({ locale: 'en' }));
  const welcomeRoot = welcome.element;
  const top = env.track(createQuietCircleMemorialModal({ locale: 'en' }));
  assert.equal(welcomeRoot.parentNode, env.overlay);
  for (const root of [welcomeRoot, top.element]) {
    assert.equal(root.style.position, 'absolute');
    assert.equal(root.style.inset, '0');
    assert.equal(root.style.zIndex, String(Z.SUPPORT_MODAL));
    assert.equal(root.querySelector('[role="dialog"]').getAttribute('aria-modal'), 'true');
  }
  assert.match(quietCircleWelcomeAndMemorialCss(), /\.qc-shared-layer \{\s*position: absolute;\s*inset: 0;\s*z-index: 26;/);
  assert.equal(peekOverlayEscapeStackIds().length, 2);
  env.escape();
  assert.equal(top.element, null);
  assert.equal(welcome.element, welcomeRoot);
  assert.equal(peekOverlayEscapeStackIds().length, 1);
  env.escape();
  assert.equal(welcome.element, null);
  assert.equal(listenerCount(welcomeRoot), 0);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);

  const saved = [];
  const first = env.track(createQuietCircleMemorialModal({
    locale: 'en', onRecordSharedQuietSummary: (s) => saved.push(s)
  }));
  const firstRoot = first.element;
  const second = env.track(createQuietCircleMemorialModal({
    locale: 'en', onRecordSharedQuietSummary: (s) => saved.push(s)
  }));
  assert.equal(first.element, null);
  assert.equal(listenerCount(firstRoot), 0);
  assert.equal(env.overlay.children.length, 1);
  assert.equal(peekOverlayEscapeStackIds().length, 1);
  const secondRoot = second.element;
  second.destroy();
  second.destroy();
  assert.equal(secondRoot.parentNode, null);
  assert.equal(listenerCount(secondRoot), 0);
  assert.equal(dispatchOverlayEscape({ key: 'Escape' }), false);
  assert.equal(saved.length, 0);
  assert.equal(env.doc.activeElement, trigger);

  const manual = env.track(createQuietCircleWelcomeModal({ autoOpen: false, locale: 'en' }));
  assert.equal(manual.element, null);
  manual.open();
  manual.close();
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('Locale switching keeps an unsent private reflection draft', (t) => {
  const env = setup(t);
  const memorial = env.track(createQuietCircleMemorialModal({ locale: 'en' }));
  const input = find(memorial.element, 'reflection');
  input.value = 'Still thinking';
  memorial.setLocale('ja');
  assert.equal(find(memorial.element, 'reflection'), input);
  assert.equal(input.value, 'Still thinking');
  assert.equal(input.getAttribute('placeholder'), slice.ja.QUIET_CIRCLE_SHARED_REFLECTION_PLACEHOLDER);
  memorial.setLocale('zh');
  assert.equal(find(memorial.element, 'skip').textContent, slice.zh.QUIET_CIRCLE_SHARED_SKIP);
});

test('dedicated locale slice is complete, calm and non-religious in English', () => {
  assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
  const keys = Object.keys(slice.en).sort();
  assert.ok(keys.length > 0);
  for (const lang of ['ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[lang]).sort(), keys);
  }
  const banned = /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|sutras?|mantras?|monks?|karma|nirvana|dharma|prayers?|pray|bless\w*|worship\w*|sangha|zazen)\b/i;
  const competitive = /\b(rank|ranking|leaderboard|streak|points|check-in)\b/i;
  const sources = ['QuietCircleHomeRailCardUI.js', 'QuietCircleWelcomeAndMemorialUI.js']
    .map((file) => readFileSync(new URL('./' + file, import.meta.url), 'utf8')).join('\n');

  for (const key of keys) {
    assert.match(key, /^QUIET_CIRCLE_SHARED_[A-Z0-9_]+$/);
    const params = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const lang of ['en', 'ja', 'zh']) {
      assert.equal(typeof slice[lang][key], 'string');
      assert.ok(slice[lang][key].trim(), lang + ':' + key);
      assert.deepEqual(params(slice[lang][key]), params(slice.en[key]));
    }
    assert.notEqual(slice.ja[key], slice.en[key]);
    assert.match(slice.ja[key], /[\u3040-\u30ff\u3400-\u9fff]/);
    assert.match(slice.zh[key], /[\u3400-\u9fff]/);
    assert.doesNotMatch(slice.en[key], banned);
    assert.doesNotMatch(slice.en[key], competitive);
    assert.ok(sources.includes("'" + key.replace('QUIET_CIRCLE_SHARED_', '') + "'"), 'unused key ' + key);
  }
  for (const [key, text] of Object.entries({
    TITLE: 'The Quiet Circle',
    WELCOME_TITLE: 'A Gentle Welcome',
    WELCOME_HEADING: "Welcome. We're glad you're here.",
    MEMORIAL_TITLE: 'We Sat Together Today',
    CLOSING: 'We begin together. We sit together. We finish together.'
  })) {
    assert.equal(slice.en['QUIET_CIRCLE_SHARED_' + key], text);
  }
});

test('EN left-rail Quiet Circle empty subcopy wraps instead of truncating (5173 P2)', () => {
  const railSrc = readFileSync(new URL('./QuietCircleHomeRailCardUI.js', import.meta.url), 'utf8');
  const emptyRule = railSrc.match(/\$\{c\} \.qc-empty \{([^}]*)\}/);
  assert.ok(emptyRule, 'expected a .qc-empty rule');
  assert.match(emptyRule[1], /white-space:\s*normal/);
  assert.doesNotMatch(emptyRule[1], /text-overflow:\s*ellipsis/);
  assert.doesNotMatch(emptyRule[1], /white-space:\s*nowrap/);
  assert.match(emptyRule[1], /line-height:\s*1\.45/);
  const nameRule = railSrc.match(/\$\{c\} \.qc-empty \.qc-seat-name \{([^}]*)\}/);
  assert.ok(nameRule, 'expected the empty-seat text span to wrap');
  assert.match(nameRule[1], /white-space:\s*normal/);
  assert.doesNotMatch(nameRule[1], /text-overflow:\s*ellipsis/);
  assert.equal(
    slice.en.QUIET_CIRCLE_SHARED_NO_COMPANIONS,
    "A quiet seat is waiting whenever you're ready."
  );
});
