/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T122 regression: Stage 1 playback disarms the idle anchor (canPlayIdleYinTap
// turns false while earWiggleHeadTouch plays). That must not cancel or hide an
// active head hold, so Stage 2 (>=1000ms) and Stage 3 (>3000ms) still fire.
// Minimal DOM for node:test (no jsdom in this repo).
import test from 'node:test';
import assert from 'node:assert/strict';

function makeEl(tag) {
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    children: [],
    parentNode: null,
    hidden: false,
    style: {},
    dataset: {},
    _className: '',
    classList: {
      toggle(c, force) {
        const set = new Set(el._className.split(/\s+/).filter(Boolean));
        const on = force === undefined ? !set.has(c) : Boolean(force);
        if (on) set.add(c); else set.delete(c);
        el._className = [...set].join(' ');
        return on;
      },
      contains(c) { return el._className.split(/\s+/).includes(c); }
    },
    setAttribute(k, v) { el['_a_' + k] = String(v); },
    getAttribute(k) { return el['_a_' + k] ?? null; },
    append(...nodes) { for (const n of nodes) { n.parentNode = el; el.children.push(n); } },
    appendChild(n) { el.append(n); return n; },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn));
    },
    dispatchEvent(ev) {
      for (const fn of [...(listeners.get(ev.type) || [])]) fn(ev);
      return true;
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1056, height: 864 }; },
    remove() { el.parentNode = null; }
  };
  return el;
}

function installDom() {
  const ids = new Map();
  const docListeners = new Map();
  const head = makeEl('head');
  const origAppend = head.appendChild;
  head.appendChild = (n) => { if (n.id) ids.set(n.id, n); return origAppend(n); };
  const stage = makeEl('div');
  stage.id = 'sprite-stage';
  ids.set('sprite-stage', stage);
  globalThis.document = {
    body: makeEl('body'),
    head,
    createElement: (tag) => {
      const el = makeEl(tag);
      // Track ids assigned after creation (style tag).
      Object.defineProperty(el, 'id', {
        get() { return el._id || ''; },
        set(v) { el._id = String(v); ids.set(el._id, el); }
      });
      return el;
    },
    getElementById: (id) => ids.get(id) || null,
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      docListeners.set(type, (docListeners.get(type) || []).filter((f) => f !== fn));
    }
  };
  globalThis.window = globalThis.window || { addEventListener() {}, removeEventListener() {} };
  const fire = (type, ev = {}) => {
    for (const fn of [...(docListeners.get(type) || [])]) {
      fn({ type, preventDefault() {}, stopPropagation() {}, target: null, isPrimary: true, button: 0, pointerId: 1, ...ev });
    }
  };
  return { fire, stage };
}

// Sprite-frame pixels inside the head zone (x 340..700, y 110..295); stage rect is 1:1.
const HEAD = { clientX: 520, clientY: 200 };

test('T122: setArmed(false) during Stage 1 keeps an active head hold through Stage 2 and Stage 3', async (t) => {
  const { fire } = installDom();
  const { IdleYinTapAnchorUI } = await import('./IdleYinTapAnchorUI.js');
  t.mock.timers.enable({ apis: ['setTimeout'] });

  const kinds = [];
  const container = document.createElement('div');
  const ui = new IdleYinTapAnchorUI(container, {
    onStagedPetting: (detail) => {
      kinds.push(detail.kind);
      // Mirror main: playback starts → syncIdleYinTap → setArmed(false).
      ui.setArmed(false);
    }
  });
  ui.setArmed(true);
  assert.equal(ui.root.hidden, false);

  fire('pointerdown', HEAD);
  assert.deepEqual(kinds, ['headStage1']);
  assert.equal(ui._armed, false, 'Stage 1 playback disarmed the anchor');
  assert.equal(ui.root.hidden, false, 'anchor must stay visible while the head is held');
  assert.equal(ui._stagedController.isActive(), true, 'hold must not be cancelled by setArmed(false)');
  assert.equal(ui.isArmed(), false, 'disarmed anchor refuses new presses');

  // A new press while disarmed must not restart / disturb the hold.
  fire('pointerdown', { ...HEAD, pointerId: 2 });
  assert.deepEqual(kinds, ['headStage1']);

  fire('pointermove', { clientX: 521, clientY: 200 });
  assert.equal(ui._stagedController.isActive(), true, 'small move while disarmed keeps the hold');

  t.mock.timers.tick(1000);
  assert.deepEqual(kinds, ['headStage1', 'headStage2']);
  assert.equal(ui.root.hidden, false);

  t.mock.timers.tick(2001);
  assert.deepEqual(kinds, ['headStage1', 'headStage2', 'headStage3']);
  assert.equal(ui.root.hidden, false, 'still held: deferred hide not applied yet');

  fire('pointerup', HEAD);
  assert.equal(ui._stagedController.isActive(), false);
  assert.equal(ui.root.hidden, true, 'release applies the deferred disarmed hidden state');
  assert.deepEqual(kinds, ['headStage1', 'headStage2', 'headStage3']);

  // Re-arming afterwards shows the anchor again normally.
  ui.setArmed(true);
  assert.equal(ui.root.hidden, false);
  ui.dispose();
});

test('T122: setArmed(true) mid-hold keeps the hold; setArmed(false) with no gesture hides immediately', async (t) => {
  const { fire } = installDom();
  const { IdleYinTapAnchorUI } = await import('./IdleYinTapAnchorUI.js');
  t.mock.timers.enable({ apis: ['setTimeout'] });

  const kinds = [];
  const ui = new IdleYinTapAnchorUI(document.createElement('div'), {
    onStagedPetting: (detail) => kinds.push(detail.kind)
  });
  ui.setArmed(true);
  fire('pointerdown', HEAD);
  ui.setArmed(false);
  ui.setArmed(true); // e.g. Stage 1 finished and idle returned while still held
  assert.equal(ui.root.hidden, false);
  t.mock.timers.tick(1000);
  t.mock.timers.tick(2001);
  assert.deepEqual(kinds, ['headStage1', 'headStage2', 'headStage3']);
  fire('pointercancel', HEAD);
  assert.equal(ui._stagedController.isActive(), false);
  assert.equal(ui.root.hidden, false, 'armed again: release leaves the anchor visible');

  ui.setArmed(false);
  assert.equal(ui.root.hidden, true, 'no active gesture: disarm hides right away');
  ui.dispose();
});
