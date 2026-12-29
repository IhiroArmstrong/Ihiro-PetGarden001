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
  syncHomeV2LeftQuietCircle,
  unmountHomeV2LeftQuietCircle,
  getQuietCircleSharedQuietSummaries,
  resetQuietCircleLeftRailStateForTests,
  HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID
} from './homeV2LeftQuietCircleMount.js';
import { resetOverlayEscapeStackForTests } from '../core/overlayEscapeStack.js';

const here = dirname(fileURLToPath(import.meta.url));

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
  get parentElement() { return this.parentNode; }
  get nextSibling() {
    if (!this.parentNode) return null;
    const i = this.parentNode.children.indexOf(this);
    return this.parentNode.children[i + 1] ?? null;
  }
  get nextElementSibling() { return this.nextSibling; }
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
  click() {
    if (this.disabled) return null;
    return this.dispatchEvent({ type: 'click', target: this, preventDefault() {}, stopImmediatePropagation() {} });
  }
  focus() { this.ownerDocument.activeElement = this; }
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
  const listeners = new El('document', null);
  const doc = {
    createElement: (tag) => new El(tag, doc),
    addEventListener: (...args) => listeners.addEventListener(...args),
    removeEventListener: (...args) => listeners.removeEventListener(...args),
    getElementById(id) {
      return [doc.head, doc.body, ...doc.head.descendants(), ...doc.body.descendants()].find((e) => e.id === id) || null;
    },
    activeElement: null
  };
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  const left = doc.createElement('aside');
  left.id = 'ft-home-v2-left';
  const where = doc.createElement('section');
  where.id = 'ft-home-v2-skeleton-left-where';
  const reflection = doc.createElement('section');
  reflection.id = 'ft-home-v2-left-quiet-reflection';
  const overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  left.appendChild(where);
  left.appendChild(reflection);
  doc.body.appendChild(left);
  doc.body.appendChild(overlay);
  globalThis.document = doc;
  resetOverlayEscapeStackForTests();
  resetQuietCircleLeftRailStateForTests();
  t.after(() => {
    unmountHomeV2LeftQuietCircle(doc);
    resetOverlayEscapeStackForTests();
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  });
  return { doc, left, where, reflection, overlay };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function deps(overrides = {}) {
  const calls = [];
  const timers = [];
  const base = {
    calls,
    timers,
    readMembership: () => ({ circleId: 'c', memberId: 'm', code: 'ABC123' }),
    peekCircleSit: async () => { calls.push(['peek']); return { ok: true, active: false, sit: null, serverNowMs: 1000, receivedAtLocalMs: 1000 }; },
    startCircleSit: async (opts) => { calls.push(['start', opts.durationMin]); return { ok: true, active: true, sit: null, serverNowMs: 1000, receivedAtLocalMs: 1000 }; },
    joinCircleSit: async () => { calls.push(['join']); return { ok: true, active: true, sit: null, serverNowMs: 1000, receivedAtLocalMs: 1000 }; },
    sendCirclePresenceHeartbeat: async (opts) => { calls.push(['presence', opts.state ?? null]); return { ok: true, sittingOthers: 2, presenceState: 'sitting', presenceStates: [] }; },
    openCirclePanel: () => { calls.push(['open-panel']); },
    now: () => 1000,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {}
  };
  return { ...base, ...overrides };
}

test('mounts the Quiet Circle host directly after A Quiet Reflection, idempotently', (t) => {
  const { doc, left, reflection } = setup(t);
  const trailing = doc.createElement('div');
  trailing.id = 'trailing';
  left.appendChild(trailing);
  const card = syncHomeV2LeftQuietCircle(doc, deps());
  assert.ok(card);
  const host = doc.getElementById(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID);
  assert.equal(reflection.nextElementSibling, host);
  assert.equal(host.nextElementSibling, trailing);
  assert.ok(host.querySelector('[data-testid="quiet-circle-home-rail-card"]'));
  syncHomeV2LeftQuietCircle(doc, deps());
  assert.equal(left.children.filter((c) => c.id === HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID).length, 1);
  assert.equal(host.querySelectorAll('[data-testid="quiet-circle-home-rail-card"]').length, 1);
  // Reflection re-inserted after the circle host: next sync restores the order.
  left.insertBefore(host, reflection);
  syncHomeV2LeftQuietCircle(doc, deps());
  assert.equal(reflection.nextElementSibling, host);
});

test('unmounts with the v2 chrome and does nothing without a left rail', (t) => {
  const { doc } = setup(t);
  syncHomeV2LeftQuietCircle(doc, deps());
  unmountHomeV2LeftQuietCircle(doc);
  assert.equal(doc.getElementById(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID), null);
  doc.getElementById('ft-home-v2-left').remove();
  assert.equal(syncHomeV2LeftQuietCircle(doc, deps()), null);
});

test('Sit Together starts a sit when none is live, joins when one is live, and sends silent presence', async (t) => {
  const { doc } = setup(t);
  const d = deps();
  syncHomeV2LeftQuietCircle(doc, d);
  await flush();
  const host = doc.getElementById(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID);
  host.querySelector('[data-qc="duration-20"]').click();
  host.querySelector('[data-qc="join-sit-together"]').click();
  await flush(); await flush(); await flush();
  assert.ok(d.calls.some((c) => c[0] === 'start' && c[1] === 20), JSON.stringify(d.calls));
  assert.ok(d.calls.some((c) => c[0] === 'presence' && c[1] === 'sitting'));

  const live = deps({
    peekCircleSit: async () => ({
      ok: true, active: true, serverNowMs: 1000, receivedAtLocalMs: 1000,
      sit: { sessionId: 's1', startsAtMs: 0, endsAtMs: 600000, durationMin: 10, participants: [], participantCount: 1 }
    })
  });
  unmountHomeV2LeftQuietCircle(doc);
  syncHomeV2LeftQuietCircle(doc, live);
  await flush();
  doc.getElementById(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID).querySelector('[data-qc="join-sit-together"]').click();
  await flush(); await flush(); await flush();
  assert.ok(live.calls.some((c) => c[0] === 'join'), JSON.stringify(live.calls));
  assert.ok(!live.calls.some((c) => c[0] === 'start'));
});

test('without membership, Sit Together opens the existing Circle panel instead of calling the cloud', async (t) => {
  const { doc } = setup(t);
  const d = deps({ readMembership: () => null });
  syncHomeV2LeftQuietCircle(doc, d);
  doc.getElementById(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID).querySelector('[data-qc="join-sit-together"]').click();
  await flush();
  assert.ok(d.calls.some((c) => c[0] === 'open-panel'));
  assert.ok(!d.calls.some((c) => c[0] === 'start' || c[0] === 'join'));
});

test('Open circle shows A Gentle Welcome once in #ui-overlay, then opens the panel', async (t) => {
  const { doc, overlay } = setup(t);
  const d = deps();
  syncHomeV2LeftQuietCircle(doc, d);
  const open = () => doc.getElementById(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID).querySelector('[data-qc="open-circle"]').click();
  open();
  const welcome = overlay.querySelector('.qc-shared-layer');
  assert.ok(welcome, 'welcome layer mounted in #ui-overlay');
  assert.match(welcome.textContent, /A Gentle Welcome/);
  assert.ok(!d.calls.some((c) => c[0] === 'open-panel'));
  welcome.querySelector('[data-qc="enter-quietly"], [data-qc="welcome-enter"], button.qc-shared-primary')?.click();
  await flush();
  open();
  assert.ok(d.calls.some((c) => c[0] === 'open-panel'));
});

test('joined shared sit ending shows We Sat Together Today; summary stays in memory only', async (t) => {
  const { doc, overlay } = setup(t);
  const sit = { sessionId: 's9', startsAtMs: 0, endsAtMs: 5000, durationMin: 5, participants: [{ memberId: 'a' }, { memberId: 'b' }], participantCount: 2 };
  const d = deps({
    startCircleSit: async () => ({ ok: true, active: true, sit, serverNowMs: 1000, receivedAtLocalMs: 1000 })
  });
  syncHomeV2LeftQuietCircle(doc, d);
  await flush();
  doc.getElementById(HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID).querySelector('[data-qc="join-sit-together"]').click();
  await flush(); await flush(); await flush();
  assert.equal(d.timers.length, 1);
  d.timers[0].fn();
  const memorial = overlay.querySelector('.qc-shared-layer');
  assert.ok(memorial, 'memorial mounted in #ui-overlay');
  assert.match(memorial.textContent, /We Sat Together Today/);
  const skip = memorial.descendants().find((e) => e.tagName === 'BUTTON' && /skip/i.test(e.textContent));
  assert.ok(skip, 'skip button');
  skip.click();
  const summaries = getQuietCircleSharedQuietSummaries();
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].participantCount, 2);
  assert.equal(summaries[0].reflectionLine, '');
});

test('phase2 calls the independent mount and forbidden files stay untouched by this knife', () => {
  const phase2 = readFileSync(join(here, 'homeLayoutV2Phase2.js'), 'utf8');
  assert.match(phase2, /syncHomeV2LeftQuietCircle\(document\)/);
  assert.match(phase2, /unmountHomeV2LeftQuietCircle\(document\)/);
  const mount = readFileSync(join(here, 'homeV2LeftQuietCircleMount.js'), 'utf8');
  assert.doesNotMatch(mount, /localStorage\.setItem|GrowthJourneyDetailUI/);
  assert.match(mount, /#ft-home-v2-left-quiet-reflection|HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID_REF/);
  assert.doesNotMatch(mount, /#2c1f14|rank|streak/i);
});
