/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 2 — preferencesCenterRow (minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fillPreferencesCenterRow } from './preferencesCenterRow.js';
import { setLocale, t } from '../locales/i18n.js';

function makeEl(tag) {
  const node = {
    tagName: String(tag).toUpperCase(),
    className: '',
    _text: '',
    dataset: {},
    attrs: {},
    children: [],
    classList: {
      add(token) {
        const next = new Set(String(node.className || '').split(/\s+/).filter(Boolean));
        next.add(token);
        node.className = [...next].join(' ');
      },
      contains(token) {
        return String(node.className || '').split(/\s+/).includes(token);
      }
    },
    setAttribute(name, value) { node.attrs[name] = String(value); },
    getAttribute(name) { return Object.hasOwn(node.attrs, name) ? node.attrs[name] : null; },
    appendChild(child) { node.children.push(child); return child; },
    append(...kids) { node.children.push(...kids); }
  };
  // Real DOM: setting textContent replaces all children.
  Object.defineProperty(node, 'textContent', {
    get() { return node._text + node.children.map((c) => c.textContent).join(''); },
    set(v) { node._text = String(v); node.children.length = 0; }
  });
  return node;
}

function withGlobalDocument(fn) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    value: { createElement: makeEl }, configurable: true, writable: true
  });
  try { return fn(); } finally {
    if (prev) Object.defineProperty(globalThis, 'document', prev); else delete globalThis.document;
  }
}

const byClass = (root, cls) => {
  const out = [];
  const walk = (n) => {
    for (const c of n.children) {
      if (String(c.className).split(/\s+/).includes(cls)) out.push(c);
      walk(c);
    }
  };
  walk(root);
  return out;
};
const one = (root, cls) => byClass(root, cls)[0];

test('page row renders icon, title, hint, status and chevron in order', () => {
  withGlobalDocument(() => {
    const btn = makeEl('button');
    btn.textContent = 'stale';
    fillPreferencesCenterRow(btn, {
      label: 'Language', hint: 'App language', status: 'English', icon: '文', prefKind: 'page'
    });
    assert.equal(btn._text, '', 'previous text cleared');
    assert.deepEqual(btn.children.map((c) => c.className), [
      'ft-pref-row__icon', 'ft-pref-row__copy', 'ft-pref-row__trail'
    ]);
    assert.equal(one(btn, 'ft-pref-row__icon').textContent, '文');
    assert.equal(one(btn, 'ft-pref-row__icon').getAttribute('aria-hidden'), 'true');
    assert.equal(one(btn, 'ft-pref-row__title').textContent, 'Language');
    assert.equal(one(btn, 'ft-pref-row__hint').textContent, 'App language');
    assert.deepEqual(one(btn, 'ft-pref-row__copy').children.map((c) => c.className), [
      'ft-pref-row__title', 'ft-pref-row__hint'
    ]);
    assert.equal(one(btn, 'ft-pref-row__status').textContent, 'English');
    assert.equal(one(btn, 'ft-pref-row__chevron').textContent, '›');
    assert.equal(one(btn, 'ft-pref-row__chevron').getAttribute('aria-hidden'), 'true');
    assert.equal(byClass(btn, 'ft-pref-row__switch').length, 0);
    assert.ok(btn.classList.contains('ft-pref-row'));
    assert.equal(btn.dataset.prefKind, 'page');
  });
});

test('row without hint / status / icon omits hint and status, icon text empty, no prefKind dataset', () => {
  withGlobalDocument(() => {
    const btn = makeEl('button');
    fillPreferencesCenterRow(btn, { label: 'Reminder' });
    assert.equal(byClass(btn, 'ft-pref-row__hint').length, 0);
    assert.equal(byClass(btn, 'ft-pref-row__status').length, 0);
    assert.equal(one(btn, 'ft-pref-row__icon').textContent, '');
    assert.equal(byClass(btn, 'ft-pref-row__chevron').length, 1);
    assert.equal(Object.hasOwn(btn.dataset, 'prefKind'), false);
  });
});

test('empty-string hint and status are treated as absent', () => {
  withGlobalDocument(() => {
    const btn = makeEl('button');
    fillPreferencesCenterRow(btn, { label: 'X', hint: '', status: '' });
    assert.equal(byClass(btn, 'ft-pref-row__hint').length, 0);
    assert.equal(byClass(btn, 'ft-pref-row__status').length, 0);
  });
});

test('toggle row renders a switch instead of status/chevron and reflects on/off', () => {
  withGlobalDocument(() => {
    for (const [toggleOn, expected] of [[true, '1'], [false, '0'], [undefined, '0']]) {
      const btn = makeEl('button');
      fillPreferencesCenterRow(btn, {
        label: 'Always on top', prefKind: 'toggle', toggleOn, status: 'ignored', icon: '📌'
      });
      const sw = one(btn, 'ft-pref-row__switch');
      assert.ok(sw);
      assert.equal(sw.dataset.prefSwitch, '1');
      assert.equal(sw.dataset.on, expected);
      assert.equal(sw.getAttribute('aria-hidden'), 'true');
      assert.equal(byClass(btn, 'ft-pref-row__status').length, 0, 'toggle ignores status');
      assert.equal(byClass(btn, 'ft-pref-row__chevron').length, 0);
      assert.equal(btn.dataset.prefKind, 'toggle');
    }
  });
});

test('repainting replaces previous children instead of accumulating them', () => {
  withGlobalDocument(() => {
    const btn = makeEl('button');
    fillPreferencesCenterRow(btn, { label: 'A', hint: 'h', status: 's' });
    fillPreferencesCenterRow(btn, { label: 'B', prefKind: 'toggle', toggleOn: true });
    assert.equal(btn.children.length, 3);
    assert.equal(one(btn, 'ft-pref-row__title').textContent, 'B');
    assert.equal(byClass(btn, 'ft-pref-row__hint').length, 0);
    assert.equal(byClass(btn, 'ft-pref-row__switch').length, 1);
    fillPreferencesCenterRow(btn, { label: 'C' });
    assert.equal(btn.children.length, 3);
    assert.equal(byClass(btn, 'ft-pref-row__switch').length, 0);
    assert.equal(one(btn, 'ft-pref-row__title').textContent, 'C');
  });
});

test('Japanese labels, hints and status are painted verbatim', () => {
  setLocale('ja', { persist: false, storage: null });
  try {
    withGlobalDocument(() => {
      const btn = makeEl('button');
      const label = '設定';
      fillPreferencesCenterRow(btn, { label, hint: 'アプリの言語', status: '日本語' });
      assert.equal(one(btn, 'ft-pref-row__title').textContent, label);
      assert.equal(one(btn, 'ft-pref-row__hint').textContent, 'アプリの言語');
      assert.equal(one(btn, 'ft-pref-row__status').textContent, '日本語');
    });
  } finally {
    setLocale('en', { persist: false, storage: null });
  }
});
