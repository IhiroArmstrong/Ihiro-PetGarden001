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
  attachYinZenRoomLighting,
  roomLightPresets,
  circadianTonePresets,
  normalizeYinZenRoom,
  normalizeYinZenPeriod,
  normalizeFrameSrc,
  cssMaskUrl,
  computeCastShadow,
  resolveCircadianTone,
  YIN_ZEN_LIGHTING_STYLE_ID
} from './yinZenRoomLighting.js';
import { SpriteSequencePlayer, resolveCapCutCrossFadeGate } from './SpriteSequencePlayer.js';

const here = dirname(fileURLToPath(import.meta.url));
const moduleSrc = readFileSync(join(here, 'yinZenRoomLighting.js'), 'utf8');
const cssSrc = readFileSync(join(here, '../styles/yin-zen-room-lighting.css'), 'utf8');
const playerSrc = readFileSync(join(here, 'SpriteSequencePlayer.js'), 'utf8');

// ---------------------------------------------------------------- fake DOM

class FakeClassList {
  constructor() { this.set = new Set(); }
  add(...c) { c.forEach((x) => this.set.add(x)); }
  remove(...c) { c.forEach((x) => this.set.delete(x)); }
  contains(c) { return this.set.has(c); }
  toggle(c, on) { if (on) this.set.add(c); else this.set.delete(c); }
}

class FakeStyle {
  constructor(el) { this._el = el; this._props = {}; }
  setProperty(k, v) { this._props[k] = String(v); this._el?._notify('style'); }
  removeProperty(k) { delete this._props[k]; this._el?._notify('style'); }
  getPropertyValue(k) { return this._props[k] ?? ''; }
}

for (const p of ['opacity', 'transform', 'transformOrigin', 'objectFit', 'transition', 'cssText', 'pointerEvents', 'display']) {
  Object.defineProperty(FakeStyle.prototype, p, {
    get() { return this._props[p] ?? ''; },
    set(v) { this._props[p] = String(v); this._el?._notify('style'); }
  });
}

class FakeEl {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.className = '';
    this.id = '';
    this.classList = new FakeClassList();
    this.style = new FakeStyle(this);
    this.clientWidth = 400;
    this.clientHeight = 400;
    this.offsetWidth = 400;
    this.textContent = '';
    this.decoding = '';
    this._src = undefined;
  }
  get childNodes() { return this.children; }
  get lastChild() { return this.children[this.children.length - 1] ?? null; }
  get lastElementChild() { return this.lastChild; }
  get firstChild() { return this.children[0] ?? null; }
  set src(v) { this._src = String(v); this.attrs.src = String(v); this._notify('src'); }
  get src() { return this._src ?? ''; }
  _notify(name) { this.ownerDocument?._record?.(this, name); }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') this.id = String(v);
    this._notify(k);
  }
  getAttribute(k) {
    if (k === 'src' && this._src === undefined) return null;
    return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
  }
  hasAttribute(k) { return this.getAttribute(k) !== null; }
  removeAttribute(k) {
    delete this.attrs[k];
    if (k === 'src') this._src = undefined;
    this._notify(k);
  }
  _detach(child) {
    if (child.parentNode) {
      const i = child.parentNode.children.indexOf(child);
      if (i >= 0) child.parentNode.children.splice(i, 1);
    }
  }
  appendChild(child) {
    this._detach(child);
    child.parentNode = this;
    this.children.push(child);
    this.ownerDocument?._record?.(this, 'childList');
    return child;
  }
  append(...nodes) { nodes.forEach((n) => this.appendChild(n)); }
  insertBefore(child, ref) {
    this._detach(child);
    child.parentNode = this;
    const i = ref ? this.children.indexOf(ref) : -1;
    if (i >= 0) this.children.splice(i, 0, child);
    else this.children.push(child);
    this.ownerDocument?._record?.(this, 'childList');
    return child;
  }
  remove() {
    if (this.parentNode) this._detach(this);
    this.parentNode = null;
    if (this.id && this.ownerDocument?._byId?.get(this.id) === this) this.ownerDocument._byId.delete(this.id);
  }
  removeChild(child) { child.remove(); return child; }
  contains(node) {
    if (node === this) return true;
    return this.children.some((c) => c.contains(node));
  }
  querySelector(sel) {
    const cls = sel.startsWith('.') ? sel.slice(1) : null;
    for (const c of this.children) {
      if (cls && String(c.className).split(/\s+/).includes(cls)) return c;
      if (!cls && c.tagName === sel.toUpperCase()) return c;
      const deep = c.querySelector(sel);
      if (deep) return deep;
    }
    return null;
  }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 400 }; }
  addEventListener() {}
  removeEventListener() {}
  decode() { return Promise.resolve(); }
}

class FakeMO {
  constructor(cb) { this.cb = cb; this.targets = []; this.disconnected = false; FakeMO.instances.push(this); }
  observe(target, opts) { this.targets.push({ target, opts }); }
  disconnect() { this.disconnected = true; this.targets = []; }
  takeRecords() { return []; }
}
FakeMO.instances = [];

function makeDoc() {
  const observers = [];
  const doc = {
    _byId: new Map(),
    readyState: 'complete',
    createElement(tag) {
      const el = new FakeEl(doc, tag);
      const origSet = el.setAttribute.bind(el);
      el.setAttribute = (k, v) => {
        origSet(k, v);
        if (k === 'id') doc._byId.set(String(v), el);
      };
      return el;
    },
    getElementById(id) {
      const direct = doc._byId.get(id);
      if (direct) return direct;
      const walk = (n) => {
        for (const c of n.children) {
          if (c.id === id || c.attrs.id === id) return c;
          const d = walk(c);
          if (d) return d;
        }
        return null;
      };
      return walk(doc.documentElement);
    },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    _record(el, name) {
      for (const mo of FakeMO.instances) {
        if (mo.disconnected) continue;
        for (const { target, opts } of mo.targets) {
          const inScope = target === el || (opts?.subtree && target.contains?.(el));
          if (!inScope) continue;
          if (name === 'childList') {
            if (opts?.childList) mo.cb([], mo);
          } else if (opts?.attributes !== false && (!opts?.attributeFilter || opts.attributeFilter.includes(name))) {
            mo.cb([], mo);
          }
        }
      }
      void observers;
    }
  };
  doc.documentElement = new FakeEl(doc, 'html');
  doc.body = new FakeEl(doc, 'body');
  doc.head = new FakeEl(doc, 'head');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  const app = doc.createElement('div');
  app.id = 'app';
  doc._byId.set('app', app);
  doc.body.appendChild(app);
  return doc;
}

function addBackdrop(doc, { mode = 'preset-1', period = 'midday', src } = {}) {
  const root = doc.createElement('div');
  root.setAttribute('id', 'ft-zen-space-backdrop');
  doc._byId.set('ft-zen-space-backdrop', root);
  root.setAttribute('data-mode', mode);
  root.setAttribute('data-circadian-period', period);
  const img = doc.createElement('img');
  img.className = 'ft-zen-space-backdrop__image';
  if (src) img.src = src;
  root.appendChild(img);
  doc.getElementById('app').insertBefore(root, doc.getElementById('app').firstChild);
  return root;
}

function withDom(fn) {
  const saved = {
    document: globalThis.document,
    MO: globalThis.MutationObserver,
    RO: globalThis.ResizeObserver,
    raf: globalThis.requestAnimationFrame,
    caf: globalThis.cancelAnimationFrame
  };
  const doc = makeDoc();
  FakeMO.instances = [];
  globalThis.document = doc;
  globalThis.MutationObserver = FakeMO;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  const restore = () => {
    globalThis.document = saved.document;
    globalThis.MutationObserver = saved.MO;
    globalThis.ResizeObserver = saved.RO;
    globalThis.requestAnimationFrame = saved.raf;
    globalThis.cancelAnimationFrame = saved.caf;
  };
  try {
    const out = fn(doc);
    if (out && typeof out.then === 'function') return out.finally(restore);
    restore();
    return out;
  } catch (e) {
    restore();
    throw e;
  }
}

const manifest = {
  idle: { animation: 'idle-breathing', frameCount: 3, fps: 10, loop: true },
  nod: {
    animation: 'nod',
    frameCount: 2,
    fps: 10,
    loop: false,
    displayFit: { width: 512, height: 512, content: { x: 100, y: 40, width: 300, height: 440 }, scaleMul: 1 }
  }
};

function makePlayer(doc) {
  return new SpriteSequencePlayer({ container: doc.getElementById('app'), manifest });
}

const stageKids = (player) => player.stageEl.children;

// ---------------------------------------------------------------- pure tables

test('roomLightPresets covers zen-room-1/2/3 plus a safe default and maps backdrop data-mode', () => {
  for (const id of ['zen-room-1', 'zen-room-2', 'zen-room-3', 'default']) {
    assert.ok(roomLightPresets[id], id);
    assert.equal(roomLightPresets[id].id, id);
  }
  assert.ok(roomLightPresets['zen-room-1'].lightX < 0, 'room 1 light from the left');
  assert.ok(roomLightPresets['zen-room-2'].lightX > 0, 'room 2 light from the right');
  assert.ok(roomLightPresets['zen-room-3'].lightX > 0, 'room 3 light from rear-right');
  assert.equal(normalizeYinZenRoom('preset-1'), 'zen-room-1');
  assert.equal(normalizeYinZenRoom('preset-2'), 'zen-room-2');
  assert.equal(normalizeYinZenRoom('preset-3'), 'zen-room-3');
  assert.equal(normalizeYinZenRoom('/images/zen-backdrops/zen-room-2.webp'), 'zen-room-2');
  for (const bad of ['custom', '', null, undefined, 42, 'preset-9', 'zen-room-x']) {
    assert.equal(normalizeYinZenRoom(bad), 'default', String(bad));
  }
});

test('circadian tone maps morning/midday/evening/night and falls back to midday', () => {
  for (const p of ['morning', 'midday', 'evening', 'night']) {
    assert.equal(normalizeYinZenPeriod(p), p);
    assert.equal(resolveCircadianTone(p).id, p);
  }
  for (const bad of ['day', '', null, undefined, 'NIGHTS']) {
    assert.equal(normalizeYinZenPeriod(bad), 'midday', String(bad));
  }
  assert.equal(normalizeYinZenPeriod(' Night '), 'night');
  assert.equal(circadianTonePresets.midday.filter, 'none');
  assert.match(circadianTonePresets.night.filter, /brightness\(0\.8\d\)/, 'night lowers brightness');
  assert.match(circadianTonePresets.evening.filter, /sepia/, 'evening adds amber warmth');
  assert.ok(circadianTonePresets.night.contactAlpha >= circadianTonePresets.midday.contactAlpha);
});

test('cast shadow is pushed opposite the room light and responds to the period', () => {
  const r1 = computeCastShadow('zen-room-1', 'midday');
  const r2 = computeCastShadow('zen-room-2', 'midday');
  const r3 = computeCastShadow('zen-room-3', 'midday');
  const rd = computeCastShadow('custom', 'midday');
  assert.ok(r1.shiftX > 0, 'left light → shadow to the right');
  assert.ok(r2.shiftX < 0, 'right light → shadow to the left');
  assert.ok(r3.shiftX < 0, 'rear-right light → shadow to the left');
  assert.equal(rd.shiftX, 0);
  assert.equal(r1.room, 'zen-room-1');
  const evening = computeCastShadow('zen-room-1', 'evening');
  const night = computeCastShadow('zen-room-1', 'night');
  assert.ok(evening.shiftX > r1.shiftX, 'evening stretches the cast');
  assert.ok(night.scaleX < r1.scaleX, 'night gathers the cast');
  assert.equal(computeCastShadow('zen-room-2', 'bogus').period, 'midday');
});

test('frame src normalization and mask url quoting', () => {
  assert.equal(normalizeFrameSrc('/sprites/a/frame_001.png'), '/sprites/a/frame_001.png');
  for (const bad of ['', '   ', null, undefined, 7, 'undefined', 'null', 'a\nb']) {
    assert.equal(normalizeFrameSrc(bad), '', JSON.stringify(bad));
  }
  assert.equal(cssMaskUrl(''), 'none');
  assert.equal(cssMaskUrl('/a b.png'), 'url("/a b.png")');
  assert.equal(cssMaskUrl('/q"uote.png'), 'url("/q\\"uote.png")');
});

// ---------------------------------------------------------------- DOM layers

test('attach builds ground shadow below frames and silhouette lights above them', () => {
  withDom((doc) => {
    addBackdrop(doc, { mode: 'preset-1', period: 'morning' });
    const player = makePlayer(doc);
    const lighting = player._yinZenRoomLighting;
    assert.ok(lighting, 'lighting attached in real-DOM-like environment');
    const kids = stageKids(player);
    assert.equal(kids[0], lighting.ground, 'ground is first (below frames)');
    assert.ok(kids.indexOf(player.outgoingImgEl) < kids.indexOf(player.imgEl));
    assert.ok(kids.indexOf(player.imgEl) < kids.indexOf(lighting.outgoingLight));
    assert.ok(kids.indexOf(lighting.outgoingLight) < kids.indexOf(lighting.light));
    assert.equal(lighting.ground.children.length, 2, 'contact + cast');
    assert.equal(player.stageEl.getAttribute('data-yin-zen-room'), 'zen-room-1');
    assert.equal(player.stageEl.getAttribute('data-yin-zen-period'), 'morning');
    assert.equal(player.stageEl.tagName, 'DIV');
    assert.equal(stageKids(player).filter((c) => c.tagName === 'CANVAS').length, 0);
    player.dispose();
  });
});

test('mask-image / -webkit-mask-image follow src and displayFit transform stays in sync', () => {
  withDom((doc) => {
    addBackdrop(doc);
    const player = makePlayer(doc);
    const lighting = player._yinZenRoomLighting;
    player.play('nod');
    const src = player.imgEl.getAttribute('src');
    assert.ok(src, 'frame src set');
    const ls = lighting.light.style;
    assert.equal(ls.maskImage, cssMaskUrl(src));
    assert.equal(ls.webkitMaskImage, cssMaskUrl(src));
    assert.equal(ls.maskSize, 'contain');
    assert.equal(ls.webkitMaskSize, 'contain');
    assert.equal(ls.maskPosition, 'center');
    assert.equal(ls.webkitMaskPosition, 'center');
    assert.equal(ls.maskRepeat, 'no-repeat');
    assert.equal(ls.objectFit, 'contain');
    assert.equal(ls.transform, player.imgEl.style.transform, 'displayFit transform mirrored');
    assert.equal(ls.transformOrigin, player.imgEl.style.transformOrigin);

    // src switch → mask follows
    player.imgEl.src = '/sprites/x/frame_009.png';
    assert.equal(lighting.light.style.maskImage, 'url("/sprites/x/frame_009.png")');

    // displayFit change via transform → mirrored
    player.imgEl.style.transform = 'translate(12px, 4px) scale(1.2)';
    player.imgEl.style.transformOrigin = '0 0';
    assert.equal(lighting.light.style.transform, 'translate(12px, 4px) scale(1.2)');
    assert.equal(lighting.light.style.transformOrigin, '0 0');
    player.dispose();
  });
});

test('empty or invalid src hides the light layer instead of painting a rectangle', () => {
  withDom((doc) => {
    const player = makePlayer(doc);
    const lighting = player._yinZenRoomLighting;
    assert.equal(lighting.light.style.opacity, '0', 'no frame yet');
    player.imgEl.src = '/sprites/x/frame_001.png';
    assert.equal(lighting.light.style.opacity, '1');
    for (const bad of ['', 'undefined']) {
      player.imgEl.src = bad;
      assert.equal(lighting.light.style.maskImage, 'none', JSON.stringify(bad));
      assert.equal(lighting.light.style.opacity, '0', JSON.stringify(bad));
    }
    player.imgEl.removeAttribute('src');
    assert.equal(lighting.light.style.opacity, '0');
    player.dispose();
  });
});

test('cross-fade outgoing frame keeps its own silhouette light and opacity; gate untouched', () => {
  withDom((doc) => {
    const player = makePlayer(doc);
    const lighting = player._yinZenRoomLighting;
    player.play('idle');
    const firstSrc = player.imgEl.getAttribute('src');
    player.play('nod', { crossFadeMs: 300 });
    const outSrc = player.outgoingImgEl.getAttribute('src');
    assert.equal(outSrc, firstSrc, 'outgoing holds previous frame');
    assert.equal(lighting.outgoingLight.style.maskImage, cssMaskUrl(firstSrc));
    assert.equal(lighting.outgoingLight.style.opacity, String(Number(player.outgoingImgEl.style.opacity || '1')));
    assert.equal(lighting.light.style.opacity, String(Number(player.imgEl.style.opacity || '0')));
    player.outgoingImgEl.style.opacity = '0.4';
    assert.equal(lighting.outgoingLight.style.opacity, '0.4');
    player.imgEl.style.opacity = '0.6';
    assert.equal(lighting.light.style.opacity, '0.6');
    // outgoing cleared at the end of the dissolve → its light hides
    player.outgoingImgEl.removeAttribute('src');
    assert.equal(lighting.outgoingLight.style.opacity, '0');
    assert.deepEqual(
      resolveCapCutCrossFadeGate({ crossFadeMs: 300, hasPreviousSrc: true, overlayHidden: true }),
      { shouldRevealOverlay: true, shouldCrossFade: true }
    );
    player.dispose();
  });
});

test('MutationObserver follows #ft-zen-space-backdrop room and circadian changes', () => {
  withDom((doc) => {
    const backdrop = addBackdrop(doc, { mode: 'preset-2', period: 'evening' });
    const player = makePlayer(doc);
    const stage = player.stageEl;
    assert.equal(stage.getAttribute('data-yin-zen-room'), 'zen-room-2');
    assert.equal(stage.getAttribute('data-yin-zen-period'), 'evening');
    assert.ok(parseFloat(stage.style.getPropertyValue('--yin-zen-cast-x')) < 0);

    backdrop.setAttribute('data-mode', 'preset-1');
    assert.equal(stage.getAttribute('data-yin-zen-room'), 'zen-room-1');
    assert.ok(parseFloat(stage.style.getPropertyValue('--yin-zen-cast-x')) > 0);

    backdrop.setAttribute('data-mode', 'preset-3');
    assert.equal(stage.getAttribute('data-yin-zen-room'), 'zen-room-3');

    backdrop.setAttribute('data-mode', 'custom');
    assert.equal(stage.getAttribute('data-yin-zen-room'), 'default');

    for (const p of ['morning', 'midday', 'night', 'evening']) {
      backdrop.setAttribute('data-circadian-period', p);
      assert.equal(stage.getAttribute('data-yin-zen-period'), p);
    }
    backdrop.setAttribute('data-circadian-period', 'weird');
    assert.equal(stage.getAttribute('data-yin-zen-period'), 'midday');
    player.dispose();
  });
});

test('backdrop mounted after the player is picked up; missing backdrop uses defaults', () => {
  withDom((doc) => {
    const player = makePlayer(doc);
    assert.equal(player.stageEl.getAttribute('data-yin-zen-room'), 'default');
    assert.equal(player.stageEl.getAttribute('data-yin-zen-period'), 'midday');
    addBackdrop(doc, { mode: 'preset-3', period: 'night' });
    player._yinZenRoomLighting.syncEnvironment();
    assert.equal(player.stageEl.getAttribute('data-yin-zen-room'), 'zen-room-3');
    assert.equal(player.stageEl.getAttribute('data-yin-zen-period'), 'night');
    player.dispose();
  });
});

test('programmatic update() overrides and can return to backdrop tracking', () => {
  withDom((doc) => {
    addBackdrop(doc, { mode: 'preset-1', period: 'morning' });
    const lighting = makePlayer(doc)._yinZenRoomLighting;
    const state = lighting.update({ roomId: 'zen-room-2', period: 'night' });
    assert.equal(state.room, 'zen-room-2');
    assert.equal(state.period, 'night');
    assert.ok(state.shadow.shiftX < 0);
    lighting.syncEnvironment();
    assert.equal(lighting.getState().room, 'zen-room-2', 'override sticks across sync');
    const back = lighting.update({ room: null, period: null });
    assert.equal(back.room, 'zen-room-1');
    assert.equal(back.period, 'morning');
    lighting.destroy();
  });
});

test('late stage siblings (lip-sync overlay) stay below the light layers', () => {
  withDom((doc) => {
    const player = makePlayer(doc);
    const lighting = player._yinZenRoomLighting;
    const lip = doc.createElement('img');
    lip.setAttribute('data-yin-lip-sync', 'true');
    player.stageEl.appendChild(lip);
    const kids = stageKids(player);
    assert.equal(kids[kids.length - 1], lighting.light);
    assert.equal(kids[kids.length - 2], lighting.outgoingLight);
    player.dispose();
  });
});

test('destroy() disconnects observers, removes layers and clears stage state', () => {
  withDom((doc) => {
    addBackdrop(doc, { mode: 'preset-2', period: 'night' });
    const player = makePlayer(doc);
    const lighting = player._yinZenRoomLighting;
    const mine = FakeMO.instances.filter((m) => !m.disconnected);
    assert.ok(mine.length >= 2);
    lighting.destroy();
    lighting.destroy();
    for (const m of mine) assert.equal(m.disconnected, true);
    const kids = stageKids(player);
    assert.ok(!kids.includes(lighting.ground ?? null));
    assert.equal(kids.filter((c) => String(c.className).startsWith('ft-yin-zen')).length, 0);
    assert.equal(player.stageEl.getAttribute('data-yin-zen-room'), null);
    assert.equal(player.stageEl.getAttribute('data-yin-zen-period'), null);
    assert.equal(player.stageEl.getAttribute('data-yin-zen-lit'), null);
    assert.equal(doc.getElementById(YIN_ZEN_LIGHTING_STYLE_ID), null);
    // later mutations are ignored
    player.imgEl.src = '/sprites/x/frame_002.png';
    lighting.syncEnvironment();
    assert.equal(lighting.getState().destroyed, true);
  });
});

test('player.dispose() also tears the lighting down', () => {
  withDom((doc) => {
    const player = makePlayer(doc);
    const lighting = player._yinZenRoomLighting;
    player.dispose();
    assert.equal(lighting.getState().destroyed, true);
    assert.equal(player._yinZenRoomLighting, null);
  });
});

test('attach is a silent no-op without MutationObserver / backdrop, and on mock DOM', () => {
  withDom((doc) => {
    globalThis.MutationObserver = undefined;
    const player = makePlayer(doc);
    assert.ok(player._yinZenRoomLighting, 'still attaches without MutationObserver');
    player.play('idle');
    player._yinZenRoomLighting.syncFrames();
    assert.equal(player._yinZenRoomLighting.light.style.maskImage, cssMaskUrl(player.imgEl.getAttribute('src')));
    player.dispose();
  });
  // Existing SpriteSequencePlayer mocks: elements without setAttribute / insertBefore.
  const prevDocument = globalThis.document;
  const makeEl = () => ({
    id: '', className: '', style: {}, clientWidth: 400, clientHeight: 400, offsetWidth: 400, _attrs: {},
    set src(v) { this._attrs.src = v; },
    get src() { return this._attrs.src || ''; },
    getAttribute(k) { return this._attrs[k] ?? null; },
    removeAttribute(k) { delete this._attrs[k]; },
    appendChild() {},
    remove() {}
  });
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCaf = globalThis.cancelAnimationFrame;
  globalThis.document = { createElement: () => makeEl() };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  try {
    const player = new SpriteSequencePlayer({ container: makeEl(), manifest });
    assert.equal(player._yinZenRoomLighting, null);
    assert.equal(player.play('idle'), true);
    player.dispose();
    assert.equal(attachYinZenRoomLighting(null), null);
    assert.equal(attachYinZenRoomLighting({}), null);
  } finally {
    globalThis.document = prevDocument;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCaf;
  }
  const prev2 = globalThis.document;
  globalThis.document = undefined;
  try {
    assert.equal(attachYinZenRoomLighting({ stageEl: {}, imgEl: {} }), null);
  } finally {
    globalThis.document = prev2;
  }
});

// ---------------------------------------------------------------- CSS + hygiene

test('CSS: room light directions, circadian filters, reduced motion and focusing convergence', () => {
  for (const id of ['zen-room-1', 'zen-room-2', 'zen-room-3']) {
    assert.ok(cssSrc.includes(`[data-yin-zen-room='${id}']`), id);
  }
  for (const p of ['morning', 'midday', 'evening', 'night']) {
    assert.ok(cssSrc.includes(`[data-yin-zen-period='${p}'] > img`), p);
  }
  assert.match(cssSrc, /mask-image|mask-size:\s*contain/);
  assert.match(cssSrc, /-webkit-mask-size:\s*contain/);
  assert.match(cssSrc, /mix-blend-mode:\s*soft-light/);
  assert.match(cssSrc, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation:\s*none/);
  assert.match(cssSrc, /body\.focusing \.ft-yin-zen-light__glow/);
  assert.doesNotMatch(cssSrc, /position:\s*fixed/);
  assert.doesNotMatch(cssSrc, /z-index\s*:/);
});

test('hygiene: no innerHTML, no storage writes, no canvas access, lazy CSS only', () => {
  for (const src of [moduleSrc, cssSrc]) {
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML/);
    assert.doesNotMatch(src, /localStorage|sessionStorage|focus-tiger\.[a-z0-9.-]+\.v1/);
  }
  assert.doesNotMatch(moduleSrc, /canvas/i);
  assert.doesNotMatch(moduleSrc, /^import .*\.css/m, 'no static CSS import (node --test)');
  assert.match(moduleSrc, /yin-zen-room-lighting\.css\?inline/);
  // Player integration is observe-only: decode / cross-fade code unchanged.
  assert.match(playerSrc, /attachYinZenRoomLighting\(this\)/);
  assert.match(playerSrc, /this\.imgEl\s*\.decode\(\)/);
  assert.match(playerSrc, /resolveCapCutCrossFadeGate\(/);
});

// ---------------------------------------------------------------- SC-01 flicker guard

test('SC-01: /public/sprites/ frame sources are normalized to the served /sprites/ root', () => {
  assert.equal(
    normalizeFrameSrc('/public/sprites/tiger-cub/monk-robe-default/idle-breathing/frame_001.png'),
    '/sprites/tiger-cub/monk-robe-default/idle-breathing/frame_001.png'
  );
  assert.equal(
    normalizeFrameSrc('http://127.0.0.1:5173/public/sprites/a/frame_002.png'),
    'http://127.0.0.1:5173/sprites/a/frame_002.png'
  );
  assert.equal(normalizeFrameSrc('public/sprites/a/frame_003.png'), 'sprites/a/frame_003.png');
  assert.equal(cssMaskUrl('/public/sprites/a/frame_001.png'), 'url("/sprites/a/frame_001.png")');
});

test('SC-01: runtime sources never point sprite frames at /public/sprites/', () => {
  const root = join(here, '../..');
  const files = [
    'index.html',
    'src/main.js',
    'src/character/SpriteSequencePlayer.js',
    'src/character/CharacterConfig.js',
    'src/character/spriteManifest.js',
    'src/character/yinLipSyncController.js',
    'src/character/yinZenRoomLighting.js',
    'ui-kit/demo.html'
  ];
  for (const rel of files) {
    const text = readFileSync(join(root, rel), 'utf8');
    const hits = text
      .split('\n')
      .map((line, i) => [i + 1, line])
      .filter(([, line]) => /['"`(]\/?public\/sprites\//.test(line) || /src=["'][^"']*public\/sprites\//.test(line))
      .filter(([, line]) => !/^\s*(\/\/|\*|#|<!--)/.test(line));
    assert.deepEqual(hits, [], rel + ' references /public/sprites/');
  }
});

test('SC-01: silhouette light keeps the previous decoded mask until the next frame decodes', async () => {
  const pending = [];
  class FakeImage {
    constructor() {
      this.decoding = 'async';
      this.complete = false;
      this.naturalWidth = 0;
    }
    set src(v) {
      this._src = v;
    }
    get src() {
      return this._src;
    }
    decode() {
      return new Promise((resolve) => pending.push(resolve));
    }
  }
  const savedImage = globalThis.Image;
  globalThis.Image = FakeImage;
  try {
    await withDom(async (doc) => {
      addBackdrop(doc);
      const player = makePlayer(doc);
      const lighting = player._yinZenRoomLighting;
      const visibleMask = () => {
        const layers = [lighting.light, lighting.lightBack].filter(Boolean);
        const visible = layers.find((l) => Number(l.style.opacity) > 0.5);
        return visible ? visible.style.maskImage : null;
      };

      player.imgEl.src = '/sprites/x/frame_001.png';
      assert.equal(visibleMask(), 'url("/sprites/x/frame_001.png")', 'first paint lands immediately');
      assert.ok(lighting.lightBack, 'decode buffer created when Image exists');

      player.imgEl.src = '/sprites/x/frame_002.png';
      assert.equal(visibleMask(), 'url("/sprites/x/frame_001.png")', 'previous mask stays while frame_002 decodes');
      assert.equal(pending.length, 1);
      pending.shift()();
      await Promise.resolve();
      await Promise.resolve();
      assert.equal(visibleMask(), 'url("/sprites/x/frame_002.png")', 'swaps once decoded');

      // A stale decode must not overwrite a newer frame.
      player.imgEl.src = '/sprites/x/frame_003.png';
      player.imgEl.src = '/sprites/x/frame_004.png';
      assert.equal(visibleMask(), 'url("/sprites/x/frame_002.png")', 'still holds last decoded mask');
      const stale = pending.shift();
      const fresh = pending.shift();
      stale();
      await Promise.resolve();
      await Promise.resolve();
      assert.equal(visibleMask(), 'url("/sprites/x/frame_002.png")', 'stale frame_003 decode ignored');
      fresh();
      await Promise.resolve();
      await Promise.resolve();
      assert.equal(visibleMask(), 'url("/sprites/x/frame_004.png")');
      const visibleCount = [lighting.light, lighting.lightBack].filter((l) => Number(l.style.opacity) > 0.5).length;
      assert.equal(visibleCount, 1, 'exactly one current light layer visible');
      player.dispose();
    });
  } finally {
    if (savedImage === undefined) delete globalThis.Image;
    else globalThis.Image = savedImage;
  }
});
