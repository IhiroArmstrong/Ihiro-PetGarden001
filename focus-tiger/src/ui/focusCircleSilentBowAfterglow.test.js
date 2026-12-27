/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T126-K2 · Focus Circle silent bow + afterglow. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  FOCUS_CIRCLE_STORAGE_KEY,
  FOCUS_CIRCLE_SCHEMA_VERSION
} from '../core/focusCircleMembership.js';
import {
  FOCUS_CIRCLE_SILENT_BOW_PHRASE_KEY,
  hasSentFocusCircleSilentBowThisSession,
  resetFocusCircleWitnessForTests,
  resetFocusCircleWitnessSessionPrompt,
  sendFocusCircleSilentBow,
  shouldOfferWitnessLeaveAfterRise
} from '../core/focusCircleWitness.js';
import { isWitnessLeavePhraseKey } from '../core/focusCircleWitnessPhrases.js';
import {
  clearFocusCirclePeerTracesCache,
  hasFocusCircleAfterglowToday,
  readFocusCirclePeerTracesCache,
  rememberFocusCirclePeerTracesCache
} from '../core/focusCirclePeerTraces.js';
import {
  FOCUS_CIRCLE_WITNESS_GLANCE_MS,
  FocusCircleWitnessChrome
} from './FocusCircleWitnessChrome.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(
    join(here, '..', 'locales', 'slices', 'focus-circle-silent-bow-afterglow.json'),
    'utf8'
  )
);
const chromeSrc = readFileSync(join(here, 'FocusCircleWitnessChrome.js'), 'utf8');
const leaveSrc = readFileSync(join(here, 'FocusCircleWitnessLeaveUI.js'), 'utf8');
const panelSrc = readFileSync(join(here, 'FocusCirclePanelUI.js'), 'utf8');

const MEMBERSHIP = {
  circleId: '11111111-1111-4111-8111-111111111111',
  memberId: '22222222-2222-4222-8222-222222222222',
  code: 'ABC234',
  memberCount: 4
};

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

function memberStorage() {
  return memoryStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP) });
}

describe('T126-K2 silent bow send + dedupe', () => {
  it('reuses an existing frozen leave phrase (client/cloud pool unchanged)', () => {
    assert.equal(isWitnessLeavePhraseKey(FOCUS_CIRCLE_SILENT_BOW_PHRASE_KEY), true);
  });

  it('sends the bow once through witness_leave; repeats are duplicates without a request', async () => {
    resetFocusCircleWitnessForTests();
    const storage = memberStorage();
    const calls = [];
    const postJson = async (_path, init) => {
      calls.push(JSON.parse(init.body));
      return {
        ok: true,
        schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
        traceId: 'bow-1'
      };
    };
    const opts = { storage, postJson, getBaseUrl: () => 'https://example.test' };
    const first = await sendFocusCircleSilentBow(opts);
    assert.equal(first.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].action, 'witness_leave');
    assert.equal(calls[0].phraseKey, FOCUS_CIRCLE_SILENT_BOW_PHRASE_KEY);
    assert.equal(hasSentFocusCircleSilentBowThisSession(), true);

    const second = await sendFocusCircleSilentBow(opts);
    assert.equal(second.duplicate, true);
    assert.equal(calls.length, 1);
    resetFocusCircleWitnessForTests();
  });

  it('double click while in flight sends only once', async () => {
    resetFocusCircleWitnessForTests();
    const storage = memberStorage();
    let calls = 0;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const postJson = async () => {
      calls += 1;
      await gate;
      return { ok: true, schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, traceId: 'bow-2' };
    };
    const opts = { storage, postJson, getBaseUrl: () => 'https://example.test' };
    const a = sendFocusCircleSilentBow(opts);
    const b = await sendFocusCircleSilentBow(opts);
    assert.equal(b.duplicate, true);
    release();
    assert.equal((await a).ok, true);
    assert.equal(calls, 1);
    resetFocusCircleWitnessForTests();
  });

  it('a bow sent this session suppresses the repeated Rise leave offer; a failed bow does not', async () => {
    resetFocusCircleWitnessForTests();
    const storage = memberStorage();
    const rise = { storage, cloudBaseUrl: 'https://example.test' };
    assert.equal(shouldOfferWitnessLeaveAfterRise(120, rise), true);

    const failed = await sendFocusCircleSilentBow({
      storage,
      getBaseUrl: () => 'https://example.test',
      postJson: async () => {
        throw new Error('network down');
      }
    });
    assert.equal(failed.ok, false);
    assert.equal(hasSentFocusCircleSilentBowThisSession(), false);
    assert.equal(shouldOfferWitnessLeaveAfterRise(120, rise), true);

    await sendFocusCircleSilentBow({
      storage,
      getBaseUrl: () => 'https://example.test',
      postJson: async () => ({
        ok: true,
        schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
        traceId: 'bow-3'
      })
    });
    assert.equal(shouldOfferWitnessLeaveAfterRise(120, rise), false);

    // Next sit resets the per-session prompt state.
    resetFocusCircleWitnessSessionPrompt();
    assert.equal(shouldOfferWitnessLeaveAfterRise(120, rise), true);
    resetFocusCircleWitnessForTests();
  });
});

describe('T126-K2 peer traces cache + afterglow', () => {
  it('keeps the last successful traces per circle in memory and expires after 24h', () => {
    clearFocusCirclePeerTracesCache();
    rememberFocusCirclePeerTracesCache(
      'circle-a',
      [
        { traceId: 't1', phraseKey: 'FOCUS_CIRCLE_WITNESS_LEAVE_1', authorMemberId: 'm1' }
      ],
      { nowMs: 1000 }
    );
    assert.equal(readFocusCirclePeerTracesCache('circle-a', { nowMs: 2000 }).length, 1);
    assert.equal(readFocusCirclePeerTracesCache('circle-b', { nowMs: 2000 }), null);
    assert.equal(
      readFocusCirclePeerTracesCache('circle-a', {
        nowMs: 1000 + 25 * 60 * 60 * 1000
      }),
      null
    );
    clearFocusCirclePeerTracesCache();
  });

  it('afterglow reads hereTodayOthers live first, then the persisted snapshot, read-only', () => {
    assert.equal(
      hasFocusCircleAfterglowToday({ getLiveHereTodayOthers: () => 1 }),
      true
    );
    assert.equal(
      hasFocusCircleAfterglowToday({
        getLiveHereTodayOthers: () => 0,
        readPersisted: () => ({ hereTodayOthers: 1 })
      }),
      false
    );
    assert.equal(
      hasFocusCircleAfterglowToday({
        getLiveHereTodayOthers: () => null,
        readPersisted: () => ({ hereTodayOthers: 1 })
      }),
      true
    );
    assert.equal(hasFocusCircleAfterglowToday({}), false);
  });

  it('panel falls back to cached traces with a calm (non-error) status and shows the afterglow note', () => {
    assert.match(panelSrc, /readFocusCirclePeerTracesCache/);
    assert.match(panelSrc, /rememberFocusCirclePeerTracesCache/);
    assert.match(panelSrc, /_showPeerTracesFromCacheOrEmpty/);
    assert.match(panelSrc, /focus-circle-peer-traces-afterglow/);
    assert.match(panelSrc, /FOCUS_CIRCLE_AFTERGLOW_WAS_HERE_TODAY/);
    assert.doesNotMatch(
      panelSrc,
      /_showPeerTracesStatus\(t\('FOCUS_CIRCLE_PEER_TRACES_LOAD_FAILED'\), true\)/
    );
  });
});

describe('T126-K2 copy + motion contracts', () => {
  it('slice has non-empty EN / ZH / JA for every key and no religious words in EN', () => {
    const keys = Object.keys(slice.en);
    assert.ok(keys.length >= 8);
    for (const locale of ['en', 'zh', 'ja']) {
      assert.deepEqual(Object.keys(slice[locale]).sort(), [...keys].sort());
      for (const key of keys) {
        assert.equal(typeof slice[locale][key], 'string');
        assert.ok(slice[locale][key].trim().length > 0, locale + ' ' + key);
      }
    }
    const religious = /\b(zen|buddh\w*|prayer|pray|temple|monk|dharma|sutra|sacred|holy)\b/i;
    for (const key of keys) assert.doesNotMatch(slice.en[key], religious);
    assert.doesNotMatch(JSON.stringify(slice), /\bbadges?\b|徽章|バッジ/i);
  });

  it('Rise offer uses the gentle optional echo copy without adding steps', () => {
    assert.match(leaveSrc, /FOCUS_CIRCLE_QUIET_ECHO_PROMPT/);
    assert.match(leaveSrc, /FOCUS_CIRCLE_QUIET_ECHO_SKIP_BTN/);
    assert.match(leaveSrc, /is-quiet-echo/);
  });

  it('witness glance lasts about 4s and is static under reduced motion', () => {
    assert.equal(FOCUS_CIRCLE_WITNESS_GLANCE_MS, 4000);
    assert.match(chromeSrc, /prefers-reduced-motion: reduce/);
    assert.match(chromeSrc, /focus-circle-silent-bow/);
    assert.doesNotMatch(chromeSrc, /innerHTML/);
    assert.doesNotMatch(chromeSrc, /localStorage\.setItem/);
  });
});

function makeFakeDom() {
  const byId = new Map();
  class FakeEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.id = '';
      this.className = '';
      this.hidden = false;
      this.disabled = false;
      this.textContent = '';
      this.dataset = {};
      this.attributes = new Map();
      this.children = [];
      this.parentNode = null;
      this.listeners = new Map();
      const set = new Set();
      this.classList = {
        toggle: (cls, force) => {
          const on = force === undefined ? !set.has(cls) : Boolean(force);
          if (on) set.add(cls);
          else set.delete(cls);
          return on;
        },
        contains: (cls) => set.has(cls),
        add: (cls) => set.add(cls),
        remove: (cls) => set.delete(cls)
      };
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'id') this.id = String(v);
    }
    getAttribute(k) {
      return this.attributes.get(k) ?? null;
    }
    removeAttribute(k) {
      this.attributes.delete(k);
    }
    addEventListener(type, fn) {
      this.listeners.set(type, fn);
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    }
    appendChild(n) {
      if (n.parentNode) n.parentNode.children = n.parentNode.children.filter((c) => c !== n);
      n.parentNode = this;
      this.children.push(n);
      if (n.id) byId.set(n.id, n);
      return n;
    }
    querySelector(sel) {
      const id = sel.startsWith('#') ? sel.slice(1) : null;
      const walk = (node) => {
        for (const c of node.children) {
          if (id && c.id === id) return c;
          const hit = walk(c);
          if (hit) return hit;
        }
        return null;
      };
      return walk(this);
    }
    remove() {
      if (this.parentNode) {
        this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      }
      this.parentNode = null;
    }
  }
  const head = new FakeEl('head');
  const doc = {
    head,
    createElement: (tag) => new FakeEl(tag),
    getElementById: (id) => byId.get(id) ?? null
  };
  return { doc, mountRoot: new FakeEl('div'), FakeEl };
}

describe('T126-K2 witness chrome glance', () => {
  it('shows a companion trace, fades it after ~4s, and does not replay the same trace', async () => {
    resetFocusCircleWitnessForTests();
    const prev = {
      doc: globalThis.document,
      loc: globalThis.location,
      add: globalThis.addEventListener,
      remove: globalThis.removeEventListener
    };
    const { doc, mountRoot, FakeEl } = makeFakeDom();
    globalThis.document = doc;
    globalThis.location = { search: '?cloudApi=https://cloud.test' };
    globalThis.addEventListener = () => {};
    globalThis.removeEventListener = () => {};
    try {
      const presence = new FakeEl('div');
      presence.id = 'focus-circle-presence';
      mountRoot.appendChild(presence);
      const storage = memberStorage();
      const chrome = new FocusCircleWitnessChrome(mountRoot, {
        storage,
        cloudBaseUrl: 'https://cloud.test'
      });
      assert.equal(chrome.bowWrap.parentNode, presence);
      assert.equal(chrome.bowWrap.hidden, false);

      chrome.setTrace({ traceId: 'trace-a', phraseKey: 'FOCUS_CIRCLE_WITNESS_LEAVE_1' });
      assert.equal(chrome.root.hidden, false);
      chrome.refresh();
      assert.equal(chrome.root.hidden, false, 'refresh keeps the glance running');

      await new Promise((resolve) => setTimeout(resolve, FOCUS_CIRCLE_WITNESS_GLANCE_MS + 60));
      assert.equal(chrome.root.hidden, true, 'trace fades after ~4s');

      chrome.setTrace({ traceId: 'trace-a', phraseKey: 'FOCUS_CIRCLE_WITNESS_LEAVE_1' });
      assert.equal(chrome.root.hidden, true, 'same trace is not replayed');

      chrome.setTrace({ traceId: 'trace-b', phraseKey: 'FOCUS_CIRCLE_WITNESS_LEAVE_2' });
      assert.equal(chrome.root.hidden, false, 'a new trace gets its own glance');
      chrome.destroy();
    } finally {
      globalThis.document = prev.doc;
      globalThis.location = prev.loc;
      globalThis.addEventListener = prev.add;
      globalThis.removeEventListener = prev.remove;
      resetFocusCircleWitnessForTests();
    }
  });
});
