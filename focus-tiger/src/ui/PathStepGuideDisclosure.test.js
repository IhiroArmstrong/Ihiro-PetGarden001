/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setLocale } from '../locales/i18n.js';
import {
  COLD_START_GOAL_D5_CHOICE,
  buildColdStartGoalPrimaryChoices,
  getColdStartGoalSecondaryMenu
} from '../core/coldStartGoalGate.js';
import {
  COLD_START_FLOW_MENU_GUIDE_SLICE,
  tColdStartFlowCopy
} from './coldStartFlowMenuCopy.js';
import {
  PATH_STEP_GUIDE_CATALOG,
  PathStepGuideDisclosure,
  clearMountedPathStepGuide,
  getPathStepGuideDefinition,
  mountPathStepGuideForSecondaryItem,
  resolvePathStepGuideMountHost
} from './PathStepGuideDisclosure.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function makeFakeEl(tag = 'div', id = '') {
  const listeners = new Map();
  const attrs = new Map();
  const el = {
    tagName: tag.toUpperCase(),
    id,
    type: '',
    hidden: false,
    textContent: '',
    className: '',
    dataset: {},
    children: [],
    parentNode: null,
    set innerHTML(val) {
      if (val === '') this.children = [];
    },
    appendChild(node) {
      node.parentNode = this;
      this.children.push(node);
      return node;
    },
    remove() {
      if (!this.parentNode) return;
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    addEventListener(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
    },
    click() {
      for (const fn of listeners.get('click') || []) fn({ target: this });
    },
    querySelector(sel) {
      if (sel === '[data-testid="path-step-guide"]') {
        return this.children.find((c) => c.dataset?.testid === 'path-step-guide') || null;
      }
      return null;
    }
  };
  return el;
}

function makeFakeDoc(hostIds = []) {
  const head = makeFakeEl('head');
  const byId = new Map();
  for (const id of hostIds) {
    byId.set(id, makeFakeEl('div', id));
  }
  return {
    head,
    createElement(tag) {
      return makeFakeEl(tag);
    },
    getElementById(id) {
      return byId.get(id) || null;
    }
  };
}

describe('D1–D4 flow-oriented secondary menus & copy guard', () => {
  it('exposes exact item counts (D1=4, D2=5, D3=5, D4=5), D5 flow menu has 4 items, browse direct, and excludes D7', () => {
    const primaryElectron = buildColdStartGoalPrimaryChoices({ isElectron: true, d5Unlocked: false });
    assert.deepEqual(primaryElectron, ['study-work', 'breath', 'mindfulness', 'confide', 'browse']);
    assert.equal(primaryElectron.includes('help'), false);
    assert.equal(primaryElectron.includes('support'), false);
    assert.equal(getColdStartGoalSecondaryMenu('browse', { isElectron: true }), null);

    const d1Desktop = getColdStartGoalSecondaryMenu('study-work', { isElectron: true });
    assert.equal(d1Desktop?.items.length, 4);
    assert.equal(d1Desktop?.items[0].id, 'd1-full-sit');
    assert.equal(d1Desktop?.items[0].primary, true);
    assert.equal(d1Desktop?.items[3].id, 'd1-desktop-shortcuts');
    assert.equal(d1Desktop?.items[3].electronOnly, true);

    const d1Web = getColdStartGoalSecondaryMenu('study-work', { isElectron: false });
    assert.equal(d1Web?.items.length, 3);

    const d2 = getColdStartGoalSecondaryMenu('breath', { isElectron: true });
    assert.equal(d2?.layout, 'equal');
    assert.equal(d2?.items.length, 5);

    const d3 = getColdStartGoalSecondaryMenu('mindfulness', { isElectron: true });
    assert.equal(d3?.layout, 'equal');
    assert.equal(d3?.items.length, 5);

    const d4Desktop = getColdStartGoalSecondaryMenu('confide', { isElectron: true });
    assert.equal(d4Desktop?.layout, 'primary-plus-secondary');
    assert.equal(d4Desktop?.items.length, 5);
    assert.equal(d4Desktop?.items[0].id, 'd4-thought-drop');
    assert.equal(d4Desktop?.items[0].primary, true);
    assert.equal(getColdStartGoalSecondaryMenu('confide', { isElectron: false }), null);

    // D5 flow-oriented menu (4 flows, equal weight, available on Web and desktop)
    for (const isElectron of [true, false]) {
      const d5 = getColdStartGoalSecondaryMenu(COLD_START_GOAL_D5_CHOICE, { isElectron });
      assert.equal(d5?.layout, 'equal');
      assert.deepEqual(
        d5?.items.map((item) => item.id),
        ['d5-marks-and-lotus', 'd5-seven-day-paper', 'd5-log-elsewhere', 'd5-five-themes']
      );
      assert.ok(d5?.items.every((item) => item.primary === false && Boolean(item.subtitleKey)));
    }
  });

  it('slice has zero UJ IDs, full EN/ZH/JA parity, and pure Japanese copy in JA', () => {
    const enKeys = Object.keys(COLD_START_FLOW_MENU_GUIDE_SLICE.en).sort();
    assert.deepEqual(Object.keys(COLD_START_FLOW_MENU_GUIDE_SLICE.zh).sort(), enKeys);
    assert.deepEqual(Object.keys(COLD_START_FLOW_MENU_GUIDE_SLICE.ja).sort(), enKeys);

    for (const locale of ['en', 'zh', 'ja']) {
      for (const key of enKeys) {
        const val = COLD_START_FLOW_MENU_GUIDE_SLICE[locale][key];
        assert.equal(typeof val, 'string');
        assert.ok(val.trim().length > 0, `empty ${locale}.${key}`);
        assert.doesNotMatch(val, /\bUJ[-_\s]?\d+/i, `UJ id leaked into ${locale}.${key}: ${val}`);
      }
    }

    for (const key of enKeys) {
      const jaVal = COLD_START_FLOW_MENU_GUIDE_SLICE.ja[key];
      assert.doesNotMatch(jaVal, /[A-Za-z]/, `Latin text leaked into ja.${key}: ${jaVal}`);
    }
  });
});

describe('PathStepGuideDisclosure (shared optional 3–5 step guide)', () => {
  it('covers every D1–D5 secondary menu item with 3–5 steps', () => {
    const d1ToD4Ids = [];
    for (const dir of ['study-work', 'breath', 'mindfulness', 'confide']) {
      const menu = getColdStartGoalSecondaryMenu(dir, { isElectron: true });
      for (const item of menu.items) d1ToD4Ids.push(item.id);
    }
    assert.equal(d1ToD4Ids.length, 19);

    for (const id of d1ToD4Ids) {
      const def = getPathStepGuideDefinition(id);
      assert.ok(def, `missing step guide for ${id}`);
      assert.ok(def.stepKeys.length >= 3 && def.stepKeys.length <= 5, `${id} must have 3–5 steps`);
      assert.ok(def.targetIds.length >= 1, `${id} must declare landing targetIds`);
    }

    const d5 = getColdStartGoalSecondaryMenu(COLD_START_GOAL_D5_CHOICE, { isElectron: true });
    for (const item of d5.items) {
      const def = getPathStepGuideDefinition(item.id);
      assert.ok(def, `missing step guide for ${item.id}`);
      assert.equal(def.direction, COLD_START_GOAL_D5_CHOICE);
      assert.ok(def.stepKeys.length >= 3 && def.stepKeys.length <= 5, `${item.id} must have 3–5 steps`);
      assert.ok(def.targetIds.length >= 1, `${item.id} must declare landing targetIds`);
      for (const key of [...def.stepKeys, item.labelKey, item.subtitleKey]) {
        for (const locale of ['en', 'zh', 'ja']) {
          const val = COLD_START_FLOW_MENU_GUIDE_SLICE[locale][key];
          assert.equal(typeof val, 'string', `${locale}.${key}`);
          assert.doesNotMatch(val, /\bUJ[-_\s]?\d+/i);
        }
      }
    }

    assert.equal(Object.keys(PATH_STEP_GUIDE_CATALOG).length, 23);
    // Retired feature-point D5 ids have no guide on the live card.
    assert.equal(getPathStepGuideDefinition('d5-journey-explain'), null);
    assert.equal(getPathStepGuideDefinition('unknown'), null);
  });

  it('starts collapsed by default, never auto-opens, and toggles 3–5 steps cleanly', () => {
    setLocale('en');
    const doc = makeFakeDoc(['companion-mode-picker']);
    const host = doc.getElementById('companion-mode-picker');
    const guide = new PathStepGuideDisclosure(host, { itemId: 'd1-full-sit', doc });

    assert.equal(guide.isExpanded(), false);
    assert.equal(guide.root.dataset.expanded, 'false');
    assert.equal(guide.toggleBtn.getAttribute('aria-expanded'), 'false');
    assert.equal(guide.listEl.hidden, true);
    assert.equal(guide.listEl.children.length, 3);
    assert.match(guide.toggleBtn.textContent, /See the steps along this path/);

    // Expand on click
    guide.toggleBtn.click();
    assert.equal(guide.isExpanded(), true);
    assert.equal(guide.root.dataset.expanded, 'true');
    assert.equal(guide.toggleBtn.getAttribute('aria-expanded'), 'true');
    assert.equal(guide.listEl.hidden, false);
    assert.match(guide.toggleBtn.textContent, /Hide steps/);

    // Collapse on second click
    guide.toggleBtn.click();
    assert.equal(guide.isExpanded(), false);
    assert.equal(guide.toggleBtn.getAttribute('aria-expanded'), 'false');
    assert.equal(guide.listEl.hidden, true);

    // Live locale switch updates copy cleanly (ready locales en/ja; zh verified via explicit lookup)
    assert.equal(tColdStartFlowCopy('PATH_STEP_GUIDE_TOGGLE_OPEN', 'zh'), '看看这条路会经过哪几步');
    setLocale('ja');
    assert.match(guide.toggleBtn.textContent, /この道の流れを見る/);
    assert.equal(guide.listEl.children[0].textContent, tColdStartFlowCopy('PATH_STEP_GUIDE_D1_FULL_SIT_1', 'ja'));

    setLocale('en');
    guide.destroy();
    assert.equal(host.children.length, 0);
  });

  it('mountPathStepGuideForSecondaryItem mounts inline on landing surface and replaces prior guide', () => {
    setLocale('en');
    const doc = makeFakeDoc(['ground-exercise-choice', 'confide-to-yin-card']);
    const first = mountPathStepGuideForSecondaryItem('d2-grounding', { doc });
    assert.ok(first);
    assert.equal(first.isExpanded(), false);
    assert.equal(doc.getElementById('ground-exercise-choice').children.length, 1);

    const second = mountPathStepGuideForSecondaryItem('d4-thought-drop', { doc });
    assert.ok(second);
    assert.equal(second.isExpanded(), false);
    assert.equal(doc.getElementById('ground-exercise-choice').children.length, 0);
    assert.equal(doc.getElementById('confide-to-yin-card').children.length, 1);

    clearMountedPathStepGuide();
    assert.equal(doc.getElementById('confide-to-yin-card').children.length, 0);
  });
});

/** Minimal element tree with class-selector lookup, for the sit dock. */
function makeTreeEl(tag = 'div', id = '') {
  const el = makeFakeEl(tag, id);
  el.hidden = false;
  el.classList = {
    contains(cls) {
      return String(el.className || '').split(/\s+/).includes(cls);
    }
  };
  el.querySelector = (sel) => {
    const stack = [...el.children];
    while (stack.length) {
      const node = stack.shift();
      if (sel === '[data-testid="path-step-guide"]' && node.dataset?.testid === 'path-step-guide') return node;
      if (sel.startsWith('.') && node.classList?.contains(sel.slice(1))) return node;
      stack.push(...(node.children || []));
    }
    return null;
  };
  el.querySelectorAll = (sel) => {
    const out = [];
    const stack = [...el.children];
    while (stack.length) {
      const node = stack.shift();
      if (sel === '[data-testid="path-step-guide"]' && node.dataset?.testid === 'path-step-guide') out.push(node);
      stack.push(...(node.children || []));
    }
    return out;
  };
  return el;
}

function makeSitDockDoc() {
  const head = makeTreeEl('head');
  const dock = makeTreeEl('div', 'session-start-dock');
  dock.className = 'session-start-dock';
  const panel = makeTreeEl('div');
  panel.className = 'session-start-dock__panel';
  const hint = makeTreeEl('button');
  hint.className = 'session-start-dock__hint';
  dock.appendChild(panel);
  dock.appendChild(hint);
  const duration = makeTreeEl('div', 'focus-duration-picker');
  return {
    head,
    dock,
    panel,
    duration,
    createElement(tag) {
      return makeTreeEl(tag);
    },
    getElementById(id) {
      if (id === 'session-start-dock') return dock;
      if (id === 'focus-duration-picker') return duration;
      return null;
    }
  };
}

describe('d1-full-sit step guide mounts inside the sit chooser panel', () => {
  it('targets #session-start-dock and mounts inside .session-start-dock__panel, not the dock wrapper', () => {
    setLocale('en');
    clearMountedPathStepGuide();
    const def = getPathStepGuideDefinition('d1-full-sit');
    assert.deepEqual([...def.targetIds], ['session-start-dock']);
    assert.equal(def.targetIds.includes('companion-mode-picker'), false);

    const doc = makeSitDockDoc();
    assert.equal(resolvePathStepGuideMountHost(doc.dock), doc.panel);

    const guide = mountPathStepGuideForSecondaryItem('d1-full-sit', { doc });
    assert.ok(guide, 'guide should find the sit dock');
    assert.equal(guide.root.parentNode, doc.panel);
    assert.equal(doc.panel.children.length, 1);
    assert.equal(doc.dock.children.includes(guide.root), false);
    assert.equal(doc.duration.children.length, 0);
    assert.equal(guide.isExpanded(), false);

    guide.toggleBtn.click();
    assert.equal(guide.isExpanded(), true);
    assert.equal(guide.listEl.hidden, false);
    guide.toggleBtn.click();
    assert.equal(guide.isExpanded(), false);
    assert.equal(guide.listEl.hidden, true);

    // Closing the chooser hides the panel; the guide stays inside it (hidden with it).
    doc.panel.hidden = true;
    assert.equal(guide.root.parentNode, doc.panel);

    clearMountedPathStepGuide();
    assert.equal(doc.panel.children.length, 0);
    assert.equal(doc.dock.querySelectorAll('[data-testid="path-step-guide"]').length, 0);
  });

  it('falls back to the dock itself when the panel is absent, and replaces a prior guide cleanly', () => {
    setLocale('en');
    clearMountedPathStepGuide();
    const doc = makeSitDockDoc();
    doc.dock.children = doc.dock.children.filter((c) => c !== doc.panel);
    const guide = mountPathStepGuideForSecondaryItem('d1-full-sit', { doc });
    assert.ok(guide);
    assert.equal(guide.root.parentNode, doc.dock);
    clearMountedPathStepGuide();
    assert.equal(doc.dock.querySelectorAll('[data-testid="path-step-guide"]').length, 0);
  });
});

describe('PathStepGuideDisclosure targetIds audit guard', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const srcRoot = path.resolve(here, '..');
  const ftRoot = path.resolve(srcRoot, '..');

  function collectSources(dir, out) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        collectSources(full, out);
      } else if (/\.(js|mjs)$/.test(entry.name) && !/\.test\./.test(entry.name) && !/helper/.test(entry.name)) {
        out.push(full);
      }
    }
    return out;
  }

  function escapeRe(value) {
    return value.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&');
  }

  it('every configured targetId resolves to a real DOM id or data-testid in product source', () => {
    const files = collectSources(srcRoot, []);
    files.push(path.join(ftRoot, 'index.html'));
    const sources = files
      .filter((f) => !f.endsWith('PathStepGuideDisclosure.js'))
      .map((f) => fs.readFileSync(f, 'utf8'));

    const defines = (id) => {
      const e = escapeRe(id);
      const literal = [
        new RegExp("\\bid\\s*=\\s*['\"`]" + e + "['\"`]"),
        new RegExp("\\.id\\s*=\\s*['\"`]" + e + "['\"`]"),
        new RegExp("setAttribute\\(\\s*['\"]id['\"]\\s*,\\s*['\"]" + e + "['\"]"),
        new RegExp("\\bid:\\s*['\"]" + e + "['\"]"),
        new RegExp("data-testid\\s*=\\s*['\"]" + e + "['\"]"),
        new RegExp("dataset\\.testid\\s*=\\s*['\"]" + e + "['\"]"),
        new RegExp("setAttribute\\(\\s*['\"]data-testid['\"]\\s*,\\s*['\"]" + e + "['\"]")
      ];
      for (const src of sources) {
        if (literal.some((re) => re.test(src))) return true;
        const constRe = new RegExp("\\b([A-Z][A-Z0-9_]*)\\s*=\\s*['\"]" + e + "['\"]", 'g');
        let m;
        while ((m = constRe.exec(src))) {
          const name = escapeRe(m[1]);
          const use = new RegExp(
            "(\\bid:\\s*" + name + "\\b|\\.id\\s*=\\s*" + name + "\\b|dataset\\.testid\\s*=\\s*" + name + "\\b|setAttribute\\(\\s*['\"](?:id|data-testid)['\"]\\s*,\\s*" + name + "\\b|\\bid\\s*=\\s*" + name + "\\b)"
          );
          if (use.test(src)) return true;
          const ternary = new RegExp("\\.id\\s*=\\s*[^;\\n]*:\\s*" + name + "\\b");
          if (ternary.test(src)) return true;
        }
      }
      return false;
    };

    const missing = [];
    for (const [itemId, def] of Object.entries(PATH_STEP_GUIDE_CATALOG)) {
      assert.ok(def.targetIds.length >= 1, itemId + ' has no targetIds');
      for (const id of def.targetIds) {
        if (!defines(id)) missing.push(itemId + ' -> ' + id);
      }
    }
    assert.deepEqual(missing, [], 'stale PathStepGuide targetIds: ' + missing.join(', '));
  });

  it('d1-direct-sit no longer lists ids that never existed', () => {
    const def = getPathStepGuideDefinition('d1-direct-sit');
    assert.equal(def.targetIds.includes('focus-controls'), false);
    assert.equal(def.targetIds.includes('session-status-bar'), false);
    assert.ok(def.targetIds.includes('ui-overlay'));
  });
});
