/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T138-K1: first-practice closing tip (Three Breaths hotkey + optional .ics). */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, describe, it } from 'node:test';
import {
  FIRST_PRACTICE_TIP_CLASS,
  FIRST_PRACTICE_TIP_HOTKEY_LABEL,
  FIRST_PRACTICE_TIP_ICS_KEY,
  FIRST_PRACTICE_TIP_SAVED_KEY,
  FIRST_PRACTICE_TIP_TEXT_KEY,
  createFirstPracticeGentleTriggerTip,
  exportFirstPracticeSitIcs,
  firstPracticeGentleTriggerTipCss,
  isFirstPracticeClosing,
  readExistingCompletedPracticeCount
} from './firstPracticeGentleTriggerTip.js';
import { JOURNEY_LOG_STORAGE_KEY } from '../core/journeyLogGate.js';
import { setLocale, t } from '../locales/i18n.js';

const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/t138-k1-first-practice-hotkey-ics-tip.json', import.meta.url), 'utf8')
);

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.listeners = new Map();
    this.className = '';
    this._text = '';
    this.hidden = false;
    this.focusCalls = 0;
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.attributes.set('id', String(v));
  }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    this._text = v == null ? '' : String(v);
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  appendChild(n) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
    this.children.push(n);
    return n;
  }
  append(...ns) {
    ns.forEach((n) => this.appendChild(n));
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  addEventListener(type, fn) {
    const l = this.listeners.get(type) || [];
    l.push(fn);
    this.listeners.set(type, l);
  }
  click() {
    for (const fn of [...(this.listeners.get('click') || [])]) fn.call(this, { type: 'click', target: this });
  }
  focus() {
    this.focusCalls += 1;
  }
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.head = new FakeElement(this, 'head');
    this.body = new FakeElement(this, 'body');
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
  getElementById(id) {
    for (const root of [this.head, this.body]) {
      if (root.id === id) return root;
      for (const n of root.descendants()) if (n.id === id) return n;
    }
    return null;
  }
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const writes = [];
  return {
    writes,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      writes.push(k);
      map.set(k, String(v));
    },
    removeItem: (k) => {
      writes.push(k);
      map.delete(k);
    }
  };
}

function journey(count) {
  const entries = Array.from({ length: count }, (_, i) => ({
    at: new Date(Date.UTC(2026, 11, 1 + i, 8)).toISOString(),
    minutes: 5,
    arrive: false,
    reflect: false
  }));
  return JSON.stringify({ entries });
}

function byClass(root, cls) {
  return [root, ...root.descendants()].find((n) => String(n.className).split(/\s+/).includes(cls)) ?? null;
}

afterEach(() => {
  try {
    setLocale('en', { persist: false });
  } catch {
    /* ignore */
  }
});

describe('T138-K1 isFirstPracticeClosing', () => {
  it('is true for a first practice (0 prior / 1 completed) and false for returning users', () => {
    assert.equal(isFirstPracticeClosing({ priorCompletedCount: 0 }), true);
    assert.equal(isFirstPracticeClosing({ completedCount: 1 }), true);
    assert.equal(isFirstPracticeClosing({ completedCount: 0 }), true);
    assert.equal(isFirstPracticeClosing({ priorCompletedCount: 1 }), false);
    assert.equal(isFirstPracticeClosing({ completedCount: 2 }), false);
    assert.equal(isFirstPracticeClosing({ completedCount: 7 }), false);
  });

  it('reads the existing journey log read-only when no count is passed', () => {
    const fresh = memoryStorage();
    assert.equal(isFirstPracticeClosing({ storage: fresh }), true);
    const returning = memoryStorage({ [JOURNEY_LOG_STORAGE_KEY]: journey(3) });
    assert.equal(isFirstPracticeClosing({ storage: returning }), false);
    assert.equal(readExistingCompletedPracticeCount(returning), 3);
    assert.deepEqual(fresh.writes, []);
    assert.deepEqual(returning.writes, []);
  });

  it('is safe when storage is missing or throwing, and writes nothing', () => {
    assert.equal(isFirstPracticeClosing({ storage: null }), true);
    const throwing = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('must not write');
      }
    };
    assert.equal(isFirstPracticeClosing({ storage: throwing }), true);
    assert.equal(isFirstPracticeClosing(), true);
    assert.equal(isFirstPracticeClosing(null), true);
  });

  it('hides the tip once this overlay already finished a sit in memory', () => {
    assert.equal(isFirstPracticeClosing({ priorCompletedCount: 0, priorSimpleSitCount: 1 }), false);
    assert.equal(isFirstPracticeClosing({ storage: memoryStorage(), priorSimpleSitCount: 0 }), true);
  });
});

describe('T138-K1 first-practice tip rendering', () => {
  it('returns null when it is not the first practice', () => {
    const doc = new FakeDocument();
    assert.equal(createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: false }), null);
    assert.equal(createFirstPracticeGentleTriggerTip({ doc, t }), null);
  });

  it('renders an inline single-line strip with the hotkey and a warm-cream .ics button, never focusing', () => {
    const doc = new FakeDocument();
    let exports = 0;
    const tip = createFirstPracticeGentleTriggerTip({
      doc,
      t,
      locale: 'en',
      isFirstPractice: true,
      onExportIcs: () => {
        exports += 1;
      }
    });
    assert.ok(tip);
    const root = tip.element;
    assert.equal(root.tagName, 'DIV');
    assert.equal(root.getAttribute('role'), 'note');
    assert.ok(String(root.className).includes(FIRST_PRACTICE_TIP_CLASS));
    const tags = [...root.descendants()].map((n) => n.tagName);
    assert.equal(tags.includes('DIALOG'), false);
    assert.equal(root.getAttribute('aria-modal'), null);
    const text = byClass(root, 'first-practice-gentle-tip-text');
    assert.ok(text.textContent.includes(FIRST_PRACTICE_TIP_HOTKEY_LABEL));
    assert.equal(text.textContent, 'Anytime you need three quiet breaths, press Cmd+Ctrl+Shift+B.');
    const button = byClass(root, 'first-practice-gentle-tip-ics');
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.textContent, 'Add to calendar (.ics)');
    const status = byClass(root, 'first-practice-gentle-tip-status');
    assert.equal(status.textContent, '');
    button.click();
    assert.equal(exports, 1);
    assert.equal(status.textContent, 'Calendar invite saved');
    const focusCalls = [root, ...root.descendants()].reduce((n, el) => n + el.focusCalls, 0);
    assert.equal(focusCalls, 0);
    assert.match(firstPracticeGentleTriggerTipCss(), /background: rgba\(255, 252, 245, 0\.62\)/);
    assert.match(firstPracticeGentleTriggerTipCss(), /:lang\(ja\)/);
    assert.match(firstPracticeGentleTriggerTipCss(), /word-break: auto-phrase/);
    tip.setVisible(false);
    assert.equal(root.hidden, true);
    doc.body.appendChild(root);
    tip.destroy();
    assert.equal(root.parentNode, null);
  });

  it('does not claim saved when the export reports failure', () => {
    const doc = new FakeDocument();
    const tip = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, onExportIcs: () => false });
    byClass(tip.element, 'first-practice-gentle-tip-ics').click();
    assert.equal(byClass(tip.element, 'first-practice-gentle-tip-status').textContent, '');
  });

  it('default export reuses the existing samatia-sit.ics reminder exporter without writing storage', () => {
    const doc = new FakeDocument();
    const storage = memoryStorage();
    const downloads = [];
    const ok = exportFirstPracticeSitIcs({
      document: doc,
      storage,
      translate: t,
      download: (opts) => downloads.push(opts)
    });
    assert.equal(ok, true);
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].filename, 'samatia-sit.ics');
    assert.match(downloads[0].body, /BEGIN:VCALENDAR/);
    assert.match(downloads[0].body, /BEGIN:VEVENT/);
    assert.match(downloads[0].body, /RRULE:FREQ=DAILY/);
    assert.deepEqual(storage.writes, []);

    const tip = createFirstPracticeGentleTriggerTip({ doc, t, isFirstPractice: true, storage });
    // Default path goes through downloadTextFile; in this fake DOM it may fail
    // quietly, but it must never throw or write storage.
    byClass(tip.element, 'first-practice-gentle-tip-ics').click();
    assert.deepEqual(storage.writes, []);
  });
});

describe('T138-K1 copy', () => {
  it('ships EN / ZH / JA copy in its own slice', () => {
    assert.equal(slice.en[FIRST_PRACTICE_TIP_TEXT_KEY], 'Anytime you need three quiet breaths, press Cmd+Ctrl+Shift+B.');
    assert.equal(slice.en[FIRST_PRACTICE_TIP_ICS_KEY], 'Add to calendar (.ics)');
    assert.equal(slice.en[FIRST_PRACTICE_TIP_SAVED_KEY], 'Calendar invite saved');
    assert.equal(slice.zh[FIRST_PRACTICE_TIP_TEXT_KEY], '随时想缓一缓，按 Cmd+Ctrl+Shift+B 即可开启三息练习。');
    assert.equal(slice.zh[FIRST_PRACTICE_TIP_ICS_KEY], '加入日历（.ics）');
    assert.equal(slice.zh[FIRST_PRACTICE_TIP_SAVED_KEY], '已保存日历提醒');
    assert.equal(slice.ja[FIRST_PRACTICE_TIP_TEXT_KEY], 'ひと息つきたいときは、いつでも Cmd+Ctrl+Shift+B で三呼吸できます。');
    assert.equal(slice.ja[FIRST_PRACTICE_TIP_ICS_KEY], 'カレンダーに追加（.ics）');
    assert.equal(slice.ja[FIRST_PRACTICE_TIP_SAVED_KEY], 'カレンダー予定を保存しました');
    for (const loc of ['en', 'zh', 'ja']) {
      assert.deepEqual(Object.keys(slice[loc]).sort(), Object.keys(slice.en).sort());
      assert.ok(slice[loc][FIRST_PRACTICE_TIP_TEXT_KEY].includes('Cmd+Ctrl+Shift+B'));
    }
  });

  it('resolves the slice through the merged dictionaries in EN and JA', () => {
    setLocale('en', { persist: false });
    assert.equal(t(FIRST_PRACTICE_TIP_TEXT_KEY), slice.en[FIRST_PRACTICE_TIP_TEXT_KEY]);
    setLocale('ja', { persist: false });
    assert.equal(t(FIRST_PRACTICE_TIP_ICS_KEY), slice.ja[FIRST_PRACTICE_TIP_ICS_KEY]);
    const doc = new FakeDocument();
    const tip = createFirstPracticeGentleTriggerTip({ doc, t, locale: 'ja', isFirstPractice: true });
    assert.equal(tip.element.getAttribute('lang'), 'ja');
    assert.equal(byClass(tip.element, 'first-practice-gentle-tip-text').textContent, slice.ja[FIRST_PRACTICE_TIP_TEXT_KEY]);
  });

  it('keeps English free of religious wording', () => {
    const joined = Object.values(slice.en).join(' ');
    assert.doesNotMatch(joined, /\b(god|pray|prayer|sacred|divine|spirit|soul|zen|buddh|meditat)/i);
  });
});
