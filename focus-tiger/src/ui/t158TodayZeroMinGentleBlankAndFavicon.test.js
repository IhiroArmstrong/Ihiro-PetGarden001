/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import {
  formatHomeV2PracticeDays,
  formatHomeV2TodayMinutes,
  homeV2TodayMinutesDisplayValue,
  paintHomeV2TodayMinutes,
  repaintHomeLayoutV2LocaleLabels
} from './homeLayoutV2LeftLive.js';
import { setLocale, getLocale, t, tInLocale } from '../locales/i18n.js';
import slice from '../locales/slices/t158-today-zero-min-gentle-blank.json' with { type: 'json' };

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const expected = {
  en: {
    zero: 'Ready when you are',
    five: '5 min',
    twelve: '12 min',
    days0: '0 quiet days',
    days3: '3 quiet days'
  },
  ja: {
    zero: '準備ができたら',
    five: '5 分',
    twelve: '12 分',
    days0: '静かな日 0',
    days3: '静かな日 3'
  },
  zh: {
    zero: '随时可以开始',
    five: '5 分钟',
    twelve: '12 分钟',
    days0: '0 个安静的日子',
    days3: '3 个安静的日子'
  }
};

test('Today card shows gentle copy only for zero displayed minutes in EN, JA and ZH', () => {
  const prev = getLocale();
  try {
    for (const locale of Object.keys(expected)) {
      // Chinese copy is retained in the dictionary; the selectable product locales are EN and JA.
      const translate = (key) => tInLocale(locale, key);
      if (locale !== 'zh') {
        setLocale(locale, { persist: false });
        assert.equal(t('HOME_V2_AGGREGATE_TODAY_READY'), expected[locale].zero);
      }
      const want = expected[locale];
      assert.deepEqual(slice[locale], { HOME_V2_AGGREGATE_TODAY_READY: want.zero });
      const zero = formatHomeV2TodayMinutes(0, translate);
      assert.equal(zero, want.zero);
      assert.doesNotMatch(zero, /0\s*(min|分|分钟)|\d/);
      assert.equal(formatHomeV2TodayMinutes(homeV2TodayMinutesDisplayValue(0, 0), translate), want.zero);
      assert.equal(formatHomeV2TodayMinutes(5, translate), want.five);
      assert.equal(formatHomeV2TodayMinutes(12, translate), want.twelve);
      assert.equal(formatHomeV2PracticeDays(0, translate), want.days0);
      assert.equal(formatHomeV2PracticeDays(3, translate), want.days3);
    }
    setLocale('en', { persist: false });
    assert.doesNotMatch(
      t('HOME_V2_AGGREGATE_TODAY_READY'),
      /\b(badge|god|prayer|pray|sacred|holy|divine|church|temple|worship|blessed)\b/i
    );
  } finally {
    setLocale(prev, { persist: false });
  }
});

function element(tagName) {
  return {
    tagName,
    dataset: {},
    className: '',
    id: '',
    hidden: false,
    children: [],
    ownText: '',
    get textContent() {
      return this.children.length
        ? this.children.map((child) => child.textContent).join(' ')
        : this.ownText;
    },
    set textContent(value) {
      this.children = [];
      this.ownText = String(value);
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    replaceChildren() {
      this.children = [];
      this.ownText = '';
    },
    remove() {},
    querySelector(selector) {
      for (const child of this.children) {
        if (selector === '.' + child.className) return child;
        const nested = child.querySelector(selector);
        if (nested) return nested;
      }
      return null;
    }
  };
}

test('Today aggregate renders zero and positive minutes and preserves state across locale repaints', () => {
  const prev = getLocale();
  const left = element('div');
  const todayBody = element('div');
  todayBody.className = 'ft-home-v2-design-card__body';
  const todayCard = element('div');
  todayCard.appendChild(todayBody);
  let aggregateEl = null;
  const append = todayBody.appendChild.bind(todayBody);
  todayBody.appendChild = (child) => {
    aggregateEl = append(child);
    return child;
  };
  const doc = {
    createElement: element,
    getElementById(id) {
      if (id === 'ft-home-v2-skeleton-left-today') return todayCard;
      if (id === 'ft-home-v2-left-aggregate') return aggregateEl;
      return null;
    },
    querySelector(selector) {
      return todayCard.querySelector(selector);
    }
  };

  // Exercise the production aggregate renderer without mounting the rest of the homepage.
  const source = read('src/ui/homeLayoutV2Phase2.js');
  const start = source.indexOf('function formatLeftAggregateParts(');
  const end = source.indexOf('function ensurePhase2Styles(');
  assert.ok(start >= 0 && end > start);
  const render = new Function(
    'document', 't', 'HOME_V2_LEFT_AGGREGATE_ID', 'HOME_V2_SKELETON_LEFT_TODAY_ID',
    'homeV2TodayMinutesDisplayValue', 'formatHomeV2TodayMinutes',
    'formatHomeV2PracticeDays', 'paintHomeV2TodayMinutes',
    source.slice(start, end) + '\nreturn syncLeftAggregate;'
  )(
    doc, t, 'ft-home-v2-left-aggregate', 'ft-home-v2-skeleton-left-today',
    homeV2TodayMinutesDisplayValue, formatHomeV2TodayMinutes,
    formatHomeV2PracticeDays, paintHomeV2TodayMinutes
  );
  const paint = (todayMinutes, live = 0) => {
    render(left, true, { todayMinutes, practiceDayCount: 3 }, live);
    return todayCard.querySelector('.ft-home-v2-today-min');
  };

  try {
    setLocale('en', { persist: false });
    let min = paint(0);
    assert.equal(min.textContent, 'Ready when you are');
    assert.equal(min.dataset.zeroMinutes, '1');
    assert.doesNotMatch(aggregateEl.textContent, /0\s*(min|分)/);
    assert.equal(todayCard.querySelector('.ft-home-v2-today-days').textContent, '3 quiet days');

    setLocale('ja', { persist: false });
    repaintHomeLayoutV2LocaleLabels(doc, t);
    assert.equal(min.textContent, '準備ができたら');
    assert.equal(min.dataset.zeroMinutes, '1');
    assert.doesNotMatch(aggregateEl.textContent, /0\s*(min|分)/);
    assert.equal(todayCard.querySelector('.ft-home-v2-today-days').textContent, '静かな日 3');

    min = paint(5);
    assert.equal(min.textContent, '5 分');
    assert.equal(min.dataset.zeroMinutes, undefined);

    min = paint(12);
    assert.equal(min.textContent, '12 分');
    setLocale('en', { persist: false });
    repaintHomeLayoutV2LocaleLabels(doc, t);
    assert.equal(min.textContent, '12 min');
    assert.equal(min.dataset.zeroMinutes, undefined);

    min = paint(0, 5);
    assert.equal(min.textContent, '5 min');
    assert.equal(min.dataset.zeroMinutes, undefined);

    min = paint(0);
    assert.equal(min.textContent, 'Ready when you are');
    assert.equal(min.dataset.zeroMinutes, '1');

    assert.match(
      source,
      /\.ft-home-v2-today-min\[data-zero-minutes="1"\]\s*\{[^}]*font-size:\s*1\.125rem;[^}]*white-space:\s*normal;/
    );
  } finally {
    setLocale(prev, { persist: false });
  }
});

test('index.html declares a favicon that exists in the public directory', () => {
  const html = read('index.html');
  const head = html.slice(0, html.indexOf('</head>'));
  const icons = [...head.matchAll(/<link\b[^>]*>/gi)]
    .map((match) => match[0])
    .filter((tag) => /\brel\s*=\s*["'](?:shortcut )?icon["']/i.test(tag));
  assert.equal(icons.length, 1);
  const href = icons[0].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
  assert.equal(href, '/brand/logo-hands-sage.svg');
  assert.match(icons[0], /\btype\s*=\s*["']image\/svg\+xml["']/i);
  const asset = new URL('public' + href, root);
  assert.ok(existsSync(asset), 'favicon asset must exist under focus-tiger/public');
  assert.ok(statSync(asset).isFile());
  assert.match(readFileSync(asset, 'utf8'), /<svg\b[^>]*xmlns=/);
});
