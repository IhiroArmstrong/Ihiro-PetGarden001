/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  InnerCapabilityEchoCardUI,
  innerCapabilityEchoCardCss,
  innerCapabilityEchoText,
  validateInnerCapabilityEchoForCard,
  INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS
} from './InnerCapabilityEchoCardUI.js';
import { buildInnerCapabilityEcho } from '../core/innerCapability/innerCapabilityEchoBuilder.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';
import { PRIMARY_BTN_BG, SECONDARY_BTN_BG } from './buttonStyles.js';
import { INNER_CAPABILITY_STORAGE_KEY, listInnerCapabilityTimeline } from '../core/innerCapability/innerCapabilityStore.js';

// ---- minimal DOM (no jsdom in this repo) ----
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
    this.id = '';
    this._text = '';
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; }
  remove() { this.parentNode?.removeChild(this); }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  removeEventListener(t, fn) { this.listeners[t] = (this.listeners[t] || []).filter((f) => f !== fn); }
  dispatch(t, ev = {}) { for (const fn of this.listeners[t] || []) fn({ target: this, ...ev }); }
  click() { this.dispatch('click'); }
  focus() {}
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const m = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
    if (m) return this.attrs[m[1]] === m[2];
    return false;
  }
  querySelector(sel) { return this.descendants().find((e) => e.matches(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((e) => e.matches(sel)); }
}

function installDom() {
  const doc = {
    listeners: new Map(),
    createElement: (tag) => new El(tag, doc),
    addEventListener(t, fn) { if (!doc.listeners.has(t)) doc.listeners.set(t, []); doc.listeners.get(t).push(fn); },
    removeEventListener(t, fn) { doc.listeners.set(t, (doc.listeners.get(t) || []).filter((f) => f !== fn)); },
    getElementById(id) {
      for (const root of [doc.head, doc.body]) for (const e of [root, ...root.descendants()]) if (e.id === id) return e;
      return null;
    }
  };
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  globalThis.document = doc;
  return doc;
}

function memStorage(init = {}) {
  const map = new Map(Object.entries(init));
  return {
    map,
    writes: 0,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { this.writes += 1; map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}

const here = dirname(fileURLToPath(import.meta.url));
const EARLIER = 'I noticed I kept checking my phone whenever the work felt heavy.';
const LATER = 'Today I noticed the urge to check my phone and stayed with the task.';

async function echo(extra = {}) {
  return buildInnerCapabilityEcho({
    earlierText: EARLIER,
    laterText: LATER,
    earlierAt: '2026-12-01T10:00:00.000Z',
    laterAt: '2026-12-20T10:00:00.000Z',
    capabilityId: 'awareness',
    isGlobalMuted: true,
    ...extra
  });
}

function pressEscape() {
  return dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
}

test.beforeEach(() => resetOverlayEscapeStackForTests());

test('renders quotes, dates, echo and two buttons; registers Esc layer', async () => {
  const doc = installDom();
  const ui = new InnerCapabilityEchoCardUI(null, { locale: 'en', isGlobalMuted: true });
  const res = ui.open(await echo());
  assert.equal(res.ok, true);
  const root = doc.body.querySelector('.' + INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS);
  assert.ok(root);
  assert.equal(root.querySelector('[data-quote="earlier"]').textContent.includes(EARLIER), true);
  assert.equal(root.querySelector('[data-quote="earlier"]').textContent.includes('2026-12-01'), true);
  assert.equal(root.querySelector('[data-quote="later"]').textContent.includes(LATER), true);
  assert.equal(root.querySelector('[data-action="keep"]').textContent, 'Keep in my capability archive');
  assert.equal(root.querySelector('[data-action="not-this-time"]').textContent, 'Not this time');
  assert.deepEqual(peekOverlayEscapeStackIds(), ['inner-capability-echo-card']);
  ui.dispose();
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  assert.equal(doc.body.querySelector('.' + INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS), null);
});

test('JA and ZH copy render from the slice', async () => {
  for (const [locale, keep, later] of [
    ['ja', '自分の力アーカイブに残す', '今回は残さない'],
    ['zh', '收入我的能力档案', '这次先不记']
  ]) {
    const doc = installDom();
    const ui = new InnerCapabilityEchoCardUI(null, { locale, isGlobalMuted: true });
    ui.open(await echo({ locale }));
    const root = doc.body.querySelector('.' + INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS);
    assert.equal(root.querySelector('[data-action="keep"]').textContent, keep);
    assert.equal(root.querySelector('[data-action="not-this-time"]').textContent, later);
    ui.dispose();
  }
  assert.equal(innerCapabilityEchoText('NO_SUCH_KEY', 'en'), 'NO_SUCH_KEY');
});

test('styles: warm glass, SUPPORT_MODAL layer, shared button tokens, no dark plates', () => {
  const css = innerCapabilityEchoCardCss();
  assert.match(css, /rgba\(255, 252, 245, 0\.62\)/);
  assert.ok(css.includes(`z-index: ${Z.SUPPORT_MODAL};`));
  assert.ok(css.includes(PRIMARY_BTN_BG));
  assert.ok(css.includes(SECONDARY_BTN_BG));
  assert.doesNotMatch(css, /background:[^;]*#2c1f14/i);
  assert.doesNotMatch(css, /background:[^;]*(#000|#111|black|mint)/i);
});

test('open / close / Esc / backdrop / Not this time never write the store', async () => {
  const storage = memStorage();
  const dismissed = [];
  const confirmed = [];
  const e = await echo();

  let doc = installDom();
  let ui = new InnerCapabilityEchoCardUI(null, { storage, isGlobalMuted: true, onDismiss: (i) => dismissed.push(i.reason), onConfirm: (p) => confirmed.push(p) });
  ui.open(e);
  ui.close('programmatic');

  doc = installDom();
  ui = new InnerCapabilityEchoCardUI(null, { storage, isGlobalMuted: true, onDismiss: (i) => dismissed.push(i.reason), onConfirm: (p) => confirmed.push(p) });
  ui.open(e);
  assert.equal(pressEscape(), true);
  assert.equal(ui.isShowing, false);

  doc = installDom();
  ui = new InnerCapabilityEchoCardUI(null, { storage, isGlobalMuted: true, onDismiss: (i) => dismissed.push(i.reason), onConfirm: (p) => confirmed.push(p) });
  ui.open(e);
  doc.body.querySelector('.' + INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS).dispatch('click');
  assert.equal(ui.isShowing, false);

  doc = installDom();
  ui = new InnerCapabilityEchoCardUI(null, { storage, isGlobalMuted: true, onDismiss: (i) => dismissed.push(i.reason), onConfirm: (p) => confirmed.push(p) });
  ui.open(e);
  doc.body.querySelector('[data-action="not-this-time"]').click();
  assert.equal(ui.isShowing, false);

  doc = installDom();
  ui = new InnerCapabilityEchoCardUI(null, { storage, isGlobalMuted: true, onDismiss: (i) => dismissed.push(i.reason), onConfirm: (p) => confirmed.push(p) });
  ui.open(e);
  doc.body.querySelector('[aria-label="Close without keeping"]').click();

  assert.equal(storage.writes, 0);
  assert.equal(storage.map.has(INNER_CAPABILITY_STORAGE_KEY), false);
  assert.equal(confirmed.length, 0);
  assert.deepEqual(dismissed, ['escape', 'backdrop', 'not_this_time', 'close']);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('Keep calls onConfirm exactly once with confirmed paired payload', async () => {
  const doc = installDom();
  const calls = [];
  const ui = new InnerCapabilityEchoCardUI(null, { isGlobalMuted: true, onConfirm: (p) => { calls.push(p); return { ok: true }; } });
  ui.open(await echo());
  const keep = doc.body.querySelector('[data-action="keep"]');
  await keep.listeners.click[0]();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].confirmed, true);
  assert.equal(calls[0].origin, 'paired_quotes');
  assert.equal(calls[0].capabilityId, 'awareness');
  assert.equal(ui.isShowing, false);
});

test('Keep with storage and no onConfirm writes through confirmInnerCapabilityMoment', async () => {
  const doc = installDom();
  const storage = memStorage();
  const ui = new InnerCapabilityEchoCardUI(null, { storage, isGlobalMuted: true, now: '2026-12-21T10:00:00.000Z' });
  ui.open(await echo());
  const result = await ui.confirm();
  // No source lines in storage → K1 re-derives no valid pair and refuses; still no silent write.
  assert.equal(result.ok, false);
  assert.equal(listInnerCapabilityTimeline(storage).length, 0);
  assert.equal(ui.isShowing, false);
});

test('fail-closed: not-ok echo or crisis quote refuses to open and renders nothing', async () => {
  const doc = installDom();
  const ui = new InnerCapabilityEchoCardUI(null, { isGlobalMuted: true });
  assert.deepEqual(ui.open({ ok: false, reason: 'crisis_blocked', card: null }), { ok: false, reason: 'echo_not_ok' });
  assert.deepEqual(ui.open(null), { ok: false, reason: 'echo_not_ok' });
  const good = await echo();
  const crisis = { ...good, card: { ...good.card, later: { text: 'I want to die', at: '' } } };
  assert.deepEqual(ui.open(crisis), { ok: false, reason: 'crisis_blocked' });
  const unknown = { ...good, card: { ...good.card, capabilityId: 'score' } };
  assert.equal(ui.open(unknown).ok, false);
  assert.equal(validateInnerCapabilityEchoForCard(good).ok, true);
  assert.equal(doc.body.querySelector('.' + INNER_CAPABILITY_ECHO_CARD_ROOT_CLASS), null);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('muted card never speaks; unmuted card may speak once', async () => {
  installDom();
  const spoken = [];
  const muted = new InnerCapabilityEchoCardUI(null, { isGlobalMuted: true, speak: (t) => spoken.push(t) });
  assert.equal(muted.open(await echo()).spoke, false);
  muted.dispose();
  const open = new InnerCapabilityEchoCardUI(null, { isGlobalMuted: false, speak: (t) => spoken.push(t) });
  assert.equal(open.open(await echo()).spoke, true);
  open.dispose();
  assert.equal(spoken.length, 1);
});

test('slice has matching EN / JA / ZH keys and UI does not import localeSliceModules', () => {
  const slice = JSON.parse(readFileSync(join(here, '../locales/slices/inner-capability-echo.json'), 'utf8'));
  const en = Object.keys(slice.en).sort().join(',');
  assert.equal(Object.keys(slice.ja).sort().join(','), en);
  assert.equal(Object.keys(slice.zh).sort().join(','), en);
  for (const k of Object.keys(slice.en)) assert.match(k, /^INNER_CAPABILITY_ECHO_[A-Z_]+$/);
  const src = readFileSync(join(here, 'InnerCapabilityEchoCardUI.js'), 'utf8');
  assert.doesNotMatch(src, /from '[^']*localeSliceModules/);
  assert.match(src, /from '\.\.\/core\/overlayEscapeStack\.js'/);
});
