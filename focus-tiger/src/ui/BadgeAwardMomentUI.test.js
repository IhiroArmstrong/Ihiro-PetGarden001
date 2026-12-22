/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 5 — BadgeAwardMomentUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test, mock } from 'node:test';

function makeDoc() {
  const ids = new Map();
  const docListeners = {};
  function mk(tag) {
    const node = {
      tagName: String(tag).toUpperCase(),
      children: [],
      attrs: new Map(),
      dataset: {},
      listeners: {},
      style: {},
      className: '',
      id: '',
      parentNode: null,
      classList: {
        set: new Set(),
        add(...c) { c.forEach((x) => this.set.add(x)); },
        remove(...c) { c.forEach((x) => this.set.delete(x)); },
        toggle(c, f) {
          if (f === undefined) f = !this.set.has(c);
          if (f) this.set.add(c); else this.set.delete(c);
          return f;
        },
        contains(c) { return this.set.has(c); }
      },
      setAttribute(k, v) { this.attrs.set(k, String(v)); },
      getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
      appendChild(c) {
        this.children.push(c);
        c.parentNode = this;
        if (c.id) ids.set(c.id, c);
        return c;
      },
      append(...cs) { cs.forEach((c) => this.appendChild(c)); },
      remove() {
        const p = this.parentNode;
        if (p) p.children = p.children.filter((x) => x !== this);
        this.parentNode = null;
      },
      addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
      removeEventListener(type, fn) {
        this.listeners[type] = (this.listeners[type] || []).filter((x) => x !== fn);
      },
      fire(type, ev = {}) {
        for (const fn of [...(this.listeners[type] || [])]) fn(ev);
      },
      animations: [],
      animate(frames, opts) {
        const a = { frames, opts, cancelled: false, finished: Promise.resolve(), cancel() { this.cancelled = true; } };
        this.animations.push(a);
        return a;
      },
      getBoundingClientRect() {
        return this.rect || { left: 0, top: 0, width: 0, height: 0 };
      }
    };
    Object.defineProperty(node, 'ownerDocument', { get: () => doc, configurable: true });
    return node;
  }
  const doc = {
    mk,
    createElement: mk,
    getElementById: (id) => ids.get(id) || null,
    head: null,
    body: null,
    docListeners,
    addEventListener(type, fn, capture) { (docListeners[type] ||= []).push({ fn, capture }); },
    removeEventListener(type, fn, capture) {
      docListeners[type] = (docListeners[type] || []).filter((x) => !(x.fn === fn && x.capture === capture));
    },
    keydown(key) {
      const ev = { key, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
      for (const { fn } of [...(docListeners.keydown || [])]) fn(ev);
      return ev;
    },
    keydownCount() { return (docListeners.keydown || []).length; },
    defaultView: { innerWidth: 1440, innerHeight: 900 }
  };
  doc.head = mk('head');
  doc.body = mk('body');
  return doc;
}

const { BadgeAwardMomentUI } = await import('./BadgeAwardMomentUI.js');

function setup() {
  const doc = makeDoc();
  globalThis.document = doc;
  const root = doc.mk('div');
  const ui = new BadgeAwardMomentUI(root);
  const landing = doc.mk('div');
  landing.rect = { left: 100, top: 800, width: 42, height: 42 };
  return { doc, root, ui, landing };
}

const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

test('constructor injects styles once per document', () => {
  const { doc, root } = setup();
  assert.equal(doc.head.children.length, 1);
  assert.equal(doc.head.children[0].id, 'badge-award-moment-styles-v1');
  assert.match(doc.head.children[0].textContent, /badge-award-moment__fly/);
  new BadgeAwardMomentUI(root);
  assert.equal(doc.head.children.length, 1);
});

test('constructor falls back to global document when mountRoot has no ownerDocument', () => {
  const doc = makeDoc();
  globalThis.document = doc;
  const ui = new BadgeAwardMomentUI(null);
  assert.equal(doc.head.children.length, 1);
  assert.equal(ui.isPlaying(), false);
  const ui2 = new BadgeAwardMomentUI({ ownerDocument: null });
  assert.equal(ui2.isPlaying(), false);
});

test('play without src or landingEl settles immediately and does not start', () => {
  const { ui, root, landing } = setup();
  let settled = 0;
  ui.play();
  ui.play({ src: 'a.png', onSettled: () => settled++ });
  ui.play({ landingEl: landing, onSettled: () => settled++ });
  ui.play({ src: '', landingEl: landing, onSettled: () => settled++ });
  assert.equal(settled, 3);
  assert.equal(ui.isPlaying(), false);
  assert.equal(root.children.length, 0);
});

test('full ceremony: dim + fly, pop, sweep, fly to landing, settle and clean up', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { doc, root, ui, landing } = setup();
    let settled = 0;
    ui.play({ src: 'badge.png', landingEl: landing, onSettled: () => settled++ });
    assert.equal(ui.isPlaying(), true);
    assert.equal(root.children.length, 2);
    const [dim, fly] = root.children;
    assert.equal(dim.className, 'badge-award-moment__dim');
    assert.equal(dim.dataset.testid, 'badge-award-moment');
    assert.equal(dim.getAttribute('role'), 'presentation');
    assert.equal(fly.className, 'badge-award-moment__fly');
    const [img, sweep] = fly.children;
    assert.equal(img.tagName, 'IMG');
    assert.equal(img.src, 'badge.png');
    assert.equal(img.alt, '');
    assert.equal(img.draggable, false);
    assert.equal(sweep.style.maskImage, 'url("badge.png")');
    assert.equal(sweep.style.webkitMaskImage, 'url("badge.png")');
    assert.equal(doc.head.children.length, 2, 'overlay backdrop styles ensured');
    assert.equal(doc.body.classList.contains('ft-idle-overlay-chrome-dim'), true);
    assert.equal(doc.keydownCount(), 1);
    assert.equal(dim.animations.length, 1);
    assert.equal(fly.animations.length, 1, 'pop animation');

    // second play while playing settles the new caller without disturbing the first
    let second = 0;
    ui.play({ src: 'other.png', landingEl: landing, onSettled: () => second++ });
    assert.equal(second, 1);
    assert.equal(root.children.length, 2);

    mock.timers.tick(650);
    await flush();
    assert.equal(sweep.animations.length, 1, 'sweep after pop hold');
    assert.equal(settled, 0);
    mock.timers.tick(1100);
    await flush();
    assert.equal(fly.animations.length, 2, 'fly-back animation');
    assert.equal(fly.animations[0].cancelled, true, 'pop cancelled before fly-back');
    const back = fly.animations[1];
    assert.equal(back.opts.duration, 550);
    const dx = 100 + 21 - 720;
    const dy = 800 + 21 - 900 * 0.46;
    assert.equal(
      back.frames[1].transform,
      `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${42 / 168})`
    );
    assert.equal(dim.animations.length, 2, 'dim fades out with fly-back');
    await flush();
    assert.equal(settled, 1);
    assert.equal(ui.isPlaying(), false);
    assert.equal(root.children.length, 0);
    assert.equal(doc.keydownCount(), 0);
    assert.equal(doc.body.classList.contains('ft-idle-overlay-chrome-dim'), false);
  } finally {
    mock.timers.reset();
  }
});

test('landing width 0 uses scale floor of 1px and window fallback when defaultView missing', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const hadWindow = 'window' in globalThis;
  try {
    const { doc, root, ui, landing } = setup();
    doc.defaultView = null;
    globalThis.window = { innerWidth: 1000, innerHeight: 800 };
    landing.rect = { left: 10, top: 20, width: 0, height: 0 };
    ui.play({ src: 'b.png', landingEl: landing });
    const fly = root.children[1];
    mock.timers.tick(650);
    await flush();
    mock.timers.tick(1100);
    await flush();
    const back = fly.animations[1];
    const dx = 10 - 500;
    const dy = 20 - 800 * 0.46;
    assert.equal(back.frames[1].transform, `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${1 / 168})`);
    await flush();
    assert.equal(ui.isPlaying(), false);
  } finally {
    if (!hadWindow) delete globalThis.window;
    mock.timers.reset();
  }
});

test('Escape cancels: skips sweep, flies back fast, ignores other keys', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { doc, root, ui, landing } = setup();
    let settled = 0;
    ui.play({ src: 'c.png', landingEl: landing, onSettled: () => settled++ });
    const [, fly] = root.children;
    const sweep = fly.children[1];
    const other = doc.keydown('Enter');
    assert.equal(other.prevented, false);
    assert.equal(ui.isPlaying(), true);
    mock.timers.tick(100);
    const esc = doc.keydown('Escape');
    assert.equal(esc.prevented, true);
    assert.equal(esc.stopped, true);
    await flush();
    assert.equal(sweep.animations.length, 0, 'sweep skipped after cancel');
    assert.equal(fly.animations.length, 2);
    assert.equal(fly.animations[1].opts.duration, 1, 'cancelled fly-back is near-instant');
    await flush();
    assert.equal(settled, 1);
    assert.equal(ui.isPlaying(), false);
    assert.equal(root.children.length, 0);
  } finally {
    mock.timers.reset();
  }
});

test('pointerdown on dim cancels during sweep hold; second cancel is harmless', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { root, ui, landing } = setup();
    let settled = 0;
    ui.play({ src: 'd.png', landingEl: landing, onSettled: () => settled++ });
    const [dim, fly] = root.children;
    const sweep = fly.children[1];
    mock.timers.tick(650);
    await flush();
    assert.equal(sweep.animations.length, 1);
    dim.fire('pointerdown');
    dim.fire('pointerdown');
    await flush();
    assert.equal(fly.animations.at(-1).opts.duration, 1);
    await flush();
    assert.equal(settled, 1);
    assert.equal(root.children.length, 0);
    assert.equal(ui.isPlaying(), false);
  } finally {
    mock.timers.reset();
  }
});

test('a new ceremony can start after the previous one settled', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { root, ui, landing } = setup();
    let settled = 0;
    for (let i = 0; i < 2; i++) {
      ui.play({ src: 'e.png', landingEl: landing, onSettled: () => settled++ });
      assert.equal(ui.isPlaying(), true);
      mock.timers.tick(650);
      await flush();
      mock.timers.tick(1100);
      await flush();
      await flush();
      assert.equal(ui.isPlaying(), false);
      assert.equal(root.children.length, 0);
    }
    assert.equal(settled, 2);
  } finally {
    mock.timers.reset();
  }
});

test('cancel before the ceremony coroutine starts makes the first wait resolve immediately', async () => {
  const { root, ui, landing } = setup();
  let settled = 0;
  ui.play({ src: 'f.png', landingEl: landing, onSettled: () => settled++ });
  const [dim, fly] = root.children;
  dim.fire('pointerdown');
  await new Promise((r) => setTimeout(r, 20));
  await flush();
  assert.equal(fly.children[1].animations.length, 0, 'sweep skipped');
  assert.equal(fly.animations.at(-1).opts.duration, 1);
  assert.equal(settled, 1);
  assert.equal(ui.isPlaying(), false);
  assert.equal(root.children.length, 0);
});
