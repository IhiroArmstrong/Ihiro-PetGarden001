/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T47 P2-1: a new user with 0 desk keepsakes sees no empty dashed slots and no
// hide/show toggle; once keepsakes exist the toggle sits in the lower-right safe
// area, away from the left parrot, Yin, Begin Practice and the bottom dock.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { listPorcelainCollectionObjects } from '../core/porcelainCollectionCatalog.js';
import { createQuietRoomDeskOrnamentsStore } from '../core/quietRoomDeskOrnaments.js';
import { appendQuietRoomDeskOrnaments } from './QuietRoomDeskOrnamentsUI.js';
import { bootstrapQuietRoomDeskOrnaments } from './quietRoomDeskOrnamentsBootstrap.js';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, 'QuietRoomDeskOrnamentsUI.js'), 'utf8');
const [A, B] = listPorcelainCollectionObjects().map((item) => item.id);

function matches(node, selector) {
  if (!node || node.nodeType !== 1) return false;
  const m = /^\[data-testid="([^"]+)"\]$/.exec(selector);
  if (m) return node.attributes['data-testid'] === m[1];
  const id = /^#([\w-]+)$/.exec(selector);
  if (id) return node.attributes.id === id[1];
  return false;
}

function makeDoc() {
  const doc = { nodeType: 9 };
  const byId = new Map();
  doc.createElement = (tag) => {
    const listeners = new Map();
    return {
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
  };
  doc.body = doc.createElement('body');
  doc.head = doc.createElement('head');
  doc.documentElement = doc.createElement('html');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.getElementById = (id) => byId.get(id) || null;
  doc.querySelector = (s) => doc.documentElement.querySelector(s);
  doc.querySelectorAll = (s) => doc.documentElement.querySelectorAll(s);
  return doc;
}

function q(root, testid) {
  return root.querySelector('[data-testid="' + testid + '"]');
}

function slots(root) {
  return [0, 1, 2].map((i) => q(root, 'quiet-room-desk-ornament-slot-' + i));
}

function emptyCircles(root) {
  let n = 0;
  const walk = (node) => {
    for (const c of node.childNodes) {
      if (c.className === 'qr-desk-ornaments__empty') n += 1;
      walk(c);
    }
  };
  walk(root);
  return n;
}

function mount(options = {}) {
  const doc = makeDoc();
  const stage = doc.createElement('div');
  doc.body.appendChild(stage);
  const controller = appendQuietRoomDeskOrnaments(stage, { document: doc, observeDaylight: false, ...options });
  return { doc, stage, controller, root: controller.element };
}

function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(escaped + '\\s*\\{([^}]*)\\}').exec(source);
  assert.ok(m, 'missing rule ' + selector);
  return m[1];
}

describe('Quiet Room desk ornaments empty state (T47 P2-1)', () => {
  it('hides empty dashed slots and the toggle when the owned list is empty and nothing is placed', () => {
    const { root } = mount({ ownedArtifactIds: [] });
    assert.equal(root.getAttribute('data-desk-empty'), 'true');
    for (const slot of slots(root)) assert.equal(slot.hidden, true);
    assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, true);
    q(root, 'quiet-room-desk-ornament-slot-0').click();
    assert.equal(q(root, 'quiet-room-desk-ornaments-picker').hidden, true);
  });

  it('treats an owned function returning [] the same way', () => {
    const { root } = mount({ ownedArtifactIds: () => [] });
    assert.equal(root.getAttribute('data-desk-empty'), 'true');
    assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, true);
  });

  it('keeps the legacy full-catalog view when no owned list is given', () => {
    const { root } = mount();
    assert.equal(root.getAttribute('data-desk-empty'), 'false');
    for (const slot of slots(root)) assert.equal(slot.hidden, false);
    assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, false);
    assert.equal(emptyCircles(root), 3);
  });

  it('shows slots and the toggle when at least one keepsake is owned', () => {
    const { root } = mount({ ownedArtifactIds: [A] });
    assert.equal(root.getAttribute('data-desk-empty'), 'false');
    for (const slot of slots(root)) assert.equal(slot.hidden, false);
    assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, false);
  });

  it('shows placed keepsakes even if the owned list is empty', () => {
    const store = createQuietRoomDeskOrnamentsStore({ initialState: { visible: true, slots: [B, null, null] } });
    store.setOwnedArtifactIds([]);
    const { root } = mount({ store });
    assert.equal(store.isOwnershipScoped(), true);
    assert.equal(root.getAttribute('data-desk-empty'), 'false');
    assert.equal(q(root, 'quiet-room-desk-ornament-slot-0').hidden, false);
    assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, false);
  });

  it('keeps the Show toggle after hiding existing keepsakes, and restores them', () => {
    const store = createQuietRoomDeskOrnamentsStore({ ownedArtifactIds: [A] });
    store.setSlotArtifact(1, A);
    const { root } = mount({ store });
    const toggle = q(root, 'quiet-room-desk-ornaments-toggle');
    toggle.click();
    assert.equal(store.getState().visible, false);
    assert.equal(root.getAttribute('data-visible'), 'false');
    assert.equal(root.getAttribute('data-desk-empty'), 'false');
    assert.equal(toggle.hidden, false);
    toggle.click();
    assert.equal(store.getState().visible, true);
    assert.equal(root.getAttribute('data-visible'), 'true');
    assert.equal(q(root, 'quiet-room-desk-ornament-slot-1').getAttribute('data-artifact-id'), A);
  });

  it('reveals the desk once a keepsake becomes owned', () => {
    let owned = [];
    const { root, controller } = mount({ ownedArtifactIds: () => owned });
    assert.equal(root.getAttribute('data-desk-empty'), 'true');
    owned = [A];
    controller.refresh();
    assert.equal(root.getAttribute('data-desk-empty'), 'false');
    assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, false);
  });

it("SC-03: a new user has no desk keepsakes on the home center stage", () => {
    const doc = makeDoc();
    const stage = doc.createElement('div');
    stage.id = 'ft-home-v2-center-stage';
    doc.body.appendChild(stage);
    const handle = bootstrapQuietRoomDeskOrnaments({
      document: doc,
      MutationObserver: null,
      setInterval: () => 0,
      clearInterval: () => {},
      onLocaleChange: () => () => {},
      window: null
    });
    assert.equal(handle.mounted, false);
    assert.equal(handle.getElement(), null);
    assert.deepEqual(stage.childNodes, []);
    for (const slot of slots(stage)) assert.equal(slot, null);
    assert.equal(q(stage, 'quiet-room-desk-ornaments-toggle'), null);
    handle.refresh();
    assert.deepEqual(stage.childNodes, []);
    handle.destroy();
  });

it("SC-03: owned keepsakes stay off the home center stage", () => {
    const doc = makeDoc();
    const stage = doc.createElement('div');
    stage.id = 'ft-home-v2-center-stage';
    doc.body.appendChild(stage);
    const handle = bootstrapQuietRoomDeskOrnaments({
      document: doc,
      MutationObserver: null,
      setInterval: () => 0,
      clearInterval: () => {},
      onLocaleChange: () => () => {},
      window: null, ownedArtifactIds: [A]
    });
    assert.equal(handle.mounted, false);
    assert.equal(handle.getElement(), null);
    assert.deepEqual(stage.childNodes, []);
    for (const slot of slots(stage)) assert.equal(slot, null);
    assert.equal(q(stage, 'quiet-room-desk-ornaments-toggle'), null);
    handle.refresh();
    assert.deepEqual(stage.childNodes, []);
    handle.destroy();
  });

  it('places the toggle in the lower-right safe area with the warm secondary style', () => {
    const toggle = rule('.qr-desk-ornaments__toggle');
    assert.match(toggle, /right:\s*4%/);
    assert.match(toggle, /bottom:\s*calc\(16% \+ 92px\)/);
    assert.doesNotMatch(toggle, /left:/);
    assert.doesNotMatch(toggle, /top:/);
    assert.match(toggle, /background:\s*rgba\(255, 252, 245, 0\.78\)/);
    assert.match(toggle, /border:\s*1px solid rgba\(139, 115, 85, 0\.28\)/);
    assert.match(toggle, /color:\s*#2c1f14/);
    assert.match(toggle, /pointer-events:\s*auto/);
    assert.doesNotMatch(toggle, /z-index/);
    assert.match(rule('.qr-desk-ornaments__toggle:hover'), /rgba\(255, 252, 245, 0\.92\)/);
    assert.match(rule('.qr-desk-ornaments'), /pointer-events:\s*none/);
    assert.match(source, /\.qr-desk-ornaments__slot\[hidden\][^{]*\{[^}]*display:\s*none/);
  });
});
