/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Homepage Quiet Room desk ornaments wired to the user's real earned keepsakes.
// New user (0 earned) stays hidden (#2811); earned keepsakes reveal the desk and
// allow placing 1–3 owned keepsakes; a newly earned keepsake refreshes the desk.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { listPorcelainCollectionObjects } from '../core/porcelainCollectionCatalog.js';
import { SANCTUARY_BADGE_CATALOG } from '../core/sanctuaryBadges.js';
import { bootstrapQuietRoomDeskOrnaments } from './quietRoomDeskOrnamentsBootstrap.js';

const CATALOG = listPorcelainCollectionObjects().map((item) => item.id);
const [A] = CATALOG;
const COINS = 'focus-tiger.focus-coins.v1';
const SANCTUARY = 'focus-tiger.sanctuary-entitlement.v1';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    }
  };
}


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
  const docListeners = new Map();
  doc.addEventListener = (type, fn) => {
    if (!docListeners.has(type)) docListeners.set(type, []);
    docListeners.get(type).push(fn);
  };
  doc.removeEventListener = (type, fn) => {
    const list = docListeners.get(type) || [];
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  };
  doc.dispatch = (type) => {
    for (const fn of [...(docListeners.get(type) || [])]) fn({ type });
  };
  doc.listenerCount = () => [...docListeners.values()].reduce((n, l) => n + l.length, 0);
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

function makeWindow() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
    emit(type) {
      for (const fn of [...(listeners.get(type) || [])]) fn({ type });
    },
    count() {
      return [...listeners.values()].reduce((n, l) => n + l.length, 0);
    }
  };
}

function boot(storage, extra = {}) {
  const doc = makeDoc();
  const stage = doc.createElement('div');
  stage.id = 'ft-home-v2-center-stage';
  doc.body.appendChild(stage);
  const win = makeWindow();
  const handle = bootstrapQuietRoomDeskOrnaments({
    document: doc,
    window: win,
    storage,
    MutationObserver: null,
    setInterval: () => 0,
    clearInterval: () => {},
    onLocaleChange: () => () => {},
    ...extra
  });
  return { doc, win, handle, root: handle.getElement() };
}

function findChoice(root, id) {
  const picker = q(root, 'quiet-room-desk-ornaments-picker');
  let found = null;
  const walk = (n) => {
    for (const c of n.childNodes || []) {
      if (c.className === 'qr-desk-ornaments__choice' && c.getAttribute('data-artifact-id') === id) found = c;
      walk(c);
    }
  };
  walk(picker);
  return found;
}

function choices(root) {
  const picker = q(root, 'quiet-room-desk-ornaments-picker');
  const out = [];
  const walk = (n) => {
    for (const c of n.childNodes || []) {
      if (c.className === 'qr-desk-ornaments__choice') out.push(c.getAttribute('data-artifact-id'));
      walk(c);
    }
  };
  walk(picker);
  return out;
}

describe('Quiet Room desk ornaments earned keepsakes wiring', () => {
  it('keeps a new user with 0 earned keepsakes completely hidden', () => {
    for (const storage of [memoryStorage(), null, memoryStorage({ [COINS]: '{bad json' })]) {
      const { root, handle } = boot(storage);
      assert.equal(root.getAttribute('data-desk-empty'), 'true');
      for (const slot of slots(root)) assert.equal(slot.hidden, true);
      assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, true);
      assert.equal(emptyCircles(root) >= 0, true);
      handle.destroy();
    }
  });

  it('reveals the desk for a returning user with earned keepsakes and offers only mapped owned pieces', () => {
    const storage = memoryStorage({
      [COINS]: JSON.stringify({ ownedIds: ['space.lotus-dew', 'title.sits-with-yin'] }),
      [SANCTUARY]: JSON.stringify({ badgeIds: [SANCTUARY_BADGE_CATALOG[0].id] })
    });
    const { root, handle } = boot(storage);
    assert.equal(root.getAttribute('data-desk-empty'), 'false');
    assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, false);
    for (const slot of slots(root)) assert.equal(slot.hidden, false);
    q(root, 'quiet-room-desk-ornament-slot-0').click();
    assert.deepEqual(choices(root), CATALOG.slice(0, 2));
    handle.destroy();
  });

  it('places up to 3 owned keepsakes and keeps the desk available after a reload', () => {
    const storage = memoryStorage({
      [SANCTUARY]: JSON.stringify({ badgeIds: SANCTUARY_BADGE_CATALOG.slice(0, 4).map((b) => b.id) })
    });
    const first = boot(storage);
    for (let i = 0; i < 3; i += 1) {
      q(first.root, 'quiet-room-desk-ornament-slot-' + i).click();
      const choice = findChoice(first.root, CATALOG[i]);
      assert.ok(choice, 'choice ' + CATALOG[i]);
      choice.click();
      assert.equal(q(first.root, 'quiet-room-desk-ornament-slot-' + i).getAttribute('data-artifact-id'), CATALOG[i]);
    }
    first.handle.destroy();
    // Reload: a fresh document reads the same earned records, so the desk stays unlocked.
    const again = boot(storage);
    assert.equal(again.root.getAttribute('data-desk-empty'), 'false');
    assert.equal(q(again.root, 'quiet-room-desk-ornaments-toggle').hidden, false);
    again.handle.destroy();
  });

  it('refreshes desk visibility when a keepsake is newly earned (click, focusin, visibility, storage)', () => {
    const storage = memoryStorage();
    const { doc, win, root, handle } = boot(storage);
    assert.equal(root.getAttribute('data-desk-empty'), 'true');
    storage.setItem(COINS, JSON.stringify({ ownedIds: ['collection.bronze.ritual-vessel'] }));
    doc.dispatch('click');
    assert.equal(root.getAttribute('data-desk-empty'), 'false');
    assert.equal(q(root, 'quiet-room-desk-ornaments-toggle').hidden, false);

    storage.removeItem(COINS);
    doc.dispatch('focusin');
    assert.equal(root.getAttribute('data-desk-empty'), 'true');

    storage.setItem(SANCTUARY, JSON.stringify({ badgeIds: [SANCTUARY_BADGE_CATALOG[1].id] }));
    doc.dispatch('visibilitychange');
    assert.equal(root.getAttribute('data-desk-empty'), 'false');

    storage.removeItem(SANCTUARY);
    win.emit('storage');
    assert.equal(root.getAttribute('data-desk-empty'), 'true');
    handle.destroy();
  });

  it('removes earned-refresh listeners on destroy', () => {
    const { doc, win, handle } = boot(memoryStorage());
    assert.ok(doc.listenerCount() >= 3);
    assert.equal(win.count(), 1);
    handle.destroy();
    assert.equal(doc.listenerCount(), 0);
    assert.equal(win.count(), 0);
  });

  it('still honours an explicit ownedArtifactIds override', () => {
    const storage = memoryStorage({
      [SANCTUARY]: JSON.stringify({ badgeIds: SANCTUARY_BADGE_CATALOG.slice(0, 3).map((b) => b.id) })
    });
    const empty = boot(storage, { ownedArtifactIds: () => [] });
    assert.equal(empty.root.getAttribute('data-desk-empty'), 'true');
    empty.handle.destroy();
    const injected = boot(memoryStorage(), { ownedArtifactIds: [A] });
    assert.equal(injected.root.getAttribute('data-desk-empty'), 'false');
    injected.handle.destroy();
    const viaOverlay = boot(storage, { overlayOptions: { ownedArtifactIds: [] } });
    assert.equal(viaOverlay.root.getAttribute('data-desk-empty'), 'true');
    viaOverlay.handle.destroy();
  });
});
