/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { hacpText, hasHacpTextKey } from '../../core/hacp/hacpText.js';
import {
  MINDFUL_TRANSITIONS,
  getMindfulTransitionById,
  startMindfulTransition
} from '../../core/hacp/mindfulTransitionsCatalog.js';
import {
  COMPANION_RHYTHM_STORAGE_KEY,
  CompanionRhythmStore,
  resolveRhythmWindow,
  installCompanionRhythmListener
} from '../../core/hacp/companionRhythmStore.js';
import { DAILY_COMPLETION_STORAGE_KEY } from '../../core/DailyCompletionStore.js';
import { TRAY_TODAY_SAT_CHANGED_EVENT } from '../../core/trayTodaySatPolicy.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from '../../core/localStateKeys.js';
import { LOCAL_BACKUP_RESET_ONLY_KEYS } from '../../core/practiceBackup/localBackupStorageRegistry.js';
import { HOME_V2_SKELETON_RIGHT_ROWS } from '../homeLayoutV2DesignFreezeSkeleton.js';
import {
  activateHomeLayoutV2RightEntry,
  isHomeLayoutV2RightRowVisible
} from '../homeLayoutV2RightWire.js';
import {
  HACP_DRAWER_ID,
  HACP_DRAWER_RENDERED_EVENT,
  HACP_SLOT_DAILY_SELF_REFLECTION,
  HACP_SLOT_SHARED_WISDOM_EXPLORATION,
  HacpDrawerUI,
  hacpDrawerCss
} from './HacpDrawerUI.js';

const here = dirname(fileURLToPath(import.meta.url));

function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); }
  };
}

function makeFakeDom() {
  const listeners = new Map();
  const byId = new Map();

  class FakeEl {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.nodeType = 1;
      this.id = '';
      this.className = '';
      this.hidden = false;
      this.textContent = '';
      this.style = {};
      this.dataset = {};
      this.attributes = new Map();
      this.children = [];
      this.parentElement = null;
      this._listeners = new Map();
    }
    setAttribute(k, v) {
      const val = String(v);
      this.attributes.set(k, val);
      if (k === 'id') this.id = val;
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = val;
      }
    }
    getAttribute(k) {
      if (k === 'id') return this.id || null;
      if (this.attributes.has(k)) return this.attributes.get(k);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        return Object.prototype.hasOwnProperty.call(this.dataset, camel) ? this.dataset[camel] : null;
      }
      return null;
    }
    appendChild(child) {
      if (!child) return child;
      child.parentElement = this;
      this.children.push(child);
      if (child.id) byId.set(child.id, child);
      return child;
    }
    replaceChildren(...nodes) {
      this.children = [];
      for (const n of nodes) this.appendChild(n);
    }
    remove() {
      if (this.parentElement) {
        this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
        this.parentElement = null;
      }
      if (this.id && byId.get(this.id) === this) byId.delete(this.id);
    }
    addEventListener(type, fn) {
      const list = this._listeners.get(type) || [];
      list.push(fn);
      this._listeners.set(type, list);
    }
    click() {
      for (const fn of this._listeners.get('click') || []) fn({ preventDefault() {}, stopPropagation() {} });
    }
    get firstChild() {
      return this.children[0] || null;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const c of node.children) {
          if (matchesSimple(c, sel)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
  }

  function matchesSimple(el, sel) {
    if (sel.startsWith('#')) return el.id === sel.slice(1);
    if (sel.startsWith('.')) return el.className.split(/\s+/).includes(sel.slice(1));
    const attrMatch = sel.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
    if (attrMatch) {
      const [, attr, val] = attrMatch;
      const got = el.getAttribute(attr);
      return val === undefined ? got !== null : got === val;
    }
    return el.tagName.toLowerCase() === sel.toLowerCase();
  }

  const head = new FakeEl('head');
  const body = new FakeEl('body');
  const doc = {
    head,
    body,
    createElement: (tag) => new FakeEl(tag),
    getElementById: (id) => byId.get(id) || body.querySelector(`#${id}`) || head.querySelector(`#${id}`),
    querySelector: (sel) => body.querySelector(sel),
    querySelectorAll: (sel) => body.querySelectorAll(sel)
  };
  const win = {
    CustomEvent: globalThis.CustomEvent,
    addEventListener: (type, fn) => {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    removeEventListener: (type, fn) => {
      const list = listeners.get(type) || [];
      listeners.set(type, list.filter((x) => x !== fn));
    },
    dispatchEvent: (ev) => {
      for (const fn of listeners.get(ev.type) || []) fn(ev);
      return true;
    }
  };
  return { doc, win };
}

describe('T167-K1 right rail slot #1 replacement & standalone locale slice', () => {
  it('preserves 5-card right rail order with Slot #1 = HACP / Human-AI Co-Practice', () => {
    assert.equal(HOME_V2_SKELETON_RIGHT_ROWS.length, 5);
    assert.deepEqual(
      HOME_V2_SKELETON_RIGHT_ROWS.map((r) => r.proxy),
      ['hacp', 'confide', 'guided-meditation', 'my-practices', 'ground-exercise']
    );
    const slot1 = HOME_V2_SKELETON_RIGHT_ROWS[0];
    assert.equal(slot1.id, 'ft-home-v2-skeleton-right-sit-yin');
    assert.equal(slot1.badgeKey, 'HACP_ENTRY_BADGE');
    assert.equal(slot1.titleKey, 'HACP_ENTRY_TITLE');
    assert.equal(slot1.subKey, 'HACP_ENTRY_SUBTITLE');
    assert.equal(isHomeLayoutV2RightRowVisible('hacp'), true);
  });

  it('matches exact EN / ZH / JA brand naming in standalone slice', () => {
    assert.equal(hasHacpTextKey('HACP_ENTRY_TITLE'), true);
    assert.equal(hacpText('HACP_ENTRY_BADGE', 'en'), 'HACP');
    assert.equal(hacpText('HACP_ENTRY_TITLE', 'en'), 'Human-AI Co-Practice');
    assert.equal(hacpText('HACP_ENTRY_SUBTITLE', 'en'), 'A quiet companion for shared growth');
    assert.equal(hacpText('HACP_DRAWER_HEADER', 'en'), 'HACP · Human-AI Co-Practice');

    assert.equal(hacpText('HACP_ENTRY_BADGE', 'zh'), 'HACP');
    assert.equal(hacpText('HACP_ENTRY_TITLE', 'zh'), '人机共修');
    assert.equal(hacpText('HACP_ENTRY_SUBTITLE', 'zh'), '安静同行，共同成长');
    assert.equal(hacpText('HACP_DRAWER_HEADER', 'zh'), 'HACP · 人机共修');

    assert.equal(hacpText('HACP_ENTRY_BADGE', 'ja'), 'HACP');
    assert.equal(hacpText('HACP_ENTRY_TITLE', 'ja'), '人機共修');
    assert.equal(hacpText('HACP_ENTRY_SUBTITLE', 'ja'), '静かに寄り添い、ともに育つ');
    assert.equal(hacpText('HACP_DRAWER_HEADER', 'ja'), 'HACP · 人機共修');
  });
});

describe('T167-K1 HACP drawer 6 sub-menus & K2A slot extension contract', () => {
  it('renders 6 sub-menus, reserves both K2A slots, and dispatches ft:hacp-drawer-rendered with { root }', () => {
    const { doc, win } = makeFakeDom();
    const events = [];
    win.addEventListener(HACP_DRAWER_RENDERED_EVENT, (ev) => {
      events.push({
        root: ev.detail?.root,
        hasReflectionSlot: Boolean(ev.detail?.root?.querySelector(`[data-hacp-slot="${HACP_SLOT_DAILY_SELF_REFLECTION}"]`)),
        hasWisdomSlot: Boolean(ev.detail?.root?.querySelector(`[data-hacp-slot="${HACP_SLOT_SHARED_WISDOM_EXPLORATION}"]`))
      });
    });

    const storage = makeStorage();
    const rhythmStore = new CompanionRhythmStore({ storage, now: () => new Date(2027, 0, 2, 9, 0) });
    const actions = [];
    const ui = new HacpDrawerUI({
      doc,
      win,
      rhythmStore,
      getLocale: () => 'en',
      onOpenSitWithYin: () => actions.push('sit-with-yin'),
      onOpenThoughtDrop: () => actions.push('thought-drop'),
      onProxyMenu: (k) => actions.push(`proxy:${k}`),
      onOpenWisdomCards: () => actions.push('wisdom-cards')
    });

    assert.equal(ui.isHacpDrawerOpen(), false);
    ui.open();
    assert.equal(ui.isHacpDrawerOpen(), true);
    assert.equal(ui.root.id, HACP_DRAWER_ID);
    assert.equal(ui.root.getAttribute('role'), 'dialog');

    const sections = ui.root.querySelectorAll('.hacp-section');
    assert.equal(sections.length, 6);
    assert.deepEqual(
      sections.map((s) => s.dataset.hacpSection),
      [
        'daily-co-practice',
        'mindful-transitions',
        'emotional-awareness',
        'daily-self-reflection',
        'shared-practice-circle',
        'shared-wisdom-exploration'
      ]
    );

    assert.equal(events.length, 1);
    assert.equal(events[0].root, ui.root);
    assert.equal(events[0].hasReflectionSlot, true);
    assert.equal(events[0].hasWisdomSlot, true);

    // Click Sit with Yin (sub-menu #1) and Sit with a question (sub-menu #6)
    ui.root.querySelector('[data-testid="hacp-action-sit-with-yin"]').click();
    assert.equal(ui.isHacpDrawerOpen(), false);
    assert.deepEqual(actions, ['sit-with-yin']);

    ui.open();
    ui.root.querySelector('[data-testid="hacp-action-sit-with-question"]').click();
    assert.deepEqual(actions, ['sit-with-yin', 'proxy:contemplative-inquiry']);

    ui.destroy();
    assert.equal(doc.getElementById(HACP_DRAWER_ID), null);
  });

  it('uses absolute positioning only (never fixed) and warm ochre-gold primary button styling', () => {
    const css = hacpDrawerCss();
    const cssFile = readFileSync(join(here, '../../styles/t167-k1-hacp-drawer.css'), 'utf8');
    assert.doesNotMatch(css, /position\s*:\s*fixed/i);
    assert.doesNotMatch(cssFile, /position\s*:\s*fixed/i);
    assert.match(css, /rgb\(165, 130, 46\)/);
    assert.doesNotMatch(css, /#2c1f14/i);
  });
});

describe('T167-K1 Mindful Transitions (3 one-click micro-transitions)', () => {
  it('exposes Before Focus (120s), Between Tasks (60s), End of Day (180s) and starts short breathing engine', () => {
    assert.deepEqual(
      MINDFUL_TRANSITIONS.map((t) => [t.id, t.durationSeconds, t.durationMinutes]),
      [
        ['before-focus', 120, 2],
        ['between-tasks', 60, 1],
        ['end-of-day', 180, 3]
      ]
    );
    assert.equal(getMindfulTransitionById('between-tasks')?.durationSeconds, 60);

    const started = [];
    let closed = 0;
    const win = {
      __microRitualUI: {
        startBreath: (ms, opts) => started.push({ ms, opts })
      }
    };

    const r1 = startMindfulTransition('before-focus', { win, onBeforeStart: () => { closed += 1; } });
    const r2 = startMindfulTransition('between-tasks', { win, onBeforeStart: () => { closed += 1; } });
    const r3 = startMindfulTransition('end-of-day', { win, onBeforeStart: () => { closed += 1; } });

    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r3.ok, true);
    assert.equal(closed, 3);
    assert.deepEqual(started.map((s) => s.ms), [120000, 60000, 180000]);
    assert.equal(started.every((s) => s.opts.skipClarityBefore === true), true);
  });
});

describe('T167-K1 Companion Rhythm (purely local, zero-pressure suggestion)', () => {
  it('is registered in localStateKeys and LOCAL_BACKUP_RESET_ONLY_KEYS', () => {
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(COMPANION_RHYTHM_STORAGE_KEY));
    assert.ok(LOCAL_BACKUP_RESET_ONLY_KEYS.includes(COMPANION_RHYTHM_STORAGE_KEY));
  });

  it('shows 1-line suggestion only in matching window, hides in other windows, and supports one-click dismiss', () => {
    const storage = makeStorage();
    let current = new Date(2027, 0, 2, 9, 15); // morning
    const store = new CompanionRhythmStore({ storage, now: () => current });

    assert.equal(resolveRhythmWindow(current), 'morning');
    assert.equal(store.getSuggestion(current), null, 'needs >= 2 sessions');

    store.recordPractice({ completedAt: new Date(2027, 0, 1, 8, 45).getTime(), durationMinutes: 5 });
    assert.equal(store.getSuggestion(current), null, 'still < 2 sessions');

    store.recordPractice({ completedAt: new Date(2027, 0, 2, 9, 0).getTime(), durationMinutes: 5 });
    const s = store.getSuggestion(current);
    assert.ok(s);
    assert.equal(s.window, 'morning');
    assert.equal(s.durationMinutes, 5);

    // Non-matching window (evening) -> hidden
    const evening = new Date(2027, 0, 2, 20, 0);
    assert.equal(store.getSuggestion(evening), null);

    // Render inside HacpDrawerUI & test one-click dismiss
    const { doc, win } = makeFakeDom();
    const ui = new HacpDrawerUI({ doc, win, rhythmStore: store, now: () => current, getLocale: () => 'en' });
    ui.open();
    const line = ui.root.querySelector('[data-testid="hacp-companion-rhythm-line"]');
    assert.equal(line?.textContent, 'You usually take a quiet 5 minutes around now.');
    // Zero streak / score / nagging copy
    assert.doesNotMatch(line.textContent, /streak|score|points|missed|overdue|!/i);

    ui.root.querySelector('[data-testid="hacp-companion-rhythm-dismiss"]').click();
    assert.equal(ui.root.querySelector('[data-testid="hacp-companion-rhythm-banner"]'), null);
    assert.equal(store.getSuggestion(current), null);
    ui.destroy();
  });

  it('syncs automatically when DailyCompletionStore broadcasts TRAY_TODAY_SAT_CHANGED_EVENT', () => {
    const storage = makeStorage();
    const store = new CompanionRhythmStore({ storage });
    const target = new EventTarget();
    const unsub = installCompanionRhythmListener({ target, store });

    storage.setItem(
      DAILY_COMPLETION_STORAGE_KEY,
      JSON.stringify({
        dateKey: '2027-01-02',
        sessions: [
          { completedAt: new Date(2027, 0, 2, 15, 10).getTime(), durationMinutes: 10 },
          { completedAt: new Date(2027, 0, 2, 15, 30).getTime(), durationMinutes: 10 }
        ]
      })
    );
    target.dispatchEvent(new Event(TRAY_TODAY_SAT_CHANGED_EVENT));

    const suggestion = store.getSuggestion(new Date(2027, 0, 2, 16, 0));
    assert.ok(suggestion);
    assert.equal(suggestion.window, 'afternoon');
    assert.equal(suggestion.durationMinutes, 10);
    unsub();
  });
});

describe('T167-K1 right-rail activation opens HACP drawer without touching main.js', () => {
  const prevDoc = globalThis.document;
  afterEach(() => {
    globalThis.document = prevDoc;
  });

  it('activateHomeLayoutV2RightEntry("hacp") toggles the shared HACP drawer', () => {
    const { doc } = makeFakeDom();
    globalThis.document = doc;
    activateHomeLayoutV2RightEntry('hacp');
    const panel = doc.getElementById(HACP_DRAWER_ID);
    assert.ok(panel);
    assert.equal(panel.hidden, false);
    activateHomeLayoutV2RightEntry('hacp');
    assert.equal(panel.hidden, true);
  });
});
