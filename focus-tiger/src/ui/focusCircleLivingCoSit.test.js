/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FOCUS_CIRCLE_STORAGE_KEY } from '../core/focusCircleMembership.js';
import {
  FOCUS_CIRCLE_SITTING_EVENT,
  resetFocusCirclePresenceForTests,
  setFocusCirclePresenceContributing,
  writePersistedFocusCirclePresenceSnapshot
} from '../core/focusCirclePresence.js';
import { hideFocusCircleMemberLocally } from '../core/focusCircleIdentity.js';
import { FocusCirclePresenceChrome } from './FocusCirclePresenceChrome.js';

const here = dirname(fileURLToPath(import.meta.url));
const chromeSrc = readFileSync(join(here, 'FocusCirclePresenceChrome.js'), 'utf8');
const sliceData = JSON.parse(
  readFileSync(
    join(here, '..', 'locales', 'slices', 'focus-circle-co-sit-resilience.json'),
    'utf8'
  )
);

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function makeFakeDom() {
  const styles = new Map();
  class FakeEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.id = '';
      this.className = '';
      this.hidden = false;
      this.textContent = '';
      this.dataset = {};
      this.attributes = new Map();
      this.children = [];
      this.classList = {
        _set: new Set(),
        toggle: (cls, force) => {
          const on = force === undefined ? !this.classList._set.has(cls) : Boolean(force);
          if (on) this.classList._set.add(cls);
          else this.classList._set.delete(cls);
          return on;
        },
        contains: (cls) => this.classList._set.has(cls),
        add: (cls) => this.classList._set.add(cls),
        remove: (cls) => this.classList._set.delete(cls)
      };
    }
    get childElementCount() {
      return this.children.length;
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
    }
    getAttribute(k) {
      return this.attributes.get(k) ?? null;
    }
    removeAttribute(k) {
      this.attributes.delete(k);
    }
    append(...nodes) {
      for (const n of nodes) this.children.push(n);
    }
    appendChild(n) {
      this.children.push(n);
      if (n.id) styles.set(n.id, n);
      return n;
    }
    replaceChildren(...nodes) {
      this.children = [...nodes];
    }
    remove() {}
  }
  const head = new FakeEl('head');
  const doc = {
    head,
    createElement: (tag) => new FakeEl(tag),
    createElementNS: (_ns, tag) => new FakeEl(tag),
    getElementById: (id) => styles.get(id) ?? null
  };
  return { doc, mountRoot: new FakeEl('div') };
}

const MEMBERSHIP = {
  circleId: '11111111-1111-4111-8111-111111111111',
  memberId: '22222222-2222-4222-8222-222222222222',
  code: 'ABC234',
  memberCount: 4
};

describe('T126-K1 FocusCirclePresenceChrome living co-sit micro-seat', () => {
  it('renders 0 / 1 / multiple companions, falls back to A companion, and stays softly visible while sitting', () => {
    resetFocusCirclePresenceForTests();
    const prevDoc = globalThis.document;
    const prevLoc = globalThis.location;
    const listeners = new Map();
    const prevAdd = globalThis.addEventListener;
    const prevRemove = globalThis.removeEventListener;
    const prevDispatch = globalThis.dispatchEvent;

    const { doc, mountRoot } = makeFakeDom();
    globalThis.document = doc;
    globalThis.location = { search: '?cloudApi=https://cloud.test' };
    globalThis.addEventListener = (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    };
    globalThis.removeEventListener = (type, fn) => {
      listeners.get(type)?.delete(fn);
    };
    globalThis.dispatchEvent = (ev) => {
      for (const fn of listeners.get(ev.type) ?? []) fn(ev);
      return true;
    };

    try {
      const storage = memoryStorage({
        [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
      });
      // Hide peer-hidden locally to verify privacy fallback
      hideFocusCircleMemberLocally(storage, MEMBERSHIP.circleId, 'peer-hidden');

      const chrome = new FocusCirclePresenceChrome(mountRoot, { storage, cloudBaseUrl: 'https://cloud.test' });

      // 0 companions -> hidden
      assert.equal(chrome.root.hidden, true);

      // 1 companion with missing nickname -> fallback "A companion"
      globalThis.dispatchEvent({
        type: FOCUS_CIRCLE_SITTING_EVENT,
        detail: {
          sittingOthers: 1,
          hereTodayOthers: 0,
          sittingPeers: [{ memberId: 'peer-anon' }],
          connectionState: 'live'
        }
      });
      assert.equal(chrome.root.hidden, false);
      assert.equal(chrome.seats.children.length, 1);
      assert.equal(chrome.seats.children[0].children[1].textContent, 'A companion');
      assert.equal(chrome.root.dataset.coSitting, 'false');

      // User starts sitting (focusing + contributing) -> co-sit subtle glow stays visible!
      setFocusCirclePresenceContributing(true);
      chrome.setFocusing(true);
      assert.equal(chrome.root.hidden, false);
      assert.equal(chrome.root.classList.contains('is-co-sitting'), true);
      assert.equal(chrome.root.dataset.coSitting, 'true');
      assert.match(chrome.caption.textContent, /Sitting alongside 1 companion/);

      // Multiple companions (including named + hidden + anonymous)
      globalThis.dispatchEvent({
        type: FOCUS_CIRCLE_SITTING_EVENT,
        detail: {
          sittingOthers: 3,
          hereTodayOthers: 0,
          sittingPeers: [
            { memberId: 'peer-1', nickname: 'Mina', badgeKey: 'yin' },
            { memberId: 'peer-hidden', nickname: 'SecretName' },
            { memberId: 'peer-3' }
          ],
          connectionState: 'live'
        }
      });
      assert.equal(chrome.seats.children.length, 3);
      assert.equal(chrome.seats.children[0].children[1].textContent, 'Mina');
      assert.equal(chrome.seats.children[1].children[1].textContent, 'A companion');
      assert.equal(chrome.seats.children[2].children[1].textContent, 'A companion');
      assert.match(chrome.caption.textContent, /Sitting alongside 3 companions/);

      // Weak network while having snapshot -> keeps seats visible + shows gentle reconnecting note
      globalThis.dispatchEvent({
        type: FOCUS_CIRCLE_SITTING_EVENT,
        detail: {
          sittingOthers: 3,
          hereTodayOthers: 0,
          sittingPeers: [{ memberId: 'peer-1', nickname: 'Mina' }],
          connectionState: 'reconnecting'
        }
      });
      assert.equal(chrome.root.hidden, false);
      assert.equal(chrome.statusNote.hidden, false);
      assert.equal(chrome.statusNote.textContent, 'Reconnecting quietly…');

      chrome.destroy();
    } finally {
      globalThis.document = prevDoc;
      globalThis.location = prevLoc;
      globalThis.addEventListener = prevAdd;
      globalThis.removeEventListener = prevRemove;
      globalThis.dispatchEvent = prevDispatch;
      resetFocusCirclePresenceForTests();
    }
  });

  it('shows gentle empty reconnecting state when offline with no cached snapshot, and hydrates persisted snapshot on boot', () => {
    resetFocusCirclePresenceForTests();
    const prevDoc = globalThis.document;
    const prevLoc = globalThis.location;
    const listeners = new Map();
    const prevAdd = globalThis.addEventListener;
    const prevRemove = globalThis.removeEventListener;
    const prevDispatch = globalThis.dispatchEvent;

    const { doc, mountRoot } = makeFakeDom();
    globalThis.document = doc;
    globalThis.location = { search: '?cloudApi=https://cloud.test' };
    globalThis.addEventListener = (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    };
    globalThis.removeEventListener = (type, fn) => {
      listeners.get(type)?.delete(fn);
    };
    globalThis.dispatchEvent = (ev) => {
      for (const fn of listeners.get(ev.type) ?? []) fn(ev);
      return true;
    };

    try {
      // Case A: no cached snapshot + reconnecting -> gentle empty state
      const emptyStorage = memoryStorage({
        [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
      });
      const chromeA = new FocusCirclePresenceChrome(mountRoot, { storage: emptyStorage, cloudBaseUrl: 'https://cloud.test' });
      globalThis.dispatchEvent({
        type: FOCUS_CIRCLE_SITTING_EVENT,
        detail: {
          sittingOthers: null,
          hereTodayOthers: null,
          sittingPeers: [],
          connectionState: 'reconnecting'
        }
      });
      assert.equal(chromeA.root.hidden, false);
      assert.equal(chromeA.root.classList.contains('is-reconnecting-empty'), true);
      assert.equal(chromeA.statusNote.hidden, false);
      assert.match(chromeA.statusNote.textContent, /Reconnecting quietly/);
      assert.doesNotMatch(chromeA.statusNote.textContent, /Could not load/i);
      chromeA.destroy();

      // Case B: persisted snapshot exists -> hydrated immediately on mount
      const seededStorage = memoryStorage({
        [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
      });
      writePersistedFocusCirclePresenceSnapshot(seededStorage, {
        sittingOthers: 1,
        hereTodayOthers: 0,
        sittingPeers: [{ memberId: 'peer-1', nickname: 'Hana' }],
        nowMs: Date.now()
      });
      const chromeB = new FocusCirclePresenceChrome(mountRoot, { storage: seededStorage, cloudBaseUrl: 'https://cloud.test' });
      assert.equal(chromeB.root.hidden, false);
      assert.equal(chromeB.seats.children[0].children[1].textContent, 'Hana');
      chromeB.destroy();
    } finally {
      globalThis.document = prevDoc;
      globalThis.location = prevLoc;
      globalThis.addEventListener = prevAdd;
      globalThis.removeEventListener = prevRemove;
      globalThis.dispatchEvent = prevDispatch;
      resetFocusCirclePresenceForTests();
    }
  });

  it('disables breathing glow & transitions under prefers-reduced-motion: reduce', () => {
    assert.match(chromeSrc, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    assert.match(chromeSrc, /animation:\s*none\s*!important/);
    assert.match(chromeSrc, /transition:\s*none\s*!important/);
  });

  it('replaces harsh peer traces load error with gentle trilingual copy and no religious terms in EN', () => {
    for (const loc of ['en', 'zh', 'ja']) {
      assert.ok(sliceData[loc].FOCUS_CIRCLE_PEER_TRACES_LOAD_FAILED);
      assert.ok(sliceData[loc].FOCUS_CIRCLE_RECONNECTING_QUIETLY);
      assert.ok(sliceData[loc].FOCUS_CIRCLE_CO_SIT_ONE);
      assert.ok(sliceData[loc].FOCUS_CIRCLE_CO_SIT_MANY);
    }
    assert.doesNotMatch(
      sliceData.en.FOCUS_CIRCLE_PEER_TRACES_LOAD_FAILED,
      /Could not load/i
    );
    const enAll = Object.values(sliceData.en).join(' ');
    assert.doesNotMatch(enAll, /(zen|buddh|dharma|sutra|karma|nirvana|sangha|temple|monk)/i);
  });
});
