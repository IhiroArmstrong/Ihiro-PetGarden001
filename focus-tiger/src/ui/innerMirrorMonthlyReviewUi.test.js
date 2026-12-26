/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Inner Mirror monthly / rolling 30-day review view (read-only UI).

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLocale, setLocale } from '../locales/i18n.js';
import { INNER_MIRROR_STORAGE_KEY } from '../core/innerMirror/innerMirrorStore.js';
import { INNER_MIRROR_FORBIDDEN_JUDGMENTS } from '../core/innerMirror/innerMirrorWeeklyReview.js';
import {
  INNER_MIRROR_MONTHLY_TESTID,
  buildInnerMirrorMonthlyReviewView,
  createInnerMirrorMonthlyReviewView,
  installInnerMirrorMonthlyReview,
  mountInnerMirrorMonthlyReviewInto
} from './innerMirrorMonthlyReviewUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/inner-mirror.json'), 'utf8')
);

// ---- minimal DOM stub (no jsdom) -------------------------------------------

function matches(node, selector) {
  const m = /^\[data-testid="([^"]+)"\]$/.exec(selector);
  if (m) return node.nodeType === 1 && node.dataset?.testid === m[1];
  return false;
}

function makeDoc() {
  const doc = {};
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
      get firstChild() {
        return this.childNodes[0] || null;
      },
      get nextSibling() {
        if (!this.parentNode) return null;
        const i = this.parentNode.childNodes.indexOf(this);
        return this.parentNode.childNodes[i + 1] || null;
      },
      get isConnected() {
        let n = this;
        while (n.parentNode) n = n.parentNode;
        return n === doc.body || n === doc;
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
      append(...kids) {
        for (const k of kids) this.appendChild(k);
      },
      insertBefore(child, ref) {
        if (!ref) return this.appendChild(child);
        if (child.parentNode) child.parentNode.removeChild(child);
        const i = this.childNodes.indexOf(ref);
        child.parentNode = this;
        this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, child);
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
      },
      getAttribute(k) {
        return Object.hasOwn(this.attributes, k) ? this.attributes[k] : null;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      click() {
        for (const fn of listeners.get('click') || []) fn({ type: 'click', target: this });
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
  doc.querySelectorAll = (s) => doc.body.querySelectorAll(s);
  doc.querySelector = (s) => doc.body.querySelector(s);
  doc.readyState = 'complete';
  return doc;
}

function makeStorage(state) {
  const map = new Map();
  if (state !== undefined) map.set(INNER_MIRROR_STORAGE_KEY, JSON.stringify(state));
  return {
    map,
    writes: 0,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      this.writes += 1;
      map.set(k, String(v));
    },
    removeItem(k) {
      this.writes += 1;
      map.delete(k);
    }
  };
}

function localIso(y, m, d) {
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

let seq = 0;
function entry(y, m, d, themes, extra = {}) {
  seq += 1;
  return {
    id: `im-ui-${seq}`,
    at: localIso(y, m, d),
    text: extra.text ?? 'a quiet note',
    themes,
    themeStatus: 'active',
    ...extra
  };
}

/** Inner Mirror wrap shaped like Thought Drop builds it (weekly panel inside). */
function buildWrap(doc, { hidden = false } = {}) {
  const wrap = doc.createElement('div');
  wrap.dataset.testid = 'inner-mirror-actions';
  wrap.hidden = hidden;
  const weeklyBtn = doc.createElement('button');
  weeklyBtn.dataset.testid = 'inner-mirror-weekly-open';
  const weekly = doc.createElement('div');
  weekly.dataset.testid = 'inner-mirror-weekly';
  weekly.hidden = true;
  const weeklyBody = doc.createElement('p');
  weeklyBody.dataset.testid = 'inner-mirror-weekly-body';
  weeklyBody.textContent = 'weekly stays';
  weekly.appendChild(weeklyBody);
  wrap.append(weeklyBtn, weekly);
  doc.body.appendChild(wrap);
  return { wrap, weekly, weeklyBody };
}

const NOW = new Date(2026, 11, 20, 10, 0, 0);

function richState() {
  return {
    entries: [
      // This calendar month (December 2026)
      entry(2026, 12, 2, ['tired']),
      entry(2026, 12, 3, ['tired', 'rush']),
      entry(2026, 12, 3, ['rush']),
      entry(2026, 12, 10, ['tired']),
      // November, inside rolling 30 days ending Dec 20 (from Nov 21)
      entry(2026, 11, 25, ['pause']),
      entry(2026, 11, 26, ['pause']),
      entry(2026, 11, 27, ['pause']),
      // Outside both windows
      entry(2026, 10, 1, ['avoid'])
    ],
    themeMarks: {},
    changeMoments: []
  };
}

const initialLocale = getLocale();
// zh is a draft locale (setLocale refuses it), so zh copy is exercised through
// an explicit slice translator instead of switching the runtime locale.
const sliceT = (locale) => (key) => slice[locale][key] ?? key;
afterEach(() => {
  setLocale(initialLocale, { persist: false });
});

function q(root, id) {
  return root.querySelector(`[data-testid="${id}"]`);
}

describe('Inner Mirror monthly review view model', () => {
  it('summarizes the calendar month with counts, active days, themes and lines', () => {
    const view = buildInnerMirrorMonthlyReviewView(richState(), { mode: 'calendar', now: NOW });
    assert.equal(view.kind, 'summary');
    assert.equal(view.entryCount, 4);
    assert.equal(view.activeDays, 3);
    assert.deepEqual(
      view.themes.map((r) => r.key),
      ['tired', 'rush']
    );
    assert.equal(view.themes[0].name, slice.en.INNER_MIRROR_LABEL_TIRED);
    assert.ok(view.lines.length >= 1);
    assert.match(view.lines.join('\n'), /tired/);
    assert.equal(view.window.startDate, '2026-12-01');
    assert.equal(view.window.endDate, '2026-12-31');
  });

  it('rolling 30 days reaches back into the previous month', () => {
    const view = buildInnerMirrorMonthlyReviewView(richState(), { mode: 'rolling30', now: NOW });
    assert.equal(view.mode, 'rolling30');
    assert.equal(view.entryCount, 7);
    assert.equal(view.activeDays, 6);
    assert.equal(view.themes[0].key, 'tired');
    assert.ok(view.themes.some((r) => r.key === 'pause'));
  });

  it('empty and fewer than 3 valid entries read as a gentle not-enough state', () => {
    for (const state of [null, { entries: [] }, { entries: [entry(2026, 12, 2, ['tired'])] }]) {
      const view = buildInnerMirrorMonthlyReviewView(state, { now: NOW });
      assert.equal(view.kind, 'not-enough');
      assert.deepEqual(view.lines, [slice.en.INNER_MIRROR_MONTHLY_NOT_ENOUGH]);
      assert.deepEqual(view.themes, []);
    }
  });

  it('crisis entries never enter counts, themes or text', () => {
    const crisisText = 'I want to kill myself';
    const state = richState();
    state.entries.push(
      entry(2026, 12, 5, ['avoid'], { text: crisisText }),
      entry(2026, 12, 6, ['avoid'], { crisis: true }),
      entry(2026, 12, 7, ['avoid'], { semanticCrisis: true })
    );
    const view = buildInnerMirrorMonthlyReviewView(state, { now: NOW });
    assert.equal(view.entryCount, 4);
    assert.ok(!view.themes.some((r) => r.key === 'avoid'));
    const hay = JSON.stringify(view);
    assert.ok(!hay.includes(crisisText));
  });

  it('renders non-empty localized copy in en, ja and zh without judgment words', () => {
    for (const locale of ['en', 'ja', 'zh']) {
      if (locale !== 'zh') setLocale(locale, { persist: false });
      const translate = locale === 'zh' ? sliceT('zh') : undefined;
      for (const state of [richState(), { entries: [] }]) {
        for (const mode of ['calendar', 'rolling30']) {
          const view = buildInnerMirrorMonthlyReviewView(state, { mode, now: NOW, translate });
          const texts = [
            view.windowLabel,
            view.entriesLabel,
            view.activeDaysLabel,
            view.themesHeading,
            ...view.lines,
            ...view.themes.map((r) => r.name)
          ];
          for (const v of texts) {
            assert.ok(v && !v.includes('INNER_MIRROR_'), locale + ' missing copy: ' + v);
          }
          const hay = texts.join('\n').toLowerCase();
          for (const phrase of INNER_MIRROR_FORBIDDEN_JUDGMENTS) {
            assert.ok(!hay.includes(phrase.toLowerCase()), locale + ': ' + phrase);
          }
          assert.equal(view.forbidden, false);
        }
      }
      if (locale === 'ja') {
        const view = buildInnerMirrorMonthlyReviewView(richState(), { now: NOW });
        assert.match(view.lines.join(''), /[\u3040-\u30ff\u4e00-\u9fff]/);
      }
    }
  });

  it('locale slice carries every monthly key in en, ja and zh', () => {
    const keys = Object.keys(slice.en).filter((k) => k.startsWith('INNER_MIRROR_MONTHLY_'));
    assert.ok(keys.length >= 10);
    for (const k of keys) {
      for (const loc of ['ja', 'zh']) assert.ok(slice[loc][k], `${loc} ${k}`);
    }
  });
});

describe('Inner Mirror monthly review DOM', () => {
  let doc;
  beforeEach(() => {
    doc = makeDoc();
    setLocale('en', { persist: false });
  });

  it('mounts after the weekly panel and leaves the weekly review untouched', () => {
    const { wrap, weekly, weeklyBody } = buildWrap(doc);
    const before = wrap.childNodes.indexOf(weekly);
    const [view] = mountInnerMirrorMonthlyReviewInto(doc, {
      storage: makeStorage(richState()),
      now: () => NOW
    });
    assert.ok(view);
    assert.equal(wrap.childNodes.indexOf(view.root), before + 1);
    assert.equal(weeklyBody.textContent, 'weekly stays');
    assert.equal(weekly.hidden, true);
    assert.equal(view.panel.hidden, true, 'collapsed until opened');
    // Idempotent
    assert.equal(mountInnerMirrorMonthlyReviewInto(doc, { storage: makeStorage() }).length, 0);
    assert.equal(wrap.querySelectorAll(`[data-testid="${INNER_MIRROR_MONTHLY_TESTID}"]`).length, 1);
  });

  it('opens to show entry count, active days, top themes and observational lines', () => {
    const { wrap } = buildWrap(doc);
    const view = createInnerMirrorMonthlyReviewView(wrap, {
      document: doc,
      storage: makeStorage(richState()),
      now: () => NOW
    });
    view.openBtn.click();
    assert.equal(view.panel.hidden, false);
    assert.equal(view.openBtn.getAttribute('aria-expanded'), 'true');
    assert.equal(q(view.root, 'inner-mirror-monthly-entries').textContent, 'Lines left: 4');
    assert.equal(q(view.root, 'inner-mirror-monthly-active-days').textContent, 'Days with a line: 3');
    const items = q(view.root, 'inner-mirror-monthly-themes').childNodes.map((n) => n.textContent);
    assert.deepEqual(items, [slice.en.INNER_MIRROR_LABEL_TIRED, slice.en.INNER_MIRROR_LABEL_RUSH]);
    assert.match(q(view.root, 'inner-mirror-monthly-lines').textContent, /mention/);
    assert.equal(q(view.root, 'inner-mirror-monthly-window').textContent, '2026-12-01 – 2026-12-31');
  });

  it('switches between calendar month and last 30 days', () => {
    const { wrap } = buildWrap(doc);
    const view = createInnerMirrorMonthlyReviewView(wrap, {
      document: doc,
      storage: makeStorage(richState()),
      now: () => NOW
    });
    view.setOpen(true);
    assert.equal(view.getMode(), 'calendar');
    view.modeButtons.rolling30.click();
    assert.equal(view.getMode(), 'rolling30');
    assert.equal(view.modeButtons.rolling30.getAttribute('aria-pressed'), 'true');
    assert.equal(view.modeButtons.calendar.getAttribute('aria-pressed'), 'false');
    assert.equal(q(view.root, 'inner-mirror-monthly-entries').textContent, 'Lines left: 7');
    assert.equal(q(view.root, 'inner-mirror-monthly-active-days').textContent, 'Days with a line: 6');
    view.modeButtons.calendar.click();
    assert.equal(q(view.root, 'inner-mirror-monthly-entries').textContent, 'Lines left: 4');
  });

  it('shows a gentle restrained empty state with no counters', () => {
    const { wrap } = buildWrap(doc);
    const view = createInnerMirrorMonthlyReviewView(wrap, {
      document: doc,
      storage: makeStorage({ entries: [] }),
      now: () => NOW
    });
    view.setOpen(true);
    assert.equal(view.root.dataset.kind, 'not-enough');
    assert.equal(
      q(view.root, 'inner-mirror-monthly-lines').textContent,
      slice.en.INNER_MIRROR_MONTHLY_NOT_ENOUGH
    );
    assert.equal(q(view.root, 'inner-mirror-monthly-stats').hidden, true);
    assert.equal(q(view.root, 'inner-mirror-monthly-themes').hidden, true);
  });

  it('does not show crisis text and never writes storage or calls the network', () => {
    const crisisText = 'I want to kill myself';
    const state = richState();
    state.entries.push(entry(2026, 12, 5, ['avoid'], { text: crisisText }));
    const storage = makeStorage(state);
    const prevFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = () => {
      fetchCalls += 1;
      return Promise.reject(new Error('network disabled'));
    };
    try {
      const { wrap } = buildWrap(doc);
      const view = createInnerMirrorMonthlyReviewView(wrap, {
        document: doc,
        storage,
        now: () => NOW
      });
      view.setOpen(true);
      view.setMode('rolling30');
      view.setMode('calendar');
      assert.ok(!view.root.textContent.includes(crisisText));
      assert.equal(q(view.root, 'inner-mirror-monthly-entries').textContent, 'Lines left: 4');
      assert.equal(storage.writes, 0);
      assert.equal(fetchCalls, 0);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  it('re-renders in the active locale when the language switches', () => {
    const { wrap } = buildWrap(doc);
    const view = createInnerMirrorMonthlyReviewView(wrap, {
      document: doc,
      storage: makeStorage(richState()),
      now: () => NOW
    });
    view.setOpen(true);
    setLocale('ja', { persist: false });
    view.render();
    assert.equal(view.openBtn.textContent, slice.ja.INNER_MIRROR_MONTHLY_OPEN);
    assert.equal(view.modeButtons.rolling30.textContent, slice.ja.INNER_MIRROR_MONTHLY_MODE_ROLLING30);
    setLocale('en', { persist: false });
    view.render();
    assert.equal(view.openBtn.textContent, slice.en.INNER_MIRROR_MONTHLY_OPEN);
    assert.match(q(view.root, 'inner-mirror-monthly-lines').textContent, /mention/);

    const zhView = createInnerMirrorMonthlyReviewView(wrap, {
      document: doc,
      storage: makeStorage(richState()),
      now: () => NOW,
      translate: sliceT('zh')
    });
    zhView.setOpen(true);
    assert.equal(zhView.openBtn.textContent, slice.zh.INNER_MIRROR_MONTHLY_OPEN);
    assert.equal(zhView.modeButtons.calendar.textContent, slice.zh.INNER_MIRROR_MONTHLY_MODE_CALENDAR);
    assert.equal(q(zhView.root, 'inner-mirror-monthly-entries').textContent, '留下的句子：4');
    const zhLines = q(zhView.root, 'inner-mirror-monthly-lines').textContent;
    assert.ok(zhLines.includes('这段时间里'));
  });

  it('installer mounts into wraps added later and stays hidden with a hidden wrap', () => {
    const installer = installInnerMirrorMonthlyReview({
      document: doc,
      storage: makeStorage(richState()),
      now: () => NOW,
      MutationObserver: null,
      window: null
    });
    assert.ok(installer);
    const { wrap } = buildWrap(doc, { hidden: true });
    installer.sync();
    const root = q(wrap, INNER_MIRROR_MONTHLY_TESTID);
    assert.ok(root, 'mounted into the later wrap');
    assert.equal(wrap.hidden, true, 'wrap visibility (incl. crisis gating) unchanged');
    installer.sync();
    assert.equal(wrap.querySelectorAll(`[data-testid="${INNER_MIRROR_MONTHLY_TESTID}"]`).length, 1);
    installer.destroy();
    assert.equal(q(wrap, INNER_MIRROR_MONTHLY_TESTID), null);
  });

  it('index.html loads the monthly review bootstrap module', () => {
    const html = readFileSync(join(here, '../../index.html'), 'utf8');
    assert.match(html, /innerMirrorMonthlyReviewBootstrap\.js/);
    const boot = readFileSync(join(here, 'innerMirrorMonthlyReviewBootstrap.js'), 'utf8');
    assert.match(boot, /installInnerMirrorMonthlyReview/);
  });
});
