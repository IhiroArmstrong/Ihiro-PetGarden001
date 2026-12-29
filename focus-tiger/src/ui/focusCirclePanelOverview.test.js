/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';



class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {
      cssText: '',
      removeProperty(p) {
        const v = this[p];
        delete this[p];
        return v ?? '';
      },
      setProperty(p, v) {
        this[p] = String(v);
      },
      getPropertyValue(p) {
        return this[p] ?? '';
      }
    };
    this.listeners = new Map();
    this.className = '';
    this.textContent = '';
    this.value = '';
    this._hidden = false;
    const cls = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => cls.add(x)),
      remove: (...c) => c.forEach((x) => cls.delete(x)),
      contains: (c) => cls.has(c),
      toggle: (c, f) => {
        const on = f === undefined ? !cls.has(c) : Boolean(f);
        if (on) cls.add(c);
        else cls.delete(c);
        return on;
      }
    };
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.attributes.set('id', String(v));
  }
  get parentElement() {
    return this.parentNode;
  }
  get hidden() {
    return this._hidden;
  }
  set hidden(v) {
    this._hidden = Boolean(v);
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  hasAttribute(n) {
    return this.attributes.has(n);
  }
  removeAttribute(n) {
    this.attributes.delete(n);
  }
  _adopt(n) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
  }
  appendChild(n) {
    this._adopt(n);
    this.children.push(n);
    return n;
  }
  append(...ns) {
    ns.forEach((n) => this.appendChild(n));
  }
  prepend(...ns) {
    ns.slice()
      .reverse()
      .forEach((n) => {
        this._adopt(n);
        this.children.unshift(n);
      });
  }
  insertBefore(n, ref) {
    if (ref == null) return this.appendChild(n);
    this._adopt(n);
    const i = this.children.indexOf(ref);
    if (i >= 0) this.children.splice(i, 0, n);
    else this.children.push(n);
    return n;
  }
  removeChild(n) {
    n.remove();
    return n;
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  replaceChildren(...ns) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    ns.forEach((n) => this.appendChild(n));
  }
  addEventListener(t, f) {
    const l = this.listeners.get(t) || [];
    l.push(f);
    this.listeners.set(t, l);
  }
  removeEventListener(t, f) {
    const l = this.listeners.get(t) || [];
    this.listeners.set(t, l.filter((x) => x !== f));
  }
  dispatchEvent(ev) {
    for (const f of [...(this.listeners.get(ev.type) || [])]) f.call(this, ev);
    return true;
  }
  focus() {}
  blur() {}
  select() {}
  getBoundingClientRect() {
    return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }
  scrollIntoView() {}
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
  querySelectorAll(sel) {
    const m = /^\[data-testid="?([^"\]]+)"?\]$/.exec(sel);
    if (m) return [...this.descendants()].filter((n) => n.dataset.testid === m[1]);
    if (/^[a-z]+$/i.test(sel)) {
      return [...this.descendants()].filter((n) => n.tagName === sel.toUpperCase());
    }
    const cls = /^\.([\w-]+)$/.exec(sel);
    if (cls) {
      return [...this.descendants()].filter((n) =>
        String(n.className).split(/\s+/).includes(cls[1])
      );
    }
    return [];
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] ?? null;
  }
  closest() {
    return null;
  }
  contains(n) {
    return [...this.descendants()].includes(n);
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.ownerDocument = this;
    this.documentElement = new FakeElement(this, 'html');
    this.head = new FakeElement(this, 'head');
    this.body = new FakeElement(this, 'body');
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
  createTextNode(text) {
    const n = new FakeElement(this, '#text');
    n.textContent = String(text);
    return n;
  }
  getElementById(id) {
    for (const root of [this.head, this.body]) {
      if (root.id === id) return root;
      for (const n of root.descendants()) if (n.id === id) return n;
    }
    return null;
  }
}

function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    }
  };
}

const GLOBAL_KEYS = [
  'document',
  'window',
  'location',
  'navigator',
  'HTMLElement',
  'Node',
  'localStorage',
  'desktopShell',
  'innerWidth',
  'addEventListener',
  'removeEventListener',
  'matchMedia',
  'getComputedStyle',
  'requestAnimationFrame'
];

let savedGlobals = new Map();

/** Desktop shell bridge whose cloud POST is driven by the test. */
function installDom(cloudPostJson) {
  savedGlobals = new Map();
  for (const k of GLOBAL_KEYS) {
    savedGlobals.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  }
  const doc = new FakeDocument();
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.location = { search: '?product=1', href: 'http://127.0.0.1/?product=1' };
  globalThis.HTMLElement = FakeElement;
  globalThis.Node = FakeElement;
  globalThis.innerWidth = 1280;
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  globalThis.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {}
  });
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: memoryStorage()
  });
  globalThis.desktopShell = { isDesktop: true, cloudPostJson };
  return doc;
}

function restoreDom() {
  for (const [k, d] of savedGlobals) {
    if (d) Object.defineProperty(globalThis, k, d);
    else delete globalThis[k];
  }
}


const membershipMod = await import('../core/focusCircleMembership.js');
const passive = await import('../core/focusCirclePassiveShare.js');
const presenceMod = await import('../core/focusCirclePresence.js');
const i18n = await import('../locales/i18n.js');
const escape = await import('../core/overlayEscapeStack.js');
const { FocusCirclePanelUI } = await import('./FocusCirclePanelUI.js');
const buttons = await import('./buttonStyles.js');
const overviewSlice = JSON.parse(readFileSync(new URL('../locales/slices/quiet-circle-overview-card.json', import.meta.url), 'utf8'));
const panelSlice = JSON.parse(readFileSync(new URL('../locales/slices/focus-circle-panel-overview.json', import.meta.url), 'utf8'));

const SELF = '11111111-1111-4111-8111-111111111111';
const PEER = '22222222-2222-4222-8222-222222222222';
const MEMBERSHIP = { circleId: 'circle-overview', memberId: SELF, code: 'ABC234' };
const tick = async () => {
  for (let i = 0; i < 8; i++) await new Promise((resolve) => setImmediate(resolve));
};
const click = async (el) => {
  assert.ok(el, 'element exists');
  if (!el.disabled) el.dispatchEvent({ type: 'click', target: el });
  await tick();
};
const cards = (panel) => panel.root.querySelectorAll('[data-testid="quiet-circle-overview-card"]');

function fixture(t, { member = true } = {}) {
  const state = {
    calls: [],
    sit: null,
    failSit: false,
    holdPeek: null
  };
  const makeSit = (durationMin = 10, participants = null) => {
    const now = Date.now();
    return {
      sessionId: 'sit-1',
      hostMemberId: PEER,
      startsAtMs: now - 1000,
      durationMin,
      endsAtMs: now + durationMin * 60000,
      phase: 'sitting',
      participants: participants || [
        { memberId: PEER, nickname: 'Aki' },
        { memberId: SELF }
      ],
      rank: 1,
      confideText: 'private confession'
    };
  };
  state.makeSit = makeSit;
  const doc = installDom(async (path, body) => {
    const req = JSON.parse(body);
    state.calls.push(req);
    const base = { ok: true, schemaVersion: membershipMod.FOCUS_CIRCLE_SCHEMA_VERSION };
    let reply = { ...base, traces: [] };
    if (req.action === 'create' || req.action === 'join' || req.action === 'status') {
      reply = { ...base, ...MEMBERSHIP, memberId: req.memberId || SELF, memberCount: 1 };
    } else if (req.action === 'presence_peek') {
      reply = {
        ...base,
        sittingOthers: 1,
        hereTodayOthers: 1,
        sittingPeers: [{ memberId: PEER, nickname: 'Aki' }]
      };
    } else if (req.action === 'presence_heartbeat') {
      reply = { ...base, sittingOthers: 1, presenceStates: [] };
    } else if (req.action.startsWith('sit_')) {
      if (req.action === 'sit_peek' && state.holdPeek) await state.holdPeek;
      if (state.failSit && req.action !== 'sit_peek') throw new Error('offline');
      if (req.action === 'sit_start' && !state.sit) state.sit = makeSit(req.durationMin);
      reply = { ...base, serverNowMs: Date.now(), active: Boolean(state.sit), sit: state.sit };
    }
    return { ok: true, body: reply };
  });
  // The overview queries specific data attributes; support those in this harness.
  const query = FakeElement.prototype.querySelectorAll;
  FakeElement.prototype.querySelectorAll = function (sel) {
    const m = /^\[data-testid="?([^"\]]+)"?\]$/.exec(sel);
    if (m) {
      return [...this.descendants()].filter(
        (n) => n.dataset.testid === m[1] || n.getAttribute('data-testid') === m[1]
      );
    }
    return query.call(this, sel);
  };
  const events = new EventTarget();
  const tracked = [];
  globalThis.addEventListener = (type, fn, opts) => {
    tracked.push({ type, fn });
    events.addEventListener(type, fn, opts);
  };
  globalThis.removeEventListener = (type, fn, opts) => {
    const i = tracked.findIndex((x) => x.type === type && x.fn === fn);
    if (i >= 0) tracked.splice(i, 1);
    events.removeEventListener(type, fn, opts);
  };
  savedGlobals.set('dispatchEvent', Object.getOwnPropertyDescriptor(globalThis, 'dispatchEvent'));
  globalThis.dispatchEvent = (ev) => events.dispatchEvent(ev);

  presenceMod.resetFocusCirclePresenceForTests();
  escape.resetOverlayEscapeStackForTests();
  i18n.setLocale('en', { persist: false });
  if (member) {
    localStorage.setItem(membershipMod.FOCUS_CIRCLE_STORAGE_KEY, JSON.stringify(MEMBERSHIP));
  }
  let closed = 0;
  const mount = doc.createElement('div');
  doc.body.appendChild(mount);
  const panel = new FocusCirclePanelUI(mount, { onClose: () => { closed += 1; } });
  let destroyed = false;
  const destroy = () => {
    if (!destroyed) {
      destroyed = true;
      panel.destroy();
    }
  };
  t.after(() => {
    destroy();
    i18n.setLocale('en', { persist: false });
    escape.resetOverlayEscapeStackForTests();
    presenceMod.resetFocusCirclePresenceForTests();
    FakeElement.prototype.querySelectorAll = query;
    restoreDom();
  });
  return { doc, panel, state, tracked, destroy, closed: () => closed };
}

const actions = (state) => state.calls.map((c) => c.action);
const status = (panel) => panel.overviewMount.querySelector('[data-testid="focus-circle-overview-status"]');

test('opening My circle mounts one live overview and shows only public summary data', async (t) => {
  const { panel, state } = fixture(t);
  assert.equal(cards(panel).length, 0);
  panel.openPanel();
  panel.openPanel();
  await tick();
  assert.equal(cards(panel).length, 1);
  const card = panel._overview.card;
  assert.equal(cards(panel)[0], card.root);
  assert.equal(card.getSnapshot().visitedToday, 1);
  assert.equal(card.getSnapshot().sittingNow, 1);
  assert.deepEqual(card.getSnapshot().seats, [{ name: 'Aki', state: 'sitting' }]);
  assert.equal(actions(state).includes('sit_start'), false);
  assert.equal(actions(state).includes('sit_join'), false);
  assert.equal(actions(state).includes('presence_heartbeat'), false);

  const storageKeys = [];
  for (let i = 0; i < localStorage.length; i++) storageKeys.push(localStorage.key(i));
  assert.deepEqual(storageKeys, [membershipMod.FOCUS_CIRCLE_STORAGE_KEY]);
});

test('Sit Together starts the selected duration once and reports shared sitting', async (t) => {
  const { panel, state } = fixture(t);
  panel.openPanel();
  await tick();
  const card = panel._overview.card;
  await click(card.durationButtons.get(20));
  card.sitButton.dispatchEvent({ type: 'click' });
  card.sitButton.dispatchEvent({ type: 'click' });
  await tick();
  const starts = state.calls.filter((c) => c.action === 'sit_start');
  assert.equal(starts.length, 1);
  assert.equal(starts[0].durationMin, 20);
  assert.equal(starts[0].circleId, MEMBERSHIP.circleId);
  assert.ok(state.calls.some((c) => c.action === 'presence_heartbeat' && c.state === 'sitting'));
  assert.equal(card.getSnapshot().hasActiveSession, true);
  assert.equal(card.sitButton.disabled, false);
  assert.equal(status(panel).textContent, panelSlice.en.FOCUS_CIRCLE_PANEL_OVERVIEW_SIT_JOINED);
  const visible = [...card.root.descendants()]
    .filter((n) => n.tagName !== 'STYLE')
    .map((n) => n.textContent)
    .join(' ');
  assert.doesNotMatch(visible, /private confession|\brank(?:ing)?\b|\bleaderboard\b|\bstreak\b|\bpoints\b/i);
});

test('Join now joins an existing shared sit', async (t) => {
  const { panel, state } = fixture(t);
  state.sit = state.makeSit(5);
  panel.openPanel();
  await tick();
  const card = panel._overview.card;
  assert.equal(card.sitButton.textContent, overviewSlice.en.QUIET_CIRCLE_OVERVIEW_JOIN_SIT);
  await click(card.sitButton);
  assert.equal(actions(state).filter((a) => a === 'sit_join').length, 1);
  assert.equal(actions(state).includes('sit_start'), false);
});

test('failed shared sitting shows a gentle message and allows another attempt', async (t) => {
  const { panel, state } = fixture(t);
  state.failSit = true;
  panel.openPanel();
  await tick();
  const card = panel._overview.card;
  await click(card.sitButton);
  assert.equal(status(panel).hidden, false);
  assert.equal(status(panel).textContent, panelSlice.en.FOCUS_CIRCLE_PANEL_OVERVIEW_SIT_FAILED);
  assert.equal(card.sitButton.disabled, false);
  state.failSit = false;
  await click(card.sitButton);
  assert.equal(card.getSnapshot().hasActiveSession, true);
});

test('creating a circle from My circle still works and refreshes the overview', async (t) => {
  const { panel, state } = fixture(t, { member: false });
  panel.openPanel();
  await tick();
  assert.equal(state.calls.length, 0);
  const initial = panel._overview.card;
  await click(initial.sitButton);
  assert.equal(state.calls.length, 0);
  assert.equal(status(panel).textContent, panelSlice.en.FOCUS_CIRCLE_PANEL_OVERVIEW_NEED_CIRCLE);

  await click(panel.controls.createBtn);
  assert.ok(actions(state).includes('create'));
  assert.ok(membershipMod.readFocusCircleMembership(localStorage));
  assert.equal(panel.controls.inPanel.hidden, false);
  assert.equal(initial.destroyed, true);
  assert.equal(cards(panel).length, 1);

  membershipMod.clearFocusCircleMembership(localStorage);
  await tick();
  assert.equal(cards(panel).length, 1);
  assert.equal(panel._overview.card.getSnapshot().sittingNow, 0);
  assert.equal(panel.controls.notIn.hidden, false);
});

test('joining a circle with an invite code still works', async (t) => {
  const { panel, state } = fixture(t, { member: false });
  panel.openPanel();
  await tick();
  panel.controls.joinInput.value = 'ABC234';
  await click(panel.controls.joinBtn);
  const join = state.calls.find((c) => c.action === 'join');
  assert.ok(join);
  assert.equal(join.code, 'ABC234');
  assert.ok(membershipMod.readFocusCircleMembership(localStorage));
  assert.equal(panel.controls.inPanel.hidden, false);
  assert.equal(cards(panel).length, 1);
});

test('passive sharing remains controlled only by the existing toggle', async (t) => {
  const { panel } = fixture(t);
  panel.openPanel();
  await tick();
  await click(panel._overview.card.sitButton);
  assert.equal(localStorage.getItem(passive.FOCUS_CIRCLE_PASSIVE_SHARE_STORAGE_KEY), null);
  for (const checked of [false, true]) {
    panel.passiveShareCheck.checked = checked;
    panel.passiveShareCheck.dispatchEvent({ type: 'change' });
    assert.equal(passive.isFocusCirclePassiveShareEnabled(localStorage), checked);
  }
  panel.passiveShareCheck.checked = false;
  panel.passiveShareCheck.dispatchEvent({ type: 'change' });
  panel.closePanel();
  panel.openPanel();
  await tick();
  assert.equal(panel.passiveShareCheck.checked, false);
});

test('remounting, closing, Escape and destroying remove overview nodes and listeners', async (t) => {
  const f = fixture(t);
  const { panel, tracked } = f;
  const relevant = () => tracked.filter((x) =>
    x.type === membershipMod.FOCUS_CIRCLE_CHANGE_EVENT ||
    x.type === presenceMod.FOCUS_CIRCLE_SITTING_EVENT
  );
  const baseline = relevant().length;

  panel.openPanel();
  await tick();
  assert.equal(relevant().length, baseline + 2);
  const first = panel._overview.card;
  await click(first.durationButtons.get(5));
  panel._mountOverview();
  await tick();
  assert.equal(first.destroyed, true);
  assert.equal(first.root.parentNode, null);
  assert.equal(first.sitButton.listeners.get('click').length, 0);
  assert.equal(cards(panel).length, 1);
  assert.equal(relevant().length, baseline + 2);
  assert.equal(panel._overview.card.getSnapshot().durationMin, 5);

  i18n.setLocale('ja', { persist: false });
  panel._refreshTexts();
  await tick();
  assert.equal(cards(panel).length, 1);
  assert.equal(panel._overview.card.root.getAttribute('lang'), 'ja');

  const second = panel._overview.card;
  await click(panel.closeBtn);
  assert.equal(panel.isOpen(), false);
  assert.equal(f.closed(), 1);
  assert.equal(second.destroyed, true);
  assert.equal(cards(panel).length, 0);
  assert.equal(relevant().length, baseline);

  panel.openPanel();
  await tick();
  assert.equal(cards(panel).length, 1);
  assert.equal(escape.dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} }), true);
  assert.equal(panel.isOpen(), false);
  assert.equal(cards(panel).length, 0);
  assert.equal(relevant().length, baseline);

  panel.openPanel();
  await tick();
  const last = panel._overview.card;
  f.destroy();
  assert.equal(last.destroyed, true);
  assert.equal(panel.root.parentNode, null);
  assert.equal(relevant().length, 0);
});

test('responses arriving after close do not restore the overview or start a sit', async (t) => {
  const { panel, state } = fixture(t);
  let release;
  state.holdPeek = new Promise((resolve) => { release = resolve; });
  panel.openPanel();
  await tick();
  const card = panel._overview.card;
  card.sitButton.dispatchEvent({ type: 'click' });
  await tick();
  panel.closePanel();
  release();
  state.holdPeek = null;
  await tick();
  assert.equal(card.destroyed, true);
  assert.equal(cards(panel).length, 0);
  assert.equal(actions(state).includes('sit_start'), false);
});

test('visible overview status follows a language change', async (t) => {
  const { panel } = fixture(t, { member: false });
  panel.openPanel();
  await tick();
  await click(panel._overview.card.sitButton);
  i18n.setLocale('ja', { persist: false });
  await tick();
  assert.equal(status(panel).textContent, panelSlice.ja.FOCUS_CIRCLE_PANEL_OVERVIEW_NEED_CIRCLE);
  assert.equal(cards(panel).length, 1);
});

test('Japanese aria fallback names the quiet circle while named companions keep their names', async (t) => {
  const { panel, state } = fixture(t);
  state.sit = state.makeSit(10);
  i18n.setLocale('ja', { persist: false });
  panel.openPanel();
  await tick();
  const labels = [...panel._overview.card.seats.children].map((li) => li.getAttribute('aria-label'));
  const sitting = overviewSlice.ja.QUIET_CIRCLE_OVERVIEW_SITTING;
  assert.deepEqual(labels, [
    'Akiさんの様子：' + sitting,
    '静かな輪の様子：' + sitting
  ]);
  for (const li of panel._overview.card.seats.children) {
    assert.doesNotMatch(li.getAttribute('aria-label'), /静かな仲間さんの様子/);
  }
});

test('My circle uses shared warm button styles and calm localized copy', async (t) => {
  const { panel, doc } = fixture(t);
  panel.openPanel();
  await tick();
  const css = doc.getElementById('focus-circle-panel-ui-v1').textContent;
  const primary = '#focus-circle-panel button[data-testid="focus-circle-create"],\n      #focus-circle-panel .qc-overview button.qco-sit {';
  assert.ok(css.includes(primary));
  const rule = css.slice(css.indexOf(primary), css.indexOf('}', css.indexOf(primary)));
  assert.ok(rule.includes('linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)'));
  assert.ok(rule.includes('color: #fffaf2'));
  const secondaryStart = css.indexOf('.focus-circle-panel button {');
  const secondary = css.slice(secondaryStart, css.indexOf('}', secondaryStart));
  assert.ok(secondary.includes('background: ' + buttons.SECONDARY_BTN_BG));
  assert.match(secondary, /backdrop-filter: blur/);
  assert.doesNotMatch(css + panel._overview.card.root.children[0].textContent,
    /background(?:-color)?:\s*(?:#2c1f14|#000(?:000)?\b|#111\b|black|#[0-9a-f]*mint)/i);
  assert.doesNotMatch(css, /#(?:22c55e|10b981|16a34a|4ade80|2dd4bf)\b/i);
  assert.ok(panel._overview.card.root.children[0].textContent.includes('rgba(250, 243, 228'));

  const overviewCss = panel._overview.card.root.children[0].textContent;
  assert.doesNotMatch(overviewCss, /overflow-wrap:\s*anywhere/);
  assert.deepEqual(Object.keys(panelSlice).sort(), ['en', 'ja', 'zh']);
  assert.deepEqual(Object.keys(panelSlice.ja).sort(), Object.keys(panelSlice.en).sort());
  assert.deepEqual(Object.keys(panelSlice.zh).sort(), Object.keys(panelSlice.en).sort());
  const english = Object.values(panelSlice.en).concat(Object.values(overviewSlice.en)).join(' ');
  assert.doesNotMatch(english, /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|sutras?|mantras?|monks?|karma|nirvana|dharma|prayers?|pray|bless\w*|worship\w*|sangha|zazen|badges?)\b/i);
  assert.doesNotMatch(english, /\b(rank|ranking|leaderboard|streak|points|check-in)\b/i);
});
