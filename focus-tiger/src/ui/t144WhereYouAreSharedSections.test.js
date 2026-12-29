/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import vm from 'node:vm';

const detail = readFileSync(new URL('./GrowthJourneyDetailUI.js', import.meta.url), 'utf8');
const menu = readFileSync(new URL('./homeLayoutV2JourneyMenu.js', import.meta.url), 'utf8');
const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/t144-where-you-are-shared-sections.json', import.meta.url), 'utf8')
);

describe('T144 Where you are shared sections', () => {
  it('rail keeps lotus, lifetime and rhythm, and offers Goals & notes instead of the inline drawer', () => {
    assert.match(detail, /const railKeys = \['lotusRow', 'lifetimeEl', 'rhythmEl'\]/);
    assert.match(detail, /t144-goals-notes-entry/);
    assert.match(detail, /this\.open\(\{ focusSection: 'goals' \}\)/);
    assert.doesNotMatch(detail, /ensureHomeV2WhereMoreDrawer\(/);
  });

  it('full panel is same-source and splits Goals & Notes into three sub-cards', () => {
    assert.match(detail, /t144-subcard-goals/);
    assert.match(detail, /t144-subcard-notes/);
    assert.match(detail, /t144-subcard-papers/);
    assert.match(detail, /t144-not-level-hint/);
    assert.match(detail, /this\.notLevelEl\.hidden = true;/);
    assert.match(detail, /open\(opts = \{\}\)/);
  });

  it('journey menu Practice Paper opens the full panel focused on Practice Papers', () => {
    assert.match(menu, /detail\.open\(\{ focusSection: [\'"]papers[\'"] \}\)/);
    assert.doesNotMatch(menu, /expandHomeV2WhereMoreDrawer/);
  });

  it('new copy is trilingual and English avoids religious words', () => {
    for (const locale of ['en', 'zh', 'ja']) {
      assert.ok(slice[locale].T144_GOALS_NOTES_ENTRY);
      assert.ok(slice[locale].T144_PRACTICE_GOALS);
      assert.ok(slice[locale].T144_PERSONAL_NOTES);
      assert.ok(slice[locale].T144_PRACTICE_PAPERS);
    }
    assert.equal(slice.en.T144_GOALS_NOTES_ENTRY, 'Goals & notes →');
    const en = Object.values(slice.en).join(' ');
    assert.doesNotMatch(en, /zen|meditat|sacred|spirit|pray|buddh|divine|soul/i);
    assert.match(detail, /word-break: auto-phrase/);
  });
});


function cssRule(selector) {
  const start = detail.indexOf(selector + ' {');
  assert.notEqual(start, -1, 'missing CSS rule: ' + selector);
  return detail.slice(start, detail.indexOf('}', start));
}

function panelFixture() {
  const frames = [];
  let nextTimer = 0;
  const timers = new Map();
  const listeners = new Map();
  const start = detail.indexOf('  _cancelPanelSectionScroll() {');
  const end = detail.indexOf('  _restoreWeekDotsToRail() {');
  assert.ok(start >= 0 && end > start);

  const root = {
    dataset: {},
    children: [],
    scrollTop: 0,
    clientTop: 1,
    clientHeight: 600,
    scrollTo({ top }) { this.scrollTop = Math.max(0, Math.min(top, this.scrollHeight - this.clientHeight)); },
    get scrollHeight() {
      return 1050 + Number.parseFloat(this.spacer?.style.height || '0');
    },
    getBoundingClientRect() { return { top: 99, bottom: 701 }; },
    addEventListener(name, fn) { listeners.set(name, fn); },
    removeEventListener(name) { listeners.delete(name); },
    appendChild(child) { this.spacer = child; this.children.push(child); }
  };
  const win = {
    getComputedStyle(el) {
      if (el === root) return { paddingTop: '16px', scrollPaddingTop: '0px' };
      return { scrollMarginTop: '10px', overflowY: 'visible' };
    },
    requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
    cancelAnimationFrame() {}
  };
  const doc = {
    defaultView: win,
    createElement() {
      return { style: {}, setAttribute() {}, getBoundingClientRect() { return { top: 0, bottom: 0, height: 0 }; } };
    }
  };
  root.ownerDocument = doc;
  function element(top, height) {
    const classes = new Set();
    return {
      parentElement: root,
      hidden: true, // Not a sticky overlay in this fixture.
      attrs: {},
      focused: null,
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        contains(c) { return classes.has(c); }
      },
      contains(el) { return el === this; },
      getBoundingClientRect() {
        const y = 100 + top - root.scrollTop;
        return { top: y, bottom: y + height, height };
      },
      setAttribute(k, v) { this.attrs[k] = v; },
      focus(opts) { this.focused = opts; },
      scrollIntoView() { throw new Error('should scroll only the panel'); }
    };
  }
  const context = {
    win,
    FADE_MS: 220,
    setTimeout(fn) { const id = ++nextTimer; timers.set(id, fn); return id; },
    clearTimeout(id) { timers.delete(id); }
  };
  const Class = vm.runInNewContext('class Panel {\n' + detail.slice(start, end) + '\n}; Panel', context);
  const panel = new Class();
  panel._open = true;
  panel.root = root;
  panel.yourFocusSection = element(190, 110);
  panel.goalsNotesSection = element(314, 600);
  panel.goalsCard = element(338, 220);
  panel.notesCard = element(570, 73);
  panel.papersCard = element(655, 300);
  const flush = () => {
    for (let i = 0; frames.length && i < 10; i++) frames.shift()();
  };
  return { panel, root, flush, listeners, timers };
}

describe('T144 clipping and section positioning fixes', () => {
  it('P1: rail wraps the full cumulative duration and keeps all seven days within the card', () => {
    const row = cssRule('.t144-where-this-week[data-mode="rail"]');
    assert.match(row, /display: grid/);
    assert.match(row, /grid-template-columns: minmax\(0, auto\) minmax\(0, 1fr\)/);
    assert.match(row, /max-width: 100%/);
    const lifetime = cssRule('.t144-where-this-week[data-mode="rail"] .growth-journey-detail__lifetime');
    assert.match(lifetime, /grid-row: 1/);
    assert.match(lifetime, /grid-column: 2/);
    assert.match(lifetime, /min-width: 0/);
    assert.match(lifetime, /max-width: 100%/);
    assert.match(lifetime, /white-space: normal/);
    assert.match(lifetime, /overflow-wrap: anywhere/);
    assert.match(lifetime, /width: auto !important/);
    const days = cssRule('.t144-where-this-week[data-mode="rail"] .ft-home-v2-week-dots');
    assert.match(days, /grid-column: 1 \/ -1/);
    assert.match(days, /grid-row: 2/);
    assert.match(days, /repeat\(7, minmax\(0, 1fr\)\)/);
    assert.match(days, /min-width: 0/);
  });

  it('P2: Goals opens at the Goals & Notes heading after layout without showing the previous section', () => {
    const f = panelFixture();
    f.panel._focusPanelSection('goals');
    const initial = f.root.scrollTop;
    assert.equal(f.panel.goalsNotesSection.getBoundingClientRect().top - 100, 10);
    assert.ok(f.panel.yourFocusSection.getBoundingClientRect().bottom <= 100);

    // A later layout change is corrected on the next painted frames.
    f.root.scrollTop = 0;
    f.flush();
    assert.equal(f.root.scrollTop, initial);
    assert.equal(f.panel.papersCard.classList.contains('is-t144-located'), false);

    f.panel._focusPanelSection('goals');
    f.listeners.get('wheel')();
    f.root.scrollTop = 50;
    f.flush();
    assert.equal(f.root.scrollTop, 50, 'user scrolling cancels pending alignment');
    f.panel._clearPanelSectionLocation();
  });

  it('P2: Practice Papers gets enough scroll space, clean alignment and a warm focus state', () => {
    const f = panelFixture();
    f.panel._focusPanelSection('goals');
    const goals = f.root.scrollTop;
    f.panel.focusPracticePapers();
    f.flush();
    assert.ok(f.root.scrollTop > goals);
    assert.equal(f.panel.papersCard.getBoundingClientRect().top - 100, 10);
    assert.ok(f.panel.notesCard.getBoundingClientRect().bottom <= 100);
    assert.ok(Number.parseFloat(f.root.spacer.style.height) > 0);
    assert.equal(f.panel.papersCard.attrs.tabindex, '-1');
    assert.equal(f.panel.papersCard.focused.preventScroll, true);
    assert.equal(f.panel.papersCard.classList.contains('is-t144-located'), true);
    assert.match(
      cssRule('.growth-journey-detail[data-t144-panel="1"] .t144-where-subcard[data-section="papers"].is-t144-located'),
      /box-shadow: inset/
    );

    f.panel._focusPanelSection('goals');
    assert.equal(f.panel.papersCard.classList.contains('is-t144-located'), false);
    assert.equal(f.root.spacer.style.height, '0px');
    f.panel._clearPanelSectionLocation();
  });

  it('P2: bottom journey menu realigns Practice Papers after refreshing instead of using a global inner selector', () => {
    const start = menu.indexOf('    openPracticePaper() {');
    const end = menu.indexOf('  };\n}', start);
    assert.ok(start >= 0 && end > start);
    const calls = [];
    const detailUI = {
      open(opts) { calls.push('open:' + opts.focusSection); },
      focusPracticePapers() { calls.push('papers'); }
    };
    const context = {
      liveStorage() { return null; },
      isPracticePaperHidden() { return true; },
      setPracticePaperHidden() { calls.push('show'); },
      getHomeLayoutV2Phase2IdleStores() { return { growthJourneyDetailUI: detailUI }; },
      refreshJourneyDetail() { calls.push('refresh'); },
      globalThis: { document: { querySelector() { calls.push('global selector'); return null; } } },
      scrollQuietly() { calls.push('legacy scroll'); }
    };
    const handlers = vm.runInNewContext('({ ' + menu.slice(start, end) + ' })', context);
    handlers.openPracticePaper();
    assert.deepEqual(calls, ['show', 'open:papers', 'refresh', 'papers']);

    calls.length = 0;
    context.getHomeLayoutV2Phase2IdleStores = () => null;
    handlers.openPracticePaper();
    assert.deepEqual(calls, ['show', 'refresh', 'global selector', 'global selector', 'legacy scroll']);
  });
});
