/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Direct unit tests for the <daily-wisdom> Lit host (src/ui/daily-wisdom.js),
 * mounted by TigerReflectionMoment via reflectionDailyWisdomMount.
 *
 * Runs under plain node:test with a minimal DOM shim (no jsdom / browser).
 * Lit's shadow-DOM render needs a real document, so the shim drives Lit's
 * reactive update cycle (properties, updated()) while skipping template
 * painting; render() output is inspected as a template result instead.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

const registry = new Map();
globalThis.customElements = {
  get: (name) => registry.get(name),
  define: (name, ctor) => registry.set(name, ctor),
  whenDefined: async () => {}
};
class ShimEventTarget {
  constructor() {
    this._listeners = new Map();
  }
  addEventListener(type, fn) {
    if (!this._listeners.has(type)) this._listeners.set(type, []);
    this._listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    const list = this._listeners.get(type) || [];
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  }
  dispatchEvent(event) {
    for (const fn of [...(this._listeners.get(event.type) || [])]) fn(event);
    return true;
  }
}
globalThis.EventTarget = ShimEventTarget;
globalThis.HTMLElement = class extends ShimEventTarget {
  constructor() {
    super();
    this._attrs = new Map();
    this.style = {};
    this.isConnected = false;
  }
  setAttribute(k, v) {
    this._attrs.set(k, String(v));
  }
  getAttribute(k) {
    return this._attrs.has(k) ? this._attrs.get(k) : null;
  }
  hasAttribute(k) {
    return this._attrs.has(k);
  }
  removeAttribute(k) {
    this._attrs.delete(k);
  }
  attachShadow() {
    return { host: this, adoptedStyleSheets: [] };
  }
};
globalThis.ShadowRoot = class {};
globalThis.DocumentFragment = class {};
globalThis.Document = class {};
globalThis.window = globalThis;

const { DAILY_WISDOM_TAG, DailyWisdomElement } = await import('./daily-wisdom.js');
const { ReactiveElement } = await import(
  '../../node_modules/@lit/reactive-element/node/reactive-element.js'
);
const { resolveTodayWisdom } = await import('../core/dailyWisdom.js');
const i18n = await import('../locales/i18n.js');

DailyWisdomElement.finalize();
// Skip shadow-DOM painting (needs document); keep Lit's reactive bookkeeping.
DailyWisdomElement.prototype.createRenderRoot = function createRenderRoot() {
  return this.attachShadow();
};
DailyWisdomElement.prototype.update = function update(changed) {
  ReactiveElement.prototype.update.call(this, changed);
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

async function mount(locale) {
  const el = new DailyWisdomElement();
  if (locale !== undefined) el.locale = locale;
  const events = [];
  el.addEventListener('daily-wisdom-ready', (e) => events.push(e));
  el.connectedCallback();
  await tick();
  return { el, events };
}

test.afterEach(() => {
  i18n.setLocale('en', { persist: false });
});

test('registers the daily-wisdom custom element once', () => {
  assert.equal(DAILY_WISDOM_TAG, 'daily-wisdom');
  assert.equal(registry.get('daily-wisdom'), DailyWisdomElement);
});

test('connect resolves today quote for the app locale and emits daily-wisdom-ready', async () => {
  const { el, events } = await mount();
  const expected = resolveTodayWisdom({ locale: 'en' });
  assert.ok(expected, 'free daily wisdom resolves');
  assert.equal(el.quoteId, expected.id);
  assert.equal(el._text, expected.text);
  assert.equal(el._attribution, expected.attribution || '');
  assert.equal(el.getAttribute('quote-id'), expected.id, 'quote-id is reflected');
  assert.equal(events.length, 1);
  const ev = events[0];
  assert.equal(ev.bubbles, true);
  assert.equal(ev.composed, true);
  assert.deepEqual(ev.detail, {
    dateKey: expected.dateKey,
    id: expected.id,
    text: expected.text,
    attribution: expected.attribution || '',
    locale: 'en'
  });
});

test('follows app locale changes while no locale override is set', async () => {
  const { el, events } = await mount();
  i18n.setLocale('ja', { persist: false });
  await tick();
  const ja = resolveTodayWisdom({ locale: 'ja' });
  assert.equal(el._text, ja.text);
  assert.equal(el._attribution, ja.attribution || '');
  assert.notEqual(ja.text, resolveTodayWisdom({ locale: 'en' }).text);
  assert.equal(events.at(-1).detail.locale, 'ja');
});

test('disconnect unsubscribes from app locale changes', async () => {
  const { el, events } = await mount();
  el.disconnectedCallback();
  assert.equal(el._unsubLocale, null);
  const before = events.length;
  i18n.setLocale('ja', { persist: false });
  await tick();
  assert.equal(events.length, before);
  assert.equal(el._text, resolveTodayWisdom({ locale: 'en' }).text);
});

test('locale override given before connect wins over the app locale', async () => {
  i18n.setLocale('ja', { persist: false });
  const { el, events } = await mount('en');
  assert.equal(el._text, resolveTodayWisdom({ locale: 'en' }).text);
  assert.equal(events[0].detail.locale, 'en');
});

test('first locale override set after connect refreshes the quote (regression)', async () => {
  const { el, events } = await mount();
  el.locale = 'ja';
  await tick();
  const ja = resolveTodayWisdom({ locale: 'ja' });
  assert.equal(el._text, ja.text);
  assert.equal(el._attribution, ja.attribution || '');
  assert.equal(events.at(-1).detail.locale, 'ja');
});

test('later override changes refresh; app locale changes are ignored while overridden', async () => {
  const { el } = await mount();
  el.locale = 'ja';
  await tick();
  el.locale = 'en';
  await tick();
  assert.equal(el._text, resolveTodayWisdom({ locale: 'en' }).text);

  el.locale = 'ja';
  await tick();
  i18n.setLocale('en', { persist: false });
  await tick();
  assert.equal(el._text, resolveTodayWisdom({ locale: 'ja' }).text);
});

test('clearing the override goes back to following the app locale', async () => {
  i18n.setLocale('ja', { persist: false });
  const { el } = await mount('en');
  assert.equal(el._text, resolveTodayWisdom({ locale: 'en' }).text);
  el.locale = undefined;
  await tick();
  assert.equal(el._text, resolveTodayWisdom({ locale: 'ja' }).text);
});

test('render shows the quote and only renders attribution when present', async () => {
  const { el } = await mount();
  el._text = 'Quote text';
  el._attribution = 'Someone';
  const withAttr = el.render();
  assert.match(withAttr.strings.join(''), /data-testid="daily-wisdom-text"/);
  assert.equal(withAttr.values[0], 'Quote text');
  const cite = withAttr.values[1];
  assert.ok(cite && Array.isArray(cite.values), 'attribution cite rendered');
  assert.deepEqual(cite.values, ['Someone']);
  assert.match(cite.strings.join(''), /data-testid="daily-wisdom-attribution"/);

  el._attribution = '';
  const noAttr = el.render();
  assert.equal(noAttr.values[0], 'Quote text');
  assert.equal(noAttr.values[1], null);
});
