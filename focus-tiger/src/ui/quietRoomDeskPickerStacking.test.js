/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T60b P1-1 regression guard: the "Place a keepsake here" picker must paint
 * above #sprite-overlay (z 3) while open, even though the desk overlay lives
 * inside the home stage stacking context (z 1). Closed, the desk overlay and
 * its toggle stay low; close / choice / Escape / destroy leave no portaled
 * picker node and no escape layer behind.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, it } from 'node:test';
import { listPorcelainCollectionObjects } from '../core/porcelainCollectionCatalog.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';
import {
  QUIET_ROOM_DESK_PICKER_ESCAPE_ID,
  QUIET_ROOM_DESK_PICKER_OPEN_Z_INDEX,
  appendQuietRoomDeskOrnaments
} from './QuietRoomDeskOrnamentsUI.js';
import { QUIET_ROOM_DESK_ORNAMENTS_LAYER_Z_INDEX } from './quietRoomDeskOrnamentsBootstrap.js';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, 'QuietRoomDeskOrnamentsUI.js'), 'utf8');
const catalog = listPorcelainCollectionObjects();
const OWNED = catalog[0].id;

function matches(node, selector) {
  if (!node || node.nodeType !== 1) return false;
  const m = /^\[data-testid="([^"]+)"\]$/.exec(selector);
  if (m) return node.attributes['data-testid'] === m[1];
  if (selector === '[data-circadian-period]') return Object.hasOwn(node.attributes, 'data-circadian-period');
  return false;
}

/** Minimal document; `laidOut` adds layout so the overlay behaves like a browser. */
function makeDoc({ laidOut }) {
  const doc = { nodeType: 9 };
  const byId = new Map();
  function createElement(tag) {
    const listeners = new Map();
    const node = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      ownerDocument: doc,
      parentNode: null,
      childNodes: [],
      attributes: {},
      style: {},
      className: '',
      hidden: false,
      _text: '',
      get textContent() {
        if (this.childNodes.length === 0) return this._text;
        return this.childNodes.map((c) => c.textContent).join('');
      },
      set textContent(v) {
        this.childNodes = [];
        this._text = String(v ?? '');
      },
      appendChild(child) {
        if (child.parentNode) child.parentNode.removeChild(child);
        child.parentNode = this;
        this.childNodes.push(child);
        return child;
      },
      removeChild(child) {
        const i = this.childNodes.indexOf(child);
        if (i >= 0) this.childNodes.splice(i, 1);
        child.parentNode = null;
        return child;
      },
      setAttribute(k, v) {
        this.attributes[k] = String(v);
        if (k === 'id') byId.set(String(v), this);
      },
      getAttribute(k) {
        return Object.hasOwn(this.attributes, k) ? this.attributes[k] : null;
      },
      removeAttribute(k) {
        delete this.attributes[k];
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const list = listeners.get(type) || [];
        const i = list.indexOf(fn);
        if (i >= 0) list.splice(i, 1);
      },
      click() {
        for (const fn of [...(listeners.get('click') || [])]) fn({ type: 'click', target: this });
      },
      querySelectorAll(selector) {
        const out = [];
        const walk = (n) => {
          for (const c of n.childNodes) {
            if (matches(c, selector)) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
      }
    };
    if (laidOut) {
      node.getBoundingClientRect = () => ({ left: 309, top: 57, width: 822, height: 754, right: 1131, bottom: 811 });
    }
    return node;
  }
  doc.createElement = createElement;
  doc.body = createElement('body');
  doc.head = createElement('head');
  doc.documentElement = createElement('html');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.defaultView = { innerHeight: 900, innerWidth: 1440 };
  doc.getElementById = (id) => byId.get(id) || null;
  doc.querySelector = (s) => doc.documentElement.querySelector(s);
  doc.querySelectorAll = (s) => doc.documentElement.querySelectorAll(s);
  return doc;
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function mount({ laidOut = true } = {}) {
  const doc = makeDoc({ laidOut });
  const stage = doc.createElement('div');
  stage.setAttribute('id', 'ft-home-v2-center-stage');
  doc.body.appendChild(stage);
  const controller = appendQuietRoomDeskOrnaments(stage, {
    document: doc,
    ownedArtifactIds: [OWNED],
    observeDaylight: false,
    storage: memoryStorage()
  });
  const root = controller.element;
  root.style.zIndex = QUIET_ROOM_DESK_ORNAMENTS_LAYER_Z_INDEX;
  const q = (testid) => doc.querySelector('[data-testid="' + testid + '"]');
  return { doc, stage, controller, root, q };
}

function escape() {
  return dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
}

afterEach(() => resetOverlayEscapeStackForTests());

describe('Quiet Room desk picker stacking (T60b P1-1)', () => {
  it('uses a registered layer above the sprite and never writes a raw z-index literal', () => {
    assert.equal(QUIET_ROOM_DESK_PICKER_OPEN_Z_INDEX, String(Z.GLASS_CARD));
    assert.ok(Z.GLASS_CARD > Z.SPRITE, 'picker layer sits above #sprite-overlay');
    assert.ok(Number(QUIET_ROOM_DESK_ORNAMENTS_LAYER_Z_INDEX) < Z.SPRITE, 'desk overlay stays below the sprite');
    assert.doesNotMatch(source, /z-index\s*:\s*\d/);
    assert.doesNotMatch(source, /zIndex\s*=\s*['"]?\d/);
    assert.doesNotMatch(source, /position\s*:\s*fixed/);
  });

  it('closed state keeps the picker inside the low desk overlay and off document.body', () => {
    const { doc, root, q } = mount();
    const picker = q('quiet-room-desk-ornaments-picker');
    assert.equal(picker.hidden, true);
    assert.equal(picker.parentNode, root);
    assert.equal(root.style.zIndex, QUIET_ROOM_DESK_ORNAMENTS_LAYER_Z_INDEX);
    assert.equal(doc.body.childNodes.includes(picker), false);
    assert.equal(picker.style.zIndex ?? '', '');
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });

  it('open state portals the picker to document.body on the registered glass-card layer', () => {
    const { doc, root, q } = mount();
    q('quiet-room-desk-ornament-slot-0').click();
    const picker = q('quiet-room-desk-ornaments-picker');
    assert.equal(picker.hidden, false);
    assert.equal(picker.parentNode, doc.body);
    assert.equal(picker.style.position, 'fixed');
    assert.equal(picker.style.zIndex, String(Z.GLASS_CARD));
    assert.ok(Number(picker.style.zIndex) > Z.SPRITE);
    assert.equal(picker.getAttribute('data-desk-picker-portaled'), 'true');
    // Placement mirrors the in-overlay layout: centered on the overlay, bottom 18%.
    assert.equal(picker.style.left, 309 + 822 / 2 + 'px');
    assert.equal(picker.style.bottom, 900 - 811 + 754 * 0.18 + 'px');
    assert.equal(picker.style.width, '320px');
    // The desk overlay itself is not raised.
    assert.equal(root.style.zIndex, QUIET_ROOM_DESK_ORNAMENTS_LAYER_Z_INDEX);
    assert.deepEqual(peekOverlayEscapeStackIds(), [QUIET_ROOM_DESK_PICKER_ESCAPE_ID]);
    assert.equal(picker.childNodes[0].textContent, 'Place a keepsake here');
  });

  it('layout-free documents keep the picker inside the overlay root (legacy in-root contract)', () => {
    const { root, q } = mount({ laidOut: false });
    q('quiet-room-desk-ornament-slot-0').click();
    const picker = q('quiet-room-desk-ornaments-picker');
    assert.equal(picker.hidden, false);
    assert.equal(picker.parentNode, root);
  });

  it('Close button restores the picker into the overlay and releases the Escape layer', () => {
    const { doc, root, q } = mount();
    q('quiet-room-desk-ornament-slot-1').click();
    q('quiet-room-desk-ornaments-close-picker').click();
    const picker = q('quiet-room-desk-ornaments-picker');
    assert.equal(picker.hidden, true);
    assert.equal(picker.parentNode, root);
    assert.equal(doc.body.childNodes.includes(picker), false);
    assert.equal(picker.style.position ?? '', '');
    assert.equal(picker.style.zIndex ?? '', '');
    assert.equal(picker.getAttribute('data-desk-picker-portaled'), null);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });

  it('choosing a keepsake places it in the slot and restores the picker', () => {
    const { doc, root, q } = mount();
    q('quiet-room-desk-ornament-slot-0').click();
    const picker = q('quiet-room-desk-ornaments-picker');
    const choice = picker.querySelectorAll('[data-testid="none"]') && picker.childNodes
      .flatMap((c) => c.childNodes || [])
      .find((c) => c.getAttribute('data-artifact-id') === OWNED);
    assert.ok(choice, 'owned keepsake choice rendered');
    choice.click();
    assert.equal(q('quiet-room-desk-ornament-slot-0').getAttribute('data-artifact-id'), OWNED);
    assert.equal(picker.hidden, true);
    assert.equal(picker.parentNode, root);
    assert.equal(doc.body.childNodes.includes(picker), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });

  it('Escape closes the open picker, restores it, and leaves other layers alone', () => {
    const { root, q } = mount();
    q('quiet-room-desk-ornament-slot-2').click();
    assert.equal(escape(), true);
    const picker = q('quiet-room-desk-ornaments-picker');
    assert.equal(picker.hidden, true);
    assert.equal(picker.parentNode, root);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    // Closed picker: Escape is not consumed by the desk.
    assert.equal(escape(), false);
  });

  it('a layer opened above the picker takes Escape first', () => {
    const { q } = mount();
    q('quiet-room-desk-ornament-slot-0').click();
    let dismissed = 0;
    const pop = pushOverlayEscapeLayer({ id: 'above-desk-picker', dismiss: () => { dismissed += 1; pop(); } });
    escape();
    assert.equal(dismissed, 1);
    assert.equal(q('quiet-room-desk-ornaments-picker').hidden, false);
    escape();
    assert.equal(q('quiet-room-desk-ornaments-picker').hidden, true);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });

  it('destroy() while open removes the portaled picker and its Escape layer', () => {
    const { doc, stage, controller } = mount();
    doc.querySelector('[data-testid="quiet-room-desk-ornament-slot-0"]').click();
    const picker = doc.querySelector('[data-testid="quiet-room-desk-ornaments-picker"]');
    assert.equal(picker.parentNode, doc.body);
    controller.destroy();
    assert.equal(doc.body.childNodes.includes(picker), false);
    assert.equal(doc.querySelector('[data-testid="quiet-room-desk-ornaments-picker"]'), null);
    assert.equal(doc.querySelector('[data-testid="quiet-room-desk-ornaments"]'), null);
    assert.equal(stage.childNodes.length, 0);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });

  it('hiding the desk ornaments while the picker is open closes and restores it', () => {
    const { doc, root, q } = mount();
    q('quiet-room-desk-ornament-slot-0').click();
    q('quiet-room-desk-ornaments-toggle').click();
    const picker = q('quiet-room-desk-ornaments-picker');
    assert.equal(picker.hidden, true);
    assert.equal(picker.parentNode, root);
    assert.equal(doc.body.childNodes.includes(picker), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });
});
