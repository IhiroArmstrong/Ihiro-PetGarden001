/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { listPorcelainCollectionObjects } from '../core/porcelainCollectionCatalog.js';
import { createQuietRoomDeskOrnamentsStore } from '../core/quietRoomDeskOrnaments.js';
import {
  QUIET_ROOM_DESK_ORNAMENTS_STYLE_ID,
  QUIET_ROOM_DESK_ORNAMENTS_TESTID,
  appendQuietRoomDeskOrnaments,
  createQuietRoomDeskOrnamentsOverlay
} from './QuietRoomDeskOrnamentsUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, 'QuietRoomDeskOrnamentsUI.js'), 'utf8');
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/quiet-room-desk-ornaments.json'), 'utf8')
);
const catalog = listPorcelainCollectionObjects();
const [A, B, C] = catalog.map((item) => item.id);

const RELIGIOUS_EN =
  /\b(zen|buddhist|buddhists|buddha|buddhas|monk|monks|temple|temples|prayer|prayers|sutra|sutras|karma|enlightenment|dharma|shrine|shrines|incense|offering|offerings|ritual|rituals|sacred|worship)\b/i;

function matches(node, selector) {
  if (!node || node.nodeType !== 1) return false;
  let m = /^\[data-testid="([^"]+)"\]$/.exec(selector);
  if (m) return node.attributes['data-testid'] === m[1];
  m = /^\[data-circadian-period\]$/.exec(selector);
  if (m) return Object.hasOwn(node.attributes, 'data-circadian-period');
  m = /^#([\w-]+)$/.exec(selector);
  if (m) return node.attributes.id === m[1];
  return false;
}

function makeDoc() {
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
      dataset: {},
      style: {},
      className: '',
      hidden: false,
      _text: '',
      get id() {
        return this.attributes.id || '';
      },
      set id(v) {
        this.attributes.id = String(v);
        byId.set(String(v), this);
      },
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
      remove() {
        this.parentNode?.removeChild(this);
      },
      setAttribute(k, v) {
        this.attributes[k] = String(v);
        if (k === 'id') byId.set(String(v), this);
      },
      getAttribute(k) {
        return Object.hasOwn(this.attributes, k) ? this.attributes[k] : null;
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
      listenerCount() {
        let n = 0;
        for (const list of listeners.values()) n += list.length;
        for (const c of this.childNodes) n += c.listenerCount ? c.listenerCount() : 0;
        return n;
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
    return node;
  }
  doc.createElement = createElement;
  doc.body = createElement('body');
  doc.head = createElement('head');
  doc.documentElement = createElement('html');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.getElementById = (id) => byId.get(id) || null;
  doc.querySelector = (s) => doc.documentElement.querySelector(s) || (matches(doc.documentElement, s) ? doc.documentElement : null);
  doc.querySelectorAll = (s) => doc.documentElement.querySelectorAll(s);
  return doc;
}

function q(root, testid) {
  return root.querySelector('[data-testid="' + testid + '"]');
}

function images(root) {
  const out = [];
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c.tagName === 'IMG') out.push(c);
      walk(c);
    }
  };
  walk(root);
  return out;
}

function mount(options = {}) {
  const doc = makeDoc();
  const stage = doc.createElement('div');
  doc.body.appendChild(stage);
  const store = options.store || createQuietRoomDeskOrnamentsStore({ ownedArtifactIds: options.ownedArtifactIds });
  const controller = appendQuietRoomDeskOrnaments(stage, { document: doc, store, observeDaylight: false, ...options });
  return { doc, stage, store, controller, root: controller.element };
}

describe('QuietRoomDeskOrnamentsUI (T130)', () => {
  it('mounts once and is idempotent on repeated append', () => {
    const { stage, controller, root } = mount();
    assert.equal(root.getAttribute('data-testid'), QUIET_ROOM_DESK_ORNAMENTS_TESTID);
    const again = appendQuietRoomDeskOrnaments(stage, { observeDaylight: false });
    assert.equal(again, controller);
    assert.equal(stage.childNodes.length, 1);
    assert.equal(root.querySelectorAll('[data-testid="quiet-room-desk-ornament-slot-0"]').length, 1);
    for (const i of [0, 1, 2]) assert.ok(q(root, 'quiet-room-desk-ornament-slot-' + i));
  });

  it('renders 1–3 keepsakes in original colour with filter none', () => {
    const store = createQuietRoomDeskOrnamentsStore();
    store.setSlotArtifact(0, A);
    store.setSlotArtifact(2, C);
    const { root } = mount({ store });
    const imgs = images(root);
    assert.equal(imgs.length, 2);
    for (const img of imgs) {
      assert.equal(img.style.filter, 'none');
      assert.match(img.getAttribute('src'), /^\/ui\/collection-objects\//);
    }
    assert.equal(q(root, 'quiet-room-desk-ornament-slot-1').getAttribute('data-artifact-id'), '');
    assert.match(source, /\.qr-desk-ornaments__art \{[^}]*filter: none;/);
    assert.doesNotMatch(source, /grayscale\(|brightness\(|saturate\(|sepia\(/);
    assert.doesNotMatch(source, /innerHTML/);
    assert.match(source, /prefers-reduced-motion: reduce/);
    assert.match(source, /pointer-events: none/);
  });

  it('syncs the four T125 daylight periods through option, setter, and DOM attribute', () => {
    const { doc, root, controller } = mount({ daylightPeriod: 'morning' });
    assert.equal(root.getAttribute('data-circadian-period'), 'morning');
    for (const period of ['morning', 'midday', 'evening', 'night']) {
      assert.equal(controller.setDaylightPeriod(period), period);
      assert.equal(root.getAttribute('data-circadian-period'), period);
      assert.match(source, new RegExp('data-circadian-period="' + period + '"'));
    }
    controller.setDaylightPeriod('bogus');
    const backdrop = doc.createElement('div');
    backdrop.id = 'ft-zen-space-backdrop';
    backdrop.setAttribute('data-circadian-period', 'evening');
    doc.body.appendChild(backdrop);
    controller.refresh();
    assert.equal(root.getAttribute('data-circadian-period'), 'evening');
    backdrop.setAttribute('data-circadian-period', '');
    doc.documentElement.setAttribute('data-circadian-period', 'night');
    controller.refresh();
    assert.equal(root.getAttribute('data-circadian-period'), 'night');
  });

  it('chooses a keepsake, moves duplicates, clears a slot, and toggles visibility', () => {
    const store = createQuietRoomDeskOrnamentsStore({ ownedArtifactIds: [A, B] });
    const { root } = mount({ store, ownedArtifactIds: [A, B] });
    q(root, 'quiet-room-desk-ornament-slot-0').click();
    const picker = q(root, 'quiet-room-desk-ornaments-picker');
    assert.equal(picker.hidden, false);
    const choices = [];
    const walk = (n) => {
      for (const c of n.childNodes) {
        if (c.className === 'qr-desk-ornaments__choice') choices.push(c);
        walk(c);
      }
    };
    walk(picker);
    assert.deepEqual(choices.map((c) => c.getAttribute('data-artifact-id')), [A, B]);
    choices[0].click();
    assert.equal(picker.hidden, true);
    assert.deepEqual(store.getState().slots, [A, null, null]);

    q(root, 'quiet-room-desk-ornament-slot-2').click();
    const again = [];
    const walk2 = (n) => {
      for (const c of n.childNodes) {
        if (c.className === 'qr-desk-ornaments__choice') again.push(c);
        walk2(c);
      }
    };
    walk2(picker);
    again.find((c) => c.getAttribute('data-artifact-id') === A).click();
    assert.deepEqual(store.getState().slots, [null, null, A]);

    q(root, 'quiet-room-desk-ornament-slot-2').click();
    q(root, 'quiet-room-desk-ornaments-clear-slot').click();
    assert.deepEqual(store.getState().slots, [null, null, null]);

    const toggle = q(root, 'quiet-room-desk-ornaments-toggle');
    toggle.click();
    assert.equal(store.getState().visible, false);
    assert.equal(root.getAttribute('data-visible'), 'false');
    toggle.click();
    assert.equal(root.getAttribute('data-visible'), 'true');
  });

  it('persists placed slots and the hidden toggle across a reload via localStorage', () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const map = new Map();
    const fake = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k)
    };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: fake });
    try {
      const first = mount();
      q(first.root, 'quiet-room-desk-ornament-slot-1').click();
      q(first.root, 'quiet-room-desk-ornaments-toggle').click();
      first.controller.destroy();
      assert.equal(map.has('focus-tiger.quiet-room-desk-ornaments.v1'), true);
      const reloaded = mount();
      assert.equal(reloaded.store.getState().visible, false);
      reloaded.controller.destroy();
    } finally {
      if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
      else delete globalThis.localStorage;
    }
    assert.doesNotMatch(source, /localStorage/);
  });

  it('ships EN / ZH / JA slice copy without religious or badge wording', () => {
    const keys = Object.keys(slice.en);
    assert.ok(keys.length >= 12);
    for (const locale of ['en', 'zh', 'ja']) {
      assert.deepEqual(Object.keys(slice[locale]).sort(), [...keys].sort());
      for (const key of keys) {
        assert.equal(typeof slice[locale][key], 'string');
        assert.ok(slice[locale][key].trim().length > 0, locale + '.' + key);
        assert.doesNotMatch(slice[locale][key], /\bbadges?\b|徽章|バッジ/i);
      }
    }
    for (const key of keys) assert.doesNotMatch(slice.en[key], RELIGIOUS_EN, key);
    assert.ok(keys.some((key) => /keepsake/i.test(slice.en[key])));
    assert.ok(keys.some((key) => /同行珍藏|成长珍藏/.test(slice.zh[key])));
    assert.ok(keys.some((key) => /記念の品/.test(slice.ja[key])));
    for (const key of keys) assert.match(slice.ja[key], /[\u3040-\u30FF\u3400-\u9FFF]/);
  });

  it('destroy removes the overlay, listeners, and store subscription', () => {
    const { stage, store, controller, root, doc } = mount();
    assert.ok(doc.getElementById(QUIET_ROOM_DESK_ORNAMENTS_STYLE_ID));
    assert.equal(store.listenerCount(), 1);
    controller.destroy();
    assert.equal(stage.childNodes.length, 0);
    assert.equal(store.listenerCount(), 0);
    assert.equal(root.listenerCount(), 0);
    controller.destroy();
    const remount = appendQuietRoomDeskOrnaments(stage, { document: doc, store, observeDaylight: false });
    assert.notEqual(remount, controller);
    assert.equal(stage.childNodes.length, 1);
  });

  it('createQuietRoomDeskOrnamentsOverlay returns a detached controller', () => {
    const doc = makeDoc();
    const controller = createQuietRoomDeskOrnamentsOverlay({ document: doc, observeDaylight: false });
    assert.equal(controller.element.parentNode, null);
    assert.equal(typeof controller.refresh, 'function');
    controller.destroy();
  });
});
