/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// P1 regression: Practice Paper 7-day self-rating dots — per-dot word labels
// collided in the left column. Uses an in-file minimal DOM stub (no jsdom).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { setLocale, tInLocale } from '../locales/i18n.js';
import {
  PRACTICE_PAPER_CHECK_IN_LEGEND_CSS,
  PRACTICE_PAPER_CHECK_IN_LEGEND_STYLE_ID,
  PRACTICE_PAPER_CHECK_IN_LEGEND_TESTID,
  decorateAllPracticePaperCheckInRhythms,
  decoratePracticePaperCheckInRhythm,
  installPracticePaperCheckInRhythmLegend
} from './practicePaperCheckInRhythmLegend.js';

const here = dirname(fileURLToPath(import.meta.url));

class El {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attrs = new Map();
    this.dataset = {};
    this.className = '';
    this.id = '';
    this._text = '';
  }
  get textContent() {
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this._text = String(v);
    this.children = [];
  }
  setAttribute(n, v) {
    this.attrs.set(n, String(v));
  }
  getAttribute(n) {
    return this.attrs.has(n) ? this.attrs.get(n) : null;
  }
  removeAttribute(n) {
    this.attrs.delete(n);
  }
  appendChild(c) {
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  after(node) {
    const i = this.parentNode.children.indexOf(this);
    node.parentNode = this.parentNode;
    this.parentNode.children.splice(i + 1, 0, node);
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  descendants() {
    return this.children.flatMap((c) => [c, ...c.descendants()]);
  }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const m = sel.match(/^\[data-testid="([^"]+)"\]$/);
    if (m) return this.dataset.testid === m[1];
    throw new Error('unsupported selector ' + sel);
  }
  querySelectorAll(sel) {
    return this.descendants().filter((e) => e.matches(sel));
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
}

function makeDoc() {
  const doc = {
    createElement: (tag) => new El(doc, tag),
    getElementById: (id) => doc.head.descendants().find((e) => e.id === id) || null
  };
  doc.head = new El(doc, 'head');
  doc.body = new El(doc, 'body');
  doc.documentElement = new El(doc, 'html');
  doc.querySelectorAll = (sel) => doc.body.querySelectorAll(sel);
  return doc;
}

function el(doc, tag, cls, dataset = {}) {
  const e = doc.createElement(tag);
  e.className = cls;
  Object.assign(e.dataset, dataset);
  return e;
}

const DAYS = [
  ['2026-12-20', 'neutral', null],
  ['2026-12-21', 'warm-beige', 'Ease'],
  ['2026-12-22', 'misty-blue', 'Restless'],
  ['2026-12-23', 'pale-ochre', 'Tired'],
  ['2026-12-24', 'warm-beige', 'Ease'],
  ['2026-12-25', 'neutral', null],
  ['2026-12-26', 'pale-ochre', 'Tired']
];

/** Mirrors the DOM GrowthJourneyDetailUI._appendCheckInRhythmBlock builds. */
function renderRhythm(doc) {
  const section = el(doc, 'section', 'growth-journey-detail__paper-check-in-rhythm', {
    testid: 'practice-paper-check-in-rhythm'
  });
  const title = el(doc, 'p', 'growth-journey-detail__paper-check-in-rhythm-title');
  title.textContent = 'How sitting felt lately';
  section.appendChild(title);
  const slots = el(doc, 'div', 'growth-journey-detail__paper-check-in-slots');
  for (const [dateKey, tone, word] of DAYS) {
    const cell = el(doc, 'span', 'growth-journey-detail__paper-check-in-slot', { dateKey });
    const dot = el(doc, 'span', 'growth-journey-detail__paper-check-in-dot', {
      testid: 'practice-paper-check-in-dot',
      tone
    });
    dot.setAttribute('aria-hidden', 'true');
    cell.appendChild(dot);
    if (word) {
      const label = el(doc, 'span', 'growth-journey-detail__paper-check-in-label');
      label.textContent = word;
      cell.appendChild(label);
    }
    slots.appendChild(cell);
  }
  section.appendChild(slots);
  doc.body.appendChild(section);
  return section;
}

const dotsOf = (section) => section.querySelectorAll('.growth-journey-detail__paper-check-in-dot');
const legendOf = (section) =>
  section.querySelector(`[data-testid="${PRACTICE_PAPER_CHECK_IN_LEGEND_TESTID}"]`);

describe('practicePaperCheckInRhythmLegend (P1 7-day label overlap)', () => {
  it('renders 7 dots, each with a full aria-label and title (day · rating)', () => {
    setLocale('en', { persist: false });
    const doc = makeDoc();
    const section = renderRhythm(doc);
    assert.equal(decoratePracticePaperCheckInRhythm(section), true);
    const dots = dotsOf(section);
    assert.equal(dots.length, 7);
    const expected = [
      '2026-12-20',
      '2026-12-21 · Ease',
      '2026-12-22 · Restless',
      '2026-12-23 · Tired',
      '2026-12-24 · Ease',
      '2026-12-25',
      '2026-12-26 · Tired'
    ];
    dots.forEach((dot, i) => {
      assert.equal(dot.getAttribute('aria-label'), expected[i]);
      assert.equal(dot.getAttribute('title'), expected[i]);
      assert.equal(dot.getAttribute('aria-hidden'), null);
      assert.equal(dot.getAttribute('role'), 'img');
    });
  });

  it('removes the per-dot full-word labels under each dot', () => {
    setLocale('en', { persist: false });
    const doc = makeDoc();
    const section = renderRhythm(doc);
    assert.equal(section.querySelectorAll('.growth-journey-detail__paper-check-in-label').length, 5);
    decoratePracticePaperCheckInRhythm(section);
    assert.equal(section.querySelectorAll('.growth-journey-detail__paper-check-in-label').length, 0);
    for (const cell of section.querySelectorAll('.growth-journey-detail__paper-check-in-slot')) {
      assert.equal(cell.children.length, 1, 'slot keeps only the dot');
    }
  });

  for (const [locale, words] of [
    ['en', ['Ease', 'Restless', 'Tired']],
    ['ja', ['楽', 'ざわざわ', '疲れ']]
  ]) {
    it(`appends one wrapping 3-item legend below the dot row (${locale})`, () => {
      try {
        setLocale(locale, { persist: false });
        const doc = makeDoc();
        const section = renderRhythm(doc);
        decoratePracticePaperCheckInRhythm(section);
        const legend = legendOf(section);
        assert.ok(legend, 'legend exists');
        const slots = section.querySelector('.growth-journey-detail__paper-check-in-slots');
        assert.ok(
          section.children.indexOf(legend) > section.children.indexOf(slots),
          'legend sits below the dot row'
        );
        assert.equal(legend.children.length, 3);
        const tones = legend.children.map(
          (li) => li.querySelector('.practice-paper-check-in-legend__swatch').dataset.tone
        );
        assert.deepEqual(tones, ['warm-beige', 'misty-blue', 'pale-ochre']);
        const texts = legend.children.map(
          (li) => li.querySelector('.practice-paper-check-in-legend__text').textContent
        );
        assert.deepEqual(texts, words);
        if (locale !== 'en') {
          dotsOf(section).forEach((dot) => assert.doesNotMatch(dot.getAttribute('title'), /Ease|Restless|Tired/));
        }
      } finally {
        setLocale('en', { persist: false });
      }
    });
  }

  it('reuses the existing AWAKEN_CHECKIN_LABEL_* keys, including zh copy', () => {
    const keys = ['AWAKEN_CHECKIN_LABEL_EASE', 'AWAKEN_CHECKIN_LABEL_RESTLESS', 'AWAKEN_CHECKIN_LABEL_TIRED'];
    assert.deepEqual(keys.map((k) => tInLocale('en', k)), ['Ease', 'Restless', 'Tired']);
    assert.deepEqual(keys.map((k) => tInLocale('zh', k)), ['顺', '乱', '倦']);
    assert.deepEqual(keys.map((k) => tInLocale('ja', k)), ['楽', 'ざわざわ', '疲れ']);
    const src = readFileSync(join(here, 'practicePaperCheckInRhythmLegend.js'), 'utf8');
    assert.match(src, /awakenCheckInLabelLocaleKey/);
    // zh is a draft locale (setLocale refuses it), so zh is covered via the key lookup.
  });

  it('is idempotent across re-runs and refreshes legend text on locale change', () => {
    setLocale('en', { persist: false });
    const doc = makeDoc();
    const section = renderRhythm(doc);
    decoratePracticePaperCheckInRhythm(section);
    decoratePracticePaperCheckInRhythm(section);
    assert.equal(
      section.querySelectorAll(`[data-testid="${PRACTICE_PAPER_CHECK_IN_LEGEND_TESTID}"]`).length,
      1
    );
    assert.equal(doc.head.descendants().filter((e) => e.id === PRACTICE_PAPER_CHECK_IN_LEGEND_STYLE_ID).length, 1);
    try {
      setLocale('ja', { persist: false });
      assert.equal(decorateAllPracticePaperCheckInRhythms(doc), 1);
      const texts = legendOf(section).children.map(
        (li) => li.querySelector('.practice-paper-check-in-legend__text').textContent
      );
      assert.deepEqual(texts, ['楽', 'ざわざわ', '疲れ']);
      assert.equal(dotsOf(section)[1].getAttribute('title'), '2026-12-21 · 楽');
    } finally {
      setLocale('en', { persist: false });
    }
  });

  it('decorates a re-rendered block found under the document root', () => {
    setLocale('en', { persist: false });
    const doc = makeDoc();
    renderRhythm(doc);
    assert.equal(decorateAllPracticePaperCheckInRhythms(doc), 1);
    const again = renderRhythm(doc);
    decorateAllPracticePaperCheckInRhythms(doc);
    assert.equal(again.querySelectorAll('.growth-journey-detail__paper-check-in-label').length, 0);
    assert.ok(legendOf(again));
    assert.equal(decoratePracticePaperCheckInRhythm(null), false);
    assert.equal(decorateAllPracticePaperCheckInRhythms(null), 0);
  });

  it('install is a no-op without a DOM and installs once with one', () => {
    assert.equal(installPracticePaperCheckInRhythmLegend(undefined), false);
    const doc = makeDoc();
    renderRhythm(doc);
    assert.equal(installPracticePaperCheckInRhythmLegend(doc), true);
    assert.equal(doc.body.querySelectorAll('.growth-journey-detail__paper-check-in-label').length, 0);
    assert.equal(installPracticePaperCheckInRhythmLegend(doc), false);
  });

  it('CSS keeps dots on one row and lets the legend wrap within the column', () => {
    const css = PRACTICE_PAPER_CHECK_IN_LEGEND_CSS;
    assert.match(css, /paper-check-in-slots \{[^}]*flex-wrap: nowrap;/);
    assert.match(css, /\.practice-paper-check-in-legend \{[^}]*flex-wrap: wrap;/);
    assert.match(css, /\.practice-paper-check-in-legend \{[^}]*max-width: 100%;/);
    assert.match(css, /paper-check-in-label \{\s*display: none;/);
    for (const hex of ['#e8d3b0', '#b9c6d3', '#d9b98a']) assert.ok(css.includes(hex), hex);
  });

  it('is wired from practicePaperUserColors, which the Practice Paper renderer imports', () => {
    const colors = readFileSync(join(here, 'practicePaperUserColors.js'), 'utf8');
    assert.match(colors, /installPracticePaperCheckInRhythmLegend\(\)/);
    const ui = readFileSync(join(here, '..', 'ui', 'GrowthJourneyDetailUI.js'), 'utf8');
    assert.ok(ui.includes("from '../core/practicePaperUserColors.js'"));
  });
});
