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
const presenceMod = await import('../core/focusCirclePresence.js');
const i18n = await import('../locales/i18n.js');
const escape = await import('../core/overlayEscapeStack.js');
const { FocusCirclePanelUI } = await import('./FocusCirclePanelUI.js');
const buttons = await import('./buttonStyles.js');
const rail = await import('./homeV2LeftQuietCircleMount.js');
const welcomeMod = await import('./QuietCircleWelcomeAndMemorialUI.js');
const copy = JSON.parse(readFileSync(new URL('../locales/slices/focus-circle-memorial-share.json', import.meta.url), 'utf8'));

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


const find = (scope, name) => scope.querySelector('[data-testid="focus-circle-memorial-' + name + '"]');
const text = (locale, key) => copy[locale]['FOCUS_CIRCLE_MEMORIAL_SHARE_' + key];
const summary = (overrides = {}) => ({
  participantCount: 3,
  sharedQuietCount: 3,
  durationMinutes: 10,
  reflectionLine: 'My personal reflection stays private',
  completedAt: '2026-12-29T09:15:00.000Z',
  ...overrides
});
const announce = (detail) => globalThis.dispatchEvent(
  new CustomEvent('focus-tiger:quiet-circle-shared-summary', { detail })
);
const allText = (el) => el
  ? [el.tagName === 'STYLE' ? '' : el.textContent, ...el.children.map(allText)].join(' ')
  : '';

function setup(t, options = {}) {
  const opts = { canvas: true, objects: true, clipboard: true, ...options };
  rail.resetQuietCircleLeftRailStateForTests();
  const f = fixture(t, { member: Boolean(opts.member) });
  const { doc, panel } = f;
  const saved = [];
  const define = (target, key, value) => {
    saved.push([target, key, Object.getOwnPropertyDescriptor(target, key)]);
    Object.defineProperty(target, key, { configurable: true, writable: true, value });
  };
  const env = { created: [], revoked: [], downloads: [], images: [], texts: [], drawn: [] };
  const originalCreate = doc.createElement.bind(doc);
  doc.createElement = (tag) => {
    const el = originalCreate(tag);
    Object.defineProperty(el, 'innerHTML', {
      set() { throw new Error('innerHTML is forbidden'); }
    });
    if (tag === 'canvas') {
      el.width = 0;
      el.height = 0;
      const ctx = {
        fillStyle: '',
        font: '',
        fillRect() {},
        drawImage() {},
        fillText(value) { env.drawn.push(String(value)); },
        measureText(value) { return { width: Array.from(String(value)).length * 12 }; },
        createRadialGradient: () => ({ addColorStop() {} }),
        save() {},
        restore() {}
      };
      el.getContext = () => opts.canvas ? ctx : null;
      el.toDataURL = () => 'data:image/png;base64,iVBORw0KGgo=';
      el.toBlob = (cb) => cb(new Blob(['png'], { type: 'image/png' }));
    }
    if (tag === 'a') el.click = () => env.downloads.push({ href: el.href, download: el.download });
    return el;
  };
  define(URL, 'createObjectURL', opts.objects ? () => {
    const url = 'blob:keepsake-' + (env.created.length + 1);
    env.created.push(url);
    return url;
  } : undefined);
  define(URL, 'revokeObjectURL', opts.objects ? (url) => env.revoked.push(url) : undefined);
  define(globalThis, 'navigator', opts.clipboard ? {
    clipboard: {
      write: async (items) => { env.images.push(items); },
      writeText: async (value) => { env.texts.push(value); }
    }
  } : {});
  define(globalThis, 'ClipboardItem', class {
    constructor(data) { this.data = data; }
  });
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    rail.unmountHomeV2LeftQuietCircle(doc);
    f.destroy();
    for (const [target, key, descriptor] of saved.reverse()) {
      if (descriptor) Object.defineProperty(target, key, descriptor);
      else delete target[key];
    }
    rail.resetQuietCircleLeftRailStateForTests();
  };
  t.after(cleanup);
  if (opts.data !== false) {
    for (const item of opts.data || [summary()]) announce(item);
  }
  panel.openPanel();
  return { ...f, env, opts };
}

function assertReleased(f) {
  assert.deepEqual([...f.env.revoked].sort(), [...f.env.created].sort());
}

test('My circle mounts one keepsake entry in the overview and removes it when closed', async (t) => {
  const f = setup(t);
  const { panel } = f;
  assert.equal(panel.overviewMount.querySelectorAll('[data-testid="focus-circle-memorial-open"]').length, 1);
  assert.equal(find(panel.root, 'open').textContent, text('en', 'ENTRY'));
  assert.equal(find(panel.root, 'preview'), null);
  panel._mountOverview();
  assert.equal(panel.overviewMount.querySelectorAll('[data-testid="focus-circle-memorial"]').length, 1);
  panel.closePanel();
  assert.equal(find(panel.root, 'open'), null);
  panel.openPanel();
  assert.ok(find(panel.overviewMount, 'open'));
});

test('keepsake preview uses the latest summary, keeps footer and reflections off, and downloads and copies', async (t) => {
  const f = setup(t, {
    data: [
      summary({ participantCount: 5, sharedQuietCount: 5, completedAt: '2026-12-29T10:00:00.000Z' }),
      summary({ participantCount: 2, sharedQuietCount: 2, completedAt: '2026-12-28T10:00:00.000Z' })
    ]
  });
  const { panel, env } = f;
  await click(find(panel.root, 'open'));
  const preview = find(panel.root, 'preview');
  assert.ok(preview);
  assert.match(find(preview, 'image').src, /^blob:keepsake-/);
  assert.ok(env.drawn.includes('5 people sat quietly together'));
  assert.ok(!env.drawn.includes('2 people sat quietly together'));
  assert.ok(!env.drawn.some((line) => line.includes('Made with Samatia')));
  assert.ok(!env.drawn.some((line) => line.includes('My personal reflection')));

  await click(find(preview, 'download'));
  assert.equal(env.downloads.length, 1);
  assert.equal(env.downloads[0].download, 'quiet-circle-shared-sit.png');
  assert.equal(find(preview, 'status').textContent, text('en', 'DOWNLOADED'));

  await click(find(preview, 'copy-image'));
  assert.equal(env.images.length, 1);
  assert.ok(env.images[0][0].data['image/png'] instanceof Blob);
  assert.equal(find(preview, 'status').textContent, text('en', 'IMAGE_COPIED'));

  await click(find(preview, 'copy-summary'));
  assert.match(env.texts[0], /5 people sat quietly together/);
  assert.doesNotMatch(env.texts[0], /personal reflection|Made with Samatia/);
  assert.ok(!env.drawn.some((line) => line.includes('Made with Samatia')));

  const download = find(preview, 'download');
  await click(find(preview, 'close'));
  assert.equal(find(panel.root, 'preview'), null);
  assert.equal(panel.isOpen(), true);
  assertReleased(f);
  await click(download);
  assert.equal(env.downloads.length, 1);
});

test('keepsake passes explicit footer-off options to every bridge call', async (t) => {
  const f = setup(t);
  const original = await import('../core/socialShare/quietCircleMemorialShareBridge.js');
  const { mountFocusCircleMemorialShare } = await import('./focusCircleMemorialShareMount.js');
  const calls = [];
  const bridge = {};
  for (const name of ['buildQuietCircleMemorialSharePayload', 'exportQuietCircleMemorialSharePng', 'runQuietCircleMemorialShareAction']) {
    bridge[name] = (...args) => {
      calls.push({ name, args });
      return original[name](...args);
    };
  }
  const mounted = mountFocusCircleMemorialShare(f.panel.overviewMount, {
    bridge,
    readSummaries: () => [summary({ includeFooter: true })]
  });
  await mounted.open();
  await click(find(mounted.root, 'download'));
  await click(find(mounted.root, 'copy-image'));
  assert.deepEqual(calls.map((c) => c.name), [
    'buildQuietCircleMemorialSharePayload',
    'exportQuietCircleMemorialSharePng',
    'runQuietCircleMemorialShareAction',
    'runQuietCircleMemorialShareAction'
  ]);
  assert.equal(calls[0].args[1].includeFooter, false);
  assert.equal(calls[0].args[1].shareReflection, false);
  assert.equal(calls[1].args[1].includeFooter, false);
  assert.equal(calls[2].args[0], 'save');
  assert.equal(calls[2].args[2].includeFooter, false);
  assert.equal(calls[3].args[0], 'copy');
  assert.equal(calls[3].args[2].includeFooter, false);
  mounted.destroy();
  assertReleased(f);
});

test('a finished shared sit found from My circle supplies the keepsake, while a live sit does not', async (t) => {
  const f = setup(t, { data: false, member: true });
  const now = Date.now();
  f.state.sit = f.state.makeSit(10);
  await click(find(f.panel.root, 'open'));
  assert.equal(find(f.panel.root, 'notice').textContent, text('en', 'EMPTY'));

  f.state.sit = {
    ...f.state.makeSit(10),
    startsAtMs: now - 11 * 60000,
    endsAtMs: now - 60000,
    phase: 'finished'
  };
  await click(find(f.panel.root, 'open'));
  assert.ok(find(f.panel.root, 'image'));
  assert.ok(f.env.drawn.includes('2 people sat quietly together'));
  assert.ok(!f.env.drawn.some((line) => /Aki|private confession/.test(line)));
});

test('empty My circle shows a calm message and leaves the entry available', async (t) => {
  const f = setup(t, { data: false });
  await click(find(f.panel.root, 'open'));
  assert.equal(find(f.panel.root, 'notice').textContent, text('en', 'EMPTY'));
  assert.equal(find(f.panel.root, 'image'), null);
  assert.equal(find(f.panel.root, 'download'), null);
  announce(summary());
  await click(find(f.panel.root, 'open'));
  assert.ok(find(f.panel.root, 'image'));
});

test('missing canvas, object URLs and clipboard degrade without throwing', async (t) => {
  const f = setup(t, { canvas: false, objects: false, clipboard: false });
  await click(find(f.panel.root, 'open'));
  assert.equal(find(f.panel.root, 'image'), null);
  assert.match(find(f.panel.root, 'summary').textContent, /3 people sat quietly together/);
  assert.equal(find(f.panel.root, 'status').textContent, text('en', 'IMAGE_UNAVAILABLE'));
  await click(find(f.panel.root, 'copy-summary'));
  assert.equal(find(f.panel.root, 'status').textContent, text('en', 'COPY_FAILED'));
  await click(find(f.panel.root, 'close'));
  assert.equal(find(f.panel.root, 'preview'), null);

  f.opts.canvas = true;
  await click(find(f.panel.root, 'open'));
  assert.match(find(f.panel.root, 'image').src, /^data:image\/png/);
  await click(find(f.panel.root, 'copy-image'));
  assert.equal(find(f.panel.root, 'status').textContent, text('en', 'COPY_FAILED'));
  await click(find(f.panel.root, 'download'));
  assert.match(f.env.downloads[0].href, /^data:image\/png/);
});

test('blocked or malformed summaries and failed bridge calls show calm localized notices', async (t) => {
  const f = setup(t, { data: [summary({ crisis: true })] });
  await click(find(f.panel.root, 'open'));
  assert.equal(find(f.panel.root, 'notice').textContent, text('en', 'UNAVAILABLE'));
  assert.equal(find(f.panel.root, 'image'), null);

  const { mountFocusCircleMemorialShare } = await import('./focusCircleMemorialShareMount.js');
  const mounted = mountFocusCircleMemorialShare(f.panel.overviewMount, {
    readSummaries: () => [summary()],
    bridge: {
      buildQuietCircleMemorialSharePayload() { throw new Error('internal failure /secret/path'); }
    }
  });
  await assert.doesNotReject(() => mounted.open());
  assert.equal(find(mounted.root, 'notice').textContent, text('en', 'UNAVAILABLE'));
  assert.doesNotMatch(allText(mounted.root), /internal failure|secret/);
  mounted.destroy();
});

test('Escape, closing, destroying and language changes clean the preview and release its resources', async (t) => {
  const f = setup(t);
  const { panel } = f;
  const open = async () => {
    await click(find(panel.root, 'open'));
    const preview = find(panel.root, 'preview');
    assert.ok(preview);
    return { preview, entry: find(panel.root, 'open'), nodes: [...preview.descendants()] };
  };
  const assertClean = (old) => {
    assert.ok(old.preview.parentNode === null, 'preview detached');
    assertReleased(f);
    for (const node of old.nodes) {
      for (const listeners of node.listeners.values()) assert.equal(listeners.length, 0);
    }
    assert.ok(!escape.peekOverlayEscapeStackIds().some((id) => id.startsWith('fc-memorial-')));
  };

  let old = await open();
  escape.dispatchOverlayEscape({ key: 'Escape' });
  assertClean(old);
  assert.equal(panel.isOpen(), true);

  old = await open();
  i18n.setLocale('ja', { persist: false });
  assertClean(old);
  assert.equal(find(panel.root, 'open').textContent, text('ja', 'ENTRY'));
  f.env.drawn.length = 0;
  old = await open();
  assert.equal(old.preview.getAttribute('lang'), 'ja');
  assert.equal(find(old.preview, 'download').textContent, text('ja', 'DOWNLOAD'));
  assert.ok(f.env.drawn.includes('3人が一緒に静かに座りました'));

  i18n.setLocale('en', { persist: false });
  assertClean(old);
  assert.equal(find(panel.root, 'open').textContent, text('en', 'ENTRY'));
  old = await open();
  i18n.setLocale('ja', { persist: false });
  assertClean(old);

  old = await open();
  panel.closePanel();
  assertClean(old);
  assert.ok(old.entry.parentNode && old.entry.parentNode.parentNode === null, 'entry unmounted');

  panel.openPanel();
  old = await open();
  f.destroy();
  assertClean(old);
  assert.equal(f.tracked.filter((x) => x.type === 'focus-tiger:quiet-circle-shared-summary').length, 0);
});

test('late previews do not reappear after the panel closes or changes language', async (t) => {
  const f = setup(t, { data: false, member: true });
  let release;
  f.state.holdPeek = new Promise((resolve) => { release = resolve; });
  announce(summary());
  await click(find(f.panel.root, 'open'));
  assert.ok(find(f.panel.root, 'preview'));
  f.panel.closePanel();
  release();
  await tick();
  assert.equal(find(f.panel.root, 'preview'), null);
  assertReleased(f);
});

test('Just look around removes the welcome overlay and opens My circle for the rest of the session', async (t) => {
  const f = setup(t, { data: false });
  const { doc, panel } = f;
  panel.closePanel();
  announce(summary());

  const left = doc.createElement('aside');
  left.id = 'ft-home-v2-left';
  const where = doc.createElement('section');
  where.id = 'ft-home-v2-skeleton-left-where';
  const reflection = doc.createElement('section');
  reflection.id = 'ft-home-v2-left-quiet-reflection';
  left.append(where, reflection);
  doc.body.appendChild(left);
  const overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  doc.body.appendChild(overlay);

  const previousQuery = FakeElement.prototype.querySelectorAll;
  FakeElement.prototype.querySelectorAll = function (sel) {
    const m = /^\[data-(qc|testid)="([^"]+)"\]$/.exec(sel);
    if (m) {
      return [...this.descendants()].filter((n) =>
        n.getAttribute('data-' + m[1]) === m[2] ||
        (m[1] === 'testid' && n.dataset.testid === m[2]));
    }
    if (sel.includes(',')) {
      return [...new Set(sel.split(',').flatMap((part) => this.querySelectorAll(part.trim())))];
    }
    return previousQuery.call(this, sel);
  };
  t.after(() => { FakeElement.prototype.querySelectorAll = previousQuery; });

  let opened = 0;
  rail.syncHomeV2LeftQuietCircle(doc, {
    readMembership: () => null,
    peekCircleSit: async () => ({ ok: false }),
    sendCirclePresenceHeartbeat: async () => ({ ok: false }),
    openCirclePanel: () => { opened += 1; panel.openPanel(); }
  });
  const card = doc.getElementById(rail.HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID);
  const railOpen = card.querySelector('[data-qc="open-circle"]');
  assert.ok(railOpen);
  railOpen.dispatchEvent({ type: 'click', target: railOpen });
  const welcome = overlay.querySelector('[data-testid="quiet-circle-welcome"]');
  assert.ok(welcome);
  assert.equal(panel.isOpen(), false);

  const look = welcome.querySelector('[data-qc="look-around"]');
  assert.equal(look.textContent, 'Just look around');
  const event = { type: 'click', target: look, preventDefault() {}, stopPropagation() {} };
  doc.dispatchEvent(event);
  look.dispatchEvent(event);
  await tick();

  assert.equal(overlay.children.length, 0);
  assert.equal(doc.body.querySelectorAll('.qc-shared-layer').length, 0);
  assert.equal(panel.isOpen(), true);
  assert.equal(panel.root.hidden, false);
  assert.equal(cards(panel).length, 1);
  assert.ok(find(panel.overviewMount, 'open'));
  assert.deepEqual(escape.peekOverlayEscapeStackIds(), ['focus-circle-panel']);
  assert.equal(panel._welcomeDismissal.dismissed, true);
  assert.ok(!f.state.calls.some((c) => c.action === 'sit_start' || c.action === 'sit_join'));

  panel.closePanel();
  railOpen.dispatchEvent({ type: 'click', target: railOpen });
  assert.equal(opened, 1);
  assert.equal(panel.isOpen(), true);
  assert.equal(overlay.children.length, 0);

  panel.closePanel();
  f.destroy();
  // A destroyed panel no longer reacts to a later welcome layer.
  const later = welcomeMod.createQuietCircleWelcomeModal({ container: overlay, document: doc });
  const laterLook = later.element.querySelector('[data-qc="look-around"]');
  const laterEvent = { type: 'click', target: laterLook };
  doc.dispatchEvent(laterEvent);
  laterLook.dispatchEvent(laterEvent);
  await tick();
  assert.equal(panel.isOpen(), false);
  later.destroy();
});

test('keepsake buttons use shared warm styles and multilingual copy without unsafe wrapping', () => {
  const source = readFileSync(new URL('./focusCircleMemorialShareMount.js', import.meta.url), 'utf8');
  assert.match(source, /from '.\/buttonStyles.js'/);
  for (const token of ['PRIMARY_BTN_BG', 'PRIMARY_BTN_BG_HOVER', 'SECONDARY_BTN_BG', 'SECONDARY_BTN_BG_HOVER']) {
    assert.ok(source.includes('background: ' + String.fromCharCode(36) + '{' + token + '}'), token);
  }
  assert.doesNotMatch(source, /overflow-wrap\s*:\s*anywhere|word-break\s*:\s*break-all/);
  assert.doesNotMatch(source, /\.innerHTML|\.outerHTML|insertAdjacentHTML/);
  assert.doesNotMatch(source, /#2c1f14|color\s*:\s*(red|#f00|#ff0000)\b/i);
  for (const match of source.matchAll(/background(?:-color)?\s*:\s*([^;]+);/g)) {
    assert.doesNotMatch(match[1], /#(?:000|000000|2c1f14|3a2f26)\b|\bblack\b|mint/i);
  }
  assert.deepEqual(Object.keys(copy.ja).sort(), Object.keys(copy.en).sort());
  assert.deepEqual(Object.keys(copy.zh).sort(), Object.keys(copy.en).sort());
  assert.doesNotMatch(Object.values(copy.en).join('\n'), /\b(god|prayer|pray|sacred|soul|zen|buddhist|church|badge)\b/i);
  assert.equal(buttons.SECONDARY_BTN_BG, 'rgba(255, 252, 245, 0.78)');
});


function injectedRule(css, selector) {
  const start = css.indexOf(selector + ' {');
  if (start < 0) {
    const whitespace = css.indexOf(selector + ' ');
    assert.fail('missing style rule: ' + selector + ' (' + start + ', ' + whitespace + ')');
  }
  return css.slice(start, css.indexOf('}', start) + 1);
}

test('keepsake preview constrains height, scrolls vertically, and preserves image proportions', (t) => {
  const { doc, panel } = setup(t);
  const panelCss = doc.getElementById('focus-circle-panel-ui-v1').textContent;
  const memorialCss = panel.root.querySelector('.fc-memorial').querySelector('style').textContent;

  const outer = injectedRule(panelCss, '.focus-circle-panel');
  assert.match(outer, /max-height:\s*min\(78vh,\s*calc\(100dvh - 120px\)\)/);
  assert.match(outer, /min-height:\s*0;/);
  assert.match(outer, /overflow-y:\s*auto;/);
  assert.match(outer, /overflow-x:\s*hidden;/);
  assert.match(outer, /scroll-padding-bottom:\s*24px;/);
  assert.match(
    injectedRule(panelCss, '.focus-circle-panel:has(.fc-memorial__preview)'),
    /padding-bottom:\s*24px;/
  );
  assert.match(
    injectedRule(panelCss, '.focus-circle-panel__overview'),
    /max-width:\s*100%;/
  );

  const prefix = '#focus-circle-panel .fc-memorial';
  const preview = injectedRule(memorialCss, prefix + ' .fc-memorial__preview');
  assert.match(preview, /max-height:\s*min\(540px,\s*calc\(100dvh - 200px\)\)/);
  assert.match(preview, /min-height:\s*0;/);
  assert.match(preview, /max-width:\s*100%;/);
  assert.match(preview, /overflow-y:\s*auto;/);
  assert.match(preview, /overflow-x:\s*hidden;/);
  assert.match(preview, /padding:\s*14px 14px 18px;/);
  assert.match(preview, /box-sizing:\s*border-box;/);
  assert.match(
    injectedRule(memorialCss, prefix + ':has(.fc-memorial__preview)'),
    /padding-bottom:\s*16px;/
  );

  const image = injectedRule(memorialCss, prefix + ' .fc-memorial__image');
  assert.match(image, /(?:^|[;{\s])width:\s*auto;/);
  assert.match(image, /(?:^|[;{\s])height:\s*auto;/);
  assert.match(image, /max-width:\s*min\(100%,\s*280px\);/);
  assert.match(image, /max-height:\s*min\(240px,\s*28vh\);/);
  assert.match(image, /object-fit:\s*contain;/);
  assert.match(
    injectedRule(memorialCss, prefix + ' .fc-memorial__actions'),
    /flex-wrap:\s*wrap;/
  );
  assert.doesNotMatch(memorialCss, /position\s*:\s*fixed/);
});

function installKeepsakeGeometry(f) {
  const { doc, panel } = f;
  panel.root.scrollTop = 0;
  panel.root.clientHeight = 700;
  panel.root.clientTop = 1;
  panel.root.getBoundingClientRect = () => ({
    top: 36, bottom: 738, left: 480, right: 960, width: 480, height: 702
  });
  const geometry = { extra: 0 };
  const create = doc.createElement.bind(doc);
  doc.createElement = (tag) => {
    const el = create(tag);
    el.getBoundingClientRect = function () {
      if (this.dataset.testid !== 'focus-circle-memorial-preview') {
        return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
      }
      const height = (find(this, 'image') ? 430 : 157) + geometry.extra;
      const top = 624 - panel.root.scrollTop;
      return { top, bottom: top + height, left: 499, right: 941, width: 442, height };
    };
    return el;
  };
  return geometry;
}

for (const locale of ['en', 'ja']) {
  for (const empty of [false, true]) {
    test(locale + ' keepsake ' + (empty ? 'empty preview' : 'image preview') +
      ' scrolls into My circle and all actions remain usable', async (t) => {
      const f = setup(t, { data: empty ? [] : [summary()] });
      const { panel, env } = f;
      i18n.setLocale(locale, { persist: false });
      panel._refreshTexts();
      const geometry = installKeepsakeGeometry(f);

      await click(find(panel.root, 'open'));
      const preview = find(panel.root, 'preview');
      assert.ok(preview);
      assert.equal(preview.getAttribute('lang'), locale);

      const assertInside = () => {
        const rect = preview.getBoundingClientRect();
        const outer = panel.root.getBoundingClientRect();
        assert.ok(rect.top >= outer.top, 'preview top is inside panel');
        assert.ok(rect.bottom <= outer.bottom - 16, 'preview bottom leaves space above panel edge');
      };
      assertInside();
      assert.ok(panel.root.scrollTop > 0);

      const actions = empty
        ? [['close', 'CLOSE']]
        : [
            ['download', 'DOWNLOAD'],
            ['copy-image', 'COPY_IMAGE'],
            ['copy-summary', 'COPY_SUMMARY'],
            ['close', 'CLOSE']
          ];
      for (const [name, key] of actions) {
        const control = find(preview, name);
        assert.ok(control, name);
        assert.equal(control.textContent, text(locale, key));
        assert.equal(control.hidden, false);
        assert.ok(!control.disabled);
        assert.equal(control.parentNode, preview.querySelector('.fc-memorial__actions'));
      }

      if (!empty) {
        geometry.extra = 70;
        find(preview, 'image').dispatchEvent({ type: 'load' });
        assertInside();

        await click(find(preview, 'download'));
        assert.equal(env.downloads.length, 1);
        await click(find(preview, 'copy-image'));
        assert.equal(env.images.length, 1);
        geometry.extra = 100;
        await click(find(preview, 'copy-summary'));
        assert.equal(env.texts.length, 1);
        assert.equal(find(preview, 'status').textContent, text(locale, 'SUMMARY_COPIED'));
        assertInside();
      } else {
        assert.equal(find(preview, 'notice').textContent, text(locale, 'EMPTY'));
      }

      const staleLoad = find(preview, 'image')?.listeners.get('load') || [];
      await click(find(preview, 'close'));
      assert.equal(find(panel.root, 'preview'), null);
      assert.equal(find(panel.root, 'open').getAttribute('aria-expanded'), 'false');
      assert.equal(panel.isOpen(), true);
      assertReleased(f);

      panel.root.scrollTop = 0;
      for (const listener of staleLoad) listener({ type: 'load' });
      assert.equal(panel.root.scrollTop, 0, 'closed preview does not move the panel');
    });
  }
}

for (const path of ['left rail', 'left rail without overlay', 'standalone enter', 'standalone join', 'custom callback', 'already open']) {
  test('Just look around shows My circle without a sitting: ' + path, async (t) => {
    const f = setup(t, { data: false, member: path === 'standalone join' });
    const { doc, panel } = f;
    panel.closePanel();

    const previousQuery = FakeElement.prototype.querySelectorAll;
    FakeElement.prototype.querySelectorAll = function (sel) {
      const m = /^\[data-(qc|testid)="([^"]+)"\]$/.exec(sel);
      if (m) {
        return [...this.descendants()].filter((n) =>
          n.getAttribute('data-' + m[1]) === m[2] ||
          (m[1] === 'testid' && n.dataset.testid === m[2]));
      }
      if (sel.includes(',')) {
        return [...new Set(sel.split(',').flatMap((part) => this.querySelectorAll(part.trim())))];
      }
      return previousQuery.call(this, sel);
    };
    const previousCanonical = globalThis.window?.__focusCirclePanel;
    t.after(() => {
      FakeElement.prototype.querySelectorAll = previousQuery;
      if (globalThis.window) {
        if (previousCanonical === undefined) delete globalThis.window.__focusCirclePanel;
        else globalThis.window.__focusCirclePanel = previousCanonical;
      }
    });
    if (globalThis.window) globalThis.window.__focusCirclePanel = panel;

    let overlay = doc.body;
    if (path !== 'left rail without overlay') {
      overlay = doc.createElement('div');
      overlay.id = 'ui-overlay';
      doc.body.appendChild(overlay);
    }

    let sits = 0;
    let customCalls = 0;
    let railOpen = null;
    let welcomeLayer = null;
    if (path.startsWith('left rail')) {
      const left = doc.createElement('aside');
      left.id = 'ft-home-v2-left';
      const reflection = doc.createElement('section');
      reflection.id = 'ft-home-v2-left-quiet-reflection';
      left.appendChild(reflection);
      doc.body.appendChild(left);
      rail.syncHomeV2LeftQuietCircle(doc, {
        readMembership: () => null,
        peekCircleSit: async () => ({ ok: false }),
        sendCirclePresenceHeartbeat: async () => ({ ok: false }),
        startCircleSit: async () => { sits += 1; return { ok: false }; },
        joinCircleSit: async () => { sits += 1; return { ok: false }; }
      });
      railOpen = doc.getElementById(rail.HOME_V2_LEFT_QUIET_CIRCLE_HOST_ID)
        .querySelector('[data-qc="open-circle"]');
      railOpen.dispatchEvent({ type: 'click', target: railOpen });
      welcomeLayer = doc.body.querySelector('[data-testid="quiet-circle-welcome"]');
    } else {
      if (path === 'already open') panel.openPanel();
      const welcome = welcomeMod.createQuietCircleWelcomeModal({
        container: overlay,
        document: doc,
        mode: path === 'standalone join' ? 'join' : 'enter',
        locale: path === 'standalone join' ? 'ja' : 'en',
        onEnterQuietly: () => { sits += 1; },
        onJoinQuietly: () => { sits += 1; },
        ...(path === 'custom callback' ? { onLookAround: () => { customCalls += 1; } } : {})
      });
      welcomeLayer = welcome.element;
    }
    assert.ok(welcomeLayer);
    panel.root.inert = true;
    panel.root.setAttribute('inert', '');
    panel.root.setAttribute('aria-hidden', 'true');

    let opens = 0;
    const originalOpen = panel.openPanel.bind(panel);
    panel.openPanel = () => { opens += 1; originalOpen(); };

    const look = welcomeLayer.querySelector('[data-qc="look-around"]');
    const event = { type: 'click', target: look, preventDefault() {}, stopPropagation() {} };
    if (path === 'custom callback') doc.dispatchEvent(event);
    look.dispatchEvent(event);
    await tick();

    assert.equal(doc.body.querySelectorAll('[data-testid="quiet-circle-welcome"]').length, 0);
    assert.equal(welcomeLayer.parentNode, null);
    assert.equal(panel.isOpen(), true);
    assert.equal(panel.root.hidden, false);
    assert.equal(panel.root.inert, false);
    assert.equal(panel.root.hasAttribute('inert'), false);
    assert.equal(panel.root.hasAttribute('aria-hidden'), false);
    assert.equal(opens, path === 'already open' ? 0 : 1);
    assert.equal(cards(panel).length, 1);
    assert.equal(customCalls, path === 'custom callback' ? 1 : 0);
    assert.equal(sits, 0);
    assert.ok(!f.state.calls.some((c) => c.action === 'sit_start' || c.action === 'sit_join'));
    assert.deepEqual(escape.peekOverlayEscapeStackIds(), ['focus-circle-panel']);
    assert.equal(panel._welcomeDismissal.dismissed, true);

    if (railOpen) {
      panel.closePanel();
      railOpen.dispatchEvent({ type: 'click', target: railOpen });
      assert.equal(panel.isOpen(), true);
      assert.equal(doc.body.querySelectorAll('[data-testid="quiet-circle-welcome"]').length, 0);
    }
  });
}

test('Escape, backdrop and destruction of the welcome layer do not open My circle', async (t) => {
  const f = setup(t, { data: false });
  const { doc, panel } = f;
  panel.closePanel();
  for (const reason of ['escape', 'backdrop', 'destroy']) {
    const welcome = welcomeMod.createQuietCircleWelcomeModal({ container: doc.body, document: doc });
    if (reason === 'destroy') welcome.destroy();
    else welcome.close(reason);
    assert.equal(panel.isOpen(), false);
    assert.equal(doc.body.querySelectorAll('.qc-shared-layer').length, 0);
    assert.deepEqual(escape.peekOverlayEscapeStackIds(), []);
  }
});
