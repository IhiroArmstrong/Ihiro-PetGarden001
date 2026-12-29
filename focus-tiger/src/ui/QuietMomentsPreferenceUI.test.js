/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/quiet-moments-settings.json' with { type: 'json' };
import {
  createQuietMomentsPreferenceUI,
  quietMomentsPreferenceCss,
  QUIET_MOMENTS_PREFERENCE_IDS
} from './QuietMomentsPreferenceUI.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { hasJapaneseScript, listJaEqualToEn, listMissingJaKeys } from '../locales/jaCopyGuards.js';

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

function setup(t, options = {}) {
  const doc = { activeElement: null };
  doc.documentElement = new El('html', doc);
  doc.createElement = (tag) => new El(tag, doc);
  const container = doc.createElement('div');
  const changes = [];
  const ui = createQuietMomentsPreferenceUI(container, {
    locale: 'en',
    onChange: (prefs, change) => changes.push({ prefs, change }),
    ...options
  });
  t.after(() => ui.destroy());
  const card = (id) => ui.root.querySelector('[data-moment="' + id + '"]');
  const action = (id, name) => card(id).querySelector('[data-action="' + name + '"]');
  return { doc, container, ui, root: ui.root, card, action, changes };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));
const S = (key, lang = 'en') => slice[lang]['QUIET_MOMENTS_SETTINGS_' + key];
function findBannedHits(value) {
  const pattern = /(zens+space|teas+sanctuary|zen|buddhw*|temples?|sacred|spiritualw*|divine|holy|sutras?|mantras?|monks?|monasterw*|karma|nirvana|enlightenw*|dharma|koans?|tao|taoism|dao|zazen|sangha|shrines?|prayers?|pray|blessw*|worshipw*|bodhiw*)/gi;
  return value.match(pattern) || [];
}

const source = () => readFileSync(new URL('./QuietMomentsPreferenceUI.js', import.meta.url), 'utf8');

test('renders six moments inline with the core defaults', (t) => {
  const e = setup(t);
  assert.equal(e.root.tagName, 'SECTION');
  assert.equal(e.root.getAttribute('role'), null);
  assert.deepEqual(
    e.root.querySelectorAll('[data-moment]').map((c) => c.getAttribute('data-moment')),
    ['beforeWork', 'afterMeeting', 'afterLongStretch', 'afterWork', 'weekendMorning', 'beforeSleep']
  );
  assert.deepEqual(
    e.root.querySelectorAll('h3').map((h) => h.textContent),
    ['Before Work', 'After a Meeting', 'After a Long Stretch', 'After Work', 'Weekend Morning', 'Before Sleep']
  );
  const prefs = e.ui.getPreferences();
  assert.deepEqual(
    Object.fromEntries(Object.entries(prefs.moments).map(([id, p]) => [id, p.days])),
    {
      beforeWork: 'weekdays',
      afterMeeting: 'everyday',
      afterLongStretch: 'everyday',
      afterWork: 'weekdays',
      weekendMorning: 'weekends',
      beforeSleep: 'everyday'
    }
  );
  assert.equal(prefs.longStretchThresholdMinutes, 60);
  for (const id of QUIET_MOMENTS_PREFERENCE_IDS) {
    assert.equal(prefs.moments[id].enabled, true);
    assert.equal(e.action(id, 'toggle').getAttribute('role'), 'switch');
    assert.equal(e.action(id, 'toggle').getAttribute('aria-checked'), 'true');
  }
  assert.equal(e.changes.length, 0);
  assert.equal(e.root.querySelector('[data-action="done"]'), null);
});

test('each moment toggles off and on and emits store-compatible patches', (t) => {
  const specific = [];
  const e = setup(t, { onUpdateMoment: (id, patch) => specific.push([id, patch]) });
  for (const id of QUIET_MOMENTS_PREFERENCE_IDS) {
    const toggle = e.action(id, 'toggle');
    toggle.focus();
    toggle.click();
    assert.equal(toggle.getAttribute('aria-checked'), 'false');
    assert.equal(toggle.textContent, 'Off');
    assert.equal(toggle.className, 'qm-secondary');
    assert.equal(e.ui.getPreferences().moments[id].enabled, false);
    assert.deepEqual(e.changes.at(-1).change, { type: 'moment', id, patch: { enabled: false } });
    assert.equal(e.doc.activeElement, toggle);
    toggle.click();
    assert.equal(toggle.getAttribute('aria-checked'), 'true');
    assert.equal(toggle.textContent, 'On');
    assert.equal(e.ui.getPreferences().moments[id].enabled, true);
    assert.deepEqual(specific.slice(-2), [[id, { enabled: false }], [id, { enabled: true }]]);
  }
  assert.equal(e.changes.length, 12);
});

test('every moment offers weekdays, weekends and every day', (t) => {
  const e = setup(t);
  for (const id of QUIET_MOMENTS_PREFERENCE_IDS) {
    const buttons = e.card(id).querySelectorAll('[data-days]');
    assert.deepEqual(buttons.map((b) => b.getAttribute('data-days')), ['weekdays', 'weekends', 'everyday']);
    for (const b of buttons) {
      const days = b.getAttribute('data-days');
      const before = e.changes.length;
      const wasSelected = e.ui.getPreferences().moments[id].days === days;
      b.click();
      assert.equal(e.ui.getPreferences().moments[id].days, days);
      assert.equal(b.getAttribute('aria-pressed'), 'true');
      assert.equal(buttons.filter((x) => x.getAttribute('aria-pressed') === 'true').length, 1);
      assert.equal(e.changes.length, before + (wasSelected ? 0 : 1));
      if (!wasSelected) assert.deepEqual(e.changes.at(-1).change, { type: 'moment', id, patch: { days } });
    }
  }
});

test('only After a Long Stretch offers 60 and 90 minute thresholds', (t) => {
  const thresholds = [];
  const e = setup(t, { onLongStretchThresholdChange: (n) => thresholds.push(n) });
  const buttons = e.root.querySelectorAll('[data-threshold]');
  assert.deepEqual(buttons.map((b) => b.getAttribute('data-threshold')), ['60', '90']);
  assert.deepEqual(e.card('afterLongStretch').querySelectorAll('[data-threshold]'), buttons);
  buttons[1].click();
  assert.equal(e.ui.getPreferences().longStretchThresholdMinutes, 90);
  assert.deepEqual(e.changes.at(-1).change, { type: 'longStretchThreshold', id: 'afterLongStretch', minutes: 90 });
  buttons[1].click();
  buttons[0].click();
  assert.deepEqual(thresholds, [90, 60]);
  assert.equal(buttons[0].getAttribute('aria-pressed'), 'true');
});

test('accepts caller state without mutating it or exposing unrelated private fields', (t) => {
  const initial = {
    moments: {
      beforeWork: { enabled: false, days: 'weekend', diaryText: 'PRIVATE_TEXT' },
      afterWork: { enabled: 'yes', days: '<invalid>' },
      beforeSleep: { enabled: true, days: 'weekdays', time: '23:00' }
    },
    longStretchThresholdMinutes: 90,
    journalText: 'PRIVATE_TEXT'
  };
  const original = structuredClone(initial);
  let done = null;
  const e = setup(t, { initialState: initial, onDone: (p) => { done = p; } });
  const prefs = e.ui.getPreferences();
  assert.deepEqual(prefs.moments.beforeWork, { enabled: false, days: 'weekends' });
  assert.deepEqual(prefs.moments.afterWork, { enabled: true, days: 'weekdays' });
  assert.equal(prefs.longStretchThresholdMinutes, 90);
  assert.equal(JSON.stringify(prefs).includes('PRIVATE_TEXT'), false);
  assert.equal(e.root.textContent.includes('PRIVATE_TEXT'), false);

  e.action('beforeWork', 'toggle').click();
  e.changes[0].prefs.moments.beforeWork.enabled = false;
  assert.equal(e.ui.getPreferences().moments.beforeWork.enabled, true);
  assert.deepEqual(initial, original);

  e.root.querySelector('[data-action="done"]').click();
  assert.deepEqual(done, e.ui.getPreferences());

  const count = e.changes.length;
  e.ui.update({ longStretchThresholdMinutes: 45 });
  assert.equal(e.changes.length, count);
  assert.equal(e.ui.getPreferences().longStretchThresholdMinutes, 60);
});

test('restores the previous choice when the caller rejects a change', async (t) => {
  let mode = 'false';
  const e = setup(t, {
    onChange: () => {
      if (mode === 'false') return false;
      if (mode === 'throw') throw new Error('rejected');
      return Promise.reject(new Error('rejected'));
    }
  });
  const toggle = e.action('beforeWork', 'toggle');
  for (mode of ['false', 'throw', 'async']) {
    toggle.click();
    await flush();
    assert.equal(e.ui.getPreferences().moments.beforeWork.enabled, true);
    assert.equal(toggle.getAttribute('aria-checked'), 'true');
    assert.equal(e.root.querySelector('[data-general-status]').textContent, S('CHANGE_FAILED'));
  }
});

test('After a Meeting delegates copying the grounding link and reports the result', async (t) => {
  const copied = [];
  let response = true;
  const e = setup(t, {
    onCopyDeepLink: async (url, detail) => {
      copied.push({ url, detail });
      return response;
    }
  });
  const meeting = e.card('afterMeeting');
  assert.equal(meeting.querySelector('[data-quiet-moments-link]').textContent, 'samatia://practice?start=grounding');
  assert.ok(meeting.textContent.includes(S('COPY_GUIDE')));
  assert.equal(copied.length, 0);
  const status = meeting.querySelector('[data-copy-status]');
  assert.equal(status.hidden, true);

  e.action('afterMeeting', 'copy-deep-link').click();
  await flush();
  assert.deepEqual(copied[0], {
    url: 'samatia://practice?start=grounding',
    detail: {
      momentId: 'afterMeeting',
      days: 'everyday',
      deepLinkUrl: 'samatia://practice?start=grounding',
      requiresCalendarPermission: false,
      userInitiated: true
    }
  });
  assert.equal(status.textContent, S('COPIED'));
  assert.equal(status.hidden, false);

  response = false;
  e.action('afterMeeting', 'copy-deep-link').click();
  await flush();
  assert.equal(status.textContent, S('COPY_MANUAL'));
});

test('copies to the clipboard without a callback and explains manual copying on failure', async (t) => {
  const writes = [];
  let reject = false;
  const e = setup(t, {
    clipboard: {
      async writeText(text) {
        if (reject) throw new Error('clipboard unavailable');
        writes.push(text);
      }
    }
  });
  e.action('afterMeeting', 'copy-deep-link').click();
  await flush();
  assert.deepEqual(writes, ['samatia://practice?start=grounding']);
  assert.equal(e.root.querySelector('[data-copy-status]').textContent, S('COPIED'));
  reject = true;
  e.action('afterMeeting', 'copy-deep-link').click();
  await flush();
  assert.equal(e.root.querySelector('[data-copy-status]').textContent, S('COPY_MANUAL'));
});

test('calendar file guidance and export requests are optional caller callbacks only', async (t) => {
  const guides = [];
  const requests = [];
  const e = setup(t, {
    onIcsGuidance: (detail) => guides.push(detail),
    onRequestIcsExport: (detail) => {
      requests.push(detail);
      if (requests.length > 1) return Promise.reject(new Error('unavailable'));
      return undefined;
    }
  });
  const toggle = e.action('afterMeeting', 'ics-guidance');
  const guide = e.card('afterMeeting').querySelector('.qm-ics');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(guide.hidden, true);
  assert.equal(guides.length, 0);

  e.card('afterMeeting').querySelector('[data-days="weekends"]').click();
  toggle.click();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(guide.hidden, false);
  assert.match(guide.textContent, /\.ics/);
  assert.match(guide.textContent, /does not need calendar access/);
  assert.equal(guides.length, 1);
  assert.equal(guides[0].days, 'weekends');
  assert.equal(guides[0].requiresCalendarPermission, false);
  assert.equal(requests.length, 0);

  e.action('afterMeeting', 'request-ics').click();
  assert.deepEqual(requests[0], {
    momentId: 'afterMeeting',
    days: 'weekends',
    deepLinkUrl: 'samatia://practice?start=grounding',
    requiresCalendarPermission: false,
    userInitiated: true,
    durationMinutes: 3,
    filename: 'samatia-after-meeting.ics'
  });
  e.action('afterMeeting', 'request-ics').click();
  await flush();
  assert.equal(e.root.querySelector('[data-general-status]').textContent, S('ACTION_FAILED'));

  toggle.click();
  assert.equal(guide.hidden, true);
  assert.equal(guides.length, 1);

  const plain = setup(t);
  plain.action('afterMeeting', 'ics-guidance').click();
  assert.equal(plain.card('afterMeeting').querySelector('.qm-ics').hidden, false);
  assert.equal(plain.action('afterMeeting', 'request-ics'), null);
});

test('never reads or writes browser storage and makes no calendar, download or network calls', async () => {
  const names = ['localStorage', 'sessionStorage', 'indexedDB', 'fetch'];
  const descriptors = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const access = [];
  try {
    for (const name of names) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          access.push(name);
          throw new Error('unexpected access: ' + name);
        }
      });
    }
    const fresh = await import('./QuietMomentsPreferenceUI.js?storage-guard');
    const doc = { activeElement: null };
    doc.documentElement = new El('html', doc);
    doc.documentElement.setAttribute('lang', 'ja-JP');
    doc.createElement = (tag) => new El(tag, doc);
    const container = doc.createElement('div');
    const ui = fresh.createQuietMomentsPreferenceUI(container);
    assert.equal(ui.root.getAttribute('lang'), 'ja');
    ui.root.querySelector('[data-action="toggle"]').click();
    ui.root.querySelector('[data-days="weekends"]').click();
    ui.root.querySelector('[data-threshold="90"]').click();
    ui.root.querySelector('[data-action="ics-guidance"]').click();
    ui.setLocale('zh');
    ui.update({});
    ui.destroy();
    assert.equal(container.children.length, 0);
    assert.deepEqual(access, []);
  } finally {
    for (const [name, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
  const text = source();
  assert.doesNotMatch(text, /localStorage|sessionStorage|indexedDB|document\.cookie/);
  assert.doesNotMatch(text, /focus-tiger\.[a-z]/);
  assert.doesNotMatch(text, /\bfetch\s*\(|XMLHttpRequest|createObjectURL|\.download\s*=|requestCalendar|BEGIN:VCALENDAR/);
});

test('buttons use the shared warm ochre and warm cream styles only', (t) => {
  const e = setup(t, { onDone() {}, onRequestIcsExport() {} });
  const css = quietMomentsPreferenceCss();
  assert.equal(e.root.querySelector('style').textContent, css);
  const rule = (selector) => {
    const start = css.indexOf(selector + ' {');
    assert.notEqual(start, -1, selector);
    return css.slice(start, css.indexOf('}', start) + 1);
  };
  const primary = rule('.qm-preferences button.qm-primary');
  assert.ok(primary.includes('background: linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)'));
  assert.ok(primary.includes('color: #fffaf2'));
  const secondary = rule('.qm-preferences button.qm-secondary');
  assert.ok(secondary.includes('background: rgba(255, 252, 245, 0.78)'));
  assert.ok(secondary.includes('border: 1px solid ' + SECONDARY_BTN_BORDER));
  assert.ok(secondary.includes('color: ' + SECONDARY_BTN_TEXT));
  assert.match(secondary, /backdrop-filter: blur/);

  const allowed = new Set([PRIMARY_BTN_BG, PRIMARY_BTN_BG_HOVER, SECONDARY_BTN_BG, SECONDARY_BTN_BG_HOVER]);
  const buttonRules = [...css.matchAll(/([^{}]*button[^{}]*)\{([^{}]*)\}/g)];
  assert.ok(buttonRules.length >= 5);
  for (const [, selector, declarations] of buttonRules) {
    for (const m of declarations.matchAll(/(?:^|[;\s])background(?:-color|-image)?\s*:\s*([^;]+);/g)) {
      assert.ok(allowed.has(m[1].trim()), selector + ' -> ' + m[1]);
    }
  }
  for (const b of e.root.querySelectorAll('button')) {
    assert.equal(b.getAttribute('type'), 'button');
    assert.ok(['qm-primary', 'qm-secondary'].includes(b.className));
    assert.deepEqual(b.style, {});
  }
  assert.doesNotMatch(css, /position\s*:\s*fixed|z-index\s*:|#[0-9a-f]{6}\s*$/i);
  assert.match(source(), /from '\.\/buttonStyles\.js'/);
});

test('EN, JA and ZH slices are complete and English copy is non-religious', (t) => {
  assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
  const keys = Object.keys(slice.en).sort();
  assert.ok(keys.length > 0);
  for (const lang of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[lang]).sort(), keys);
    for (const key of keys) {
      assert.match(key, /^QUIET_MOMENTS_SETTINGS_[A-Z0-9_]+$/);
      assert.equal(typeof slice[lang][key], 'string');
      assert.ok(slice[lang][key].trim().length > 0, lang + '.' + key);
    }
    const e = setup(t, { locale: lang });
    e.action('afterMeeting', 'ics-guidance').click();
    assert.equal(e.root.getAttribute('lang'), lang);
    assert.equal(e.root.querySelector('h2').textContent, S('TITLE', lang));
    assert.doesNotMatch(e.root.textContent, /QUIET_MOMENTS_SETTINGS_/);
  }
  assert.deepEqual(listMissingJaKeys(slice.en, slice.ja), []);
  assert.deepEqual(listJaEqualToEn(slice.en, slice.ja), []);
  for (const value of Object.values(slice.ja)) assert.ok(hasJapaneseScript(value), value);
  for (const value of Object.values(slice.zh)) assert.match(value, /[\u4e00-\u9fff]/);
  for (const [key, value] of Object.entries(slice.en)) {
    assert.deepEqual(findBannedHits(value), [], key);
  }
});

test('switching locale preserves choices and focus; destroying removes listeners', (t) => {
  const e = setup(t);
  e.action('weekendMorning', 'toggle').click();
  e.action('afterMeeting', 'ics-guidance').click();
  e.action('weekendMorning', 'toggle').focus();
  const stale = e.action('beforeWork', 'toggle');
  e.ui.setLocale('ja');
  assert.equal(e.root.querySelector('h2').textContent, S('TITLE', 'ja'));
  assert.equal(e.ui.getPreferences().moments.weekendMorning.enabled, false);
  assert.equal(e.card('afterMeeting').querySelector('.qm-ics').hidden, false);
  assert.equal(e.doc.activeElement, e.action('weekendMorning', 'toggle'));
  const count = e.changes.length;
  stale.click();
  assert.equal(e.changes.length, count);

  const nodes = [e.root, ...e.root.descendants()];
  const toggle = e.action('beforeWork', 'toggle');
  e.ui.destroy();
  e.ui.destroy();
  toggle.click();
  assert.equal(e.changes.length, count);
  assert.equal(e.container.children.length, 0);
  for (const node of nodes) {
    for (const list of node.listeners.values()) assert.equal(list.length, 0);
  }
});
