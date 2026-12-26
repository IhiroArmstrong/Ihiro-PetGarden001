/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createYinTransparencyCardUI,
  yinTransparencyCopy,
  YIN_TRANSPARENCY_CARD_SLICE
} from './YinTransparencyCardUI.js';

function createMiniDom() {
  class MiniElement {
    constructor(tagName) {
      this.tagName = tagName.toUpperCase();
      this.id = '';
      this.className = '';
      this.textContent = '';
      this.children = [];
      this.parentNode = null;
      this._attrs = new Map();
      this._listeners = new Map();
    }
    setAttribute(name, value) {
      this._attrs.set(name, String(value));
    }
    getAttribute(name) {
      return this._attrs.has(name) ? this._attrs.get(name) : null;
    }
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    listenerCount() {
      let n = 0;
      for (const set of this._listeners.values()) n += set.size;
      for (const child of this.children) n += child.listenerCount();
      return n;
    }
    click() {
      if (this._attrs.has('disabled')) return;
      for (const fn of [...(this._listeners.get('click') || [])]) fn();
    }
    queryByTestId(testId) {
      if (this.getAttribute('data-testid') === testId) return this;
      for (const child of this.children) {
        const hit = child.queryByTestId(testId);
        if (hit) return hit;
      }
      return null;
    }
    allText() {
      return [this.textContent, ...this.children.map((c) => c.allText())].join(' ');
    }
  }
  const head = new MiniElement('head');
  const body = new MiniElement('body');
  const doc = {
    head,
    body,
    createElement: (tag) => new MiniElement(tag),
    getElementById: (id) =>
      [...head.children, ...body.children].find((el) => el.id === id) || null
  };
  return { doc, head, body };
}

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const filled = () => ({
  storage: memStorage({
    'focus-tiger.cold-start-goal-choice.v1': 'breath',
    'focus-tiger.yin-adaptation.v1': JSON.stringify({
      enabled: true,
      kindState: { away: { pausedUntil: 5 } }
    })
  }),
  sessionStorage: memStorage()
});

describe('YinTransparencyCardUI', () => {
  it('ships EN / JA / ZH copy for every key', () => {
    const keys = Object.keys(YIN_TRANSPARENCY_CARD_SLICE.en).filter((k) =>
      k.startsWith('YIN_TRANSPARENCY_')
    );
    assert.ok(keys.length > 20);
    for (const key of keys) {
      for (const loc of ['en', 'zh', 'ja']) {
        assert.equal(typeof YIN_TRANSPARENCY_CARD_SLICE[loc][key], 'string', loc + ' ' + key);
      }
    }
  });

  it('renders EN / JA / ZH and switches live via setLocale', () => {
    const { doc, body } = createMiniDom();
    const card = createYinTransparencyCardUI({ doc, container: body, locale: 'en', ...filled() });
    const title = () => card.element.queryByTestId('yin-transparency-title').textContent;
    assert.equal(title(), 'How Yin sees this device');
    assert.match(card.element.allText(), /Reset between moments/);
    card.setLocale('zh-CN');
    assert.equal(title(), '阿寅眼中的我');
    assert.match(card.element.allText(), /在间隙里轻轻复位/);
    card.setLocale('ja');
    assert.equal(title(), 'Yin から見たこの端末');
    assert.match(card.element.allText(), /合間に気持ちを整える/);
    assert.equal(card.getLocale(), 'ja');
    card.destroy();
  });

  it('shows friendly empty-state copy', () => {
    const { doc, body } = createMiniDom();
    const card = createYinTransparencyCardUI({
      doc,
      container: body,
      storage: memStorage(),
      sessionStorage: memStorage()
    });
    assert.equal(card.element.getAttribute('data-empty'), 'true');
    assert.equal(
      card.element.queryByTestId('yin-transparency-empty').textContent,
      yinTransparencyCopy('en', 'YIN_TRANSPARENCY_EMPTY')
    );
    assert.notEqual(
      card.element.queryByTestId('yin-transparency-reset-orientation').getAttribute('disabled'),
      null
    );
    card.destroy();
  });

  it('style pill click updates storage and active state', () => {
    const { doc, body } = createMiniDom();
    const stores = filled();
    const events = [];
    const card = createYinTransparencyCardUI({
      doc,
      container: body,
      ...stores,
      onChange: (e) => events.push(e.type)
    });
    assert.equal(
      card.element.queryByTestId('yin-transparency-style-default').getAttribute('aria-pressed'),
      'true'
    );
    card.element.queryByTestId('yin-transparency-style-quiet').click();
    assert.equal(stores.storage.getItem('focus-tiger.ype-companion-style.v1'), 'quiet');
    assert.equal(
      card.element.queryByTestId('yin-transparency-style-quiet').getAttribute('aria-pressed'),
      'true'
    );
    assert.equal(
      card.element.queryByTestId('yin-transparency-style-default').getAttribute('aria-pressed'),
      'false'
    );
    assert.deepEqual(events, ['companion-style']);
    card.destroy();
  });

  it('reset buttons update storage and UI, and undo restores', () => {
    const { doc, body } = createMiniDom();
    const stores = filled();
    const card = createYinTransparencyCardUI({ doc, container: body, ...stores });
    card.element.queryByTestId('yin-transparency-reset-orientation').click();
    assert.equal(stores.storage.getItem('focus-tiger.cold-start-goal-choice.v1'), null);
    assert.match(card.element.allText(), /Starting direction: not chosen yet/);
    assert.equal(
      card.element.queryByTestId('yin-transparency-status').textContent,
      yinTransparencyCopy('en', 'YIN_TRANSPARENCY_STATUS_ORIENTATION_CLEARED')
    );
    card.element.queryByTestId('yin-transparency-undo').click();
    assert.equal(stores.storage.getItem('focus-tiger.cold-start-goal-choice.v1'), 'breath');
    assert.match(card.element.allText(), /Reset between moments/);

    card.element.queryByTestId('yin-transparency-reset-adaptation').click();
    assert.equal(stores.storage.getItem('focus-tiger.yin-adaptation.v1'), null);
    card.element.queryByTestId('yin-transparency-undo').click();
    assert.ok(stores.storage.getItem('focus-tiger.yin-adaptation.v1'));
    card.destroy();
  });

  it('renders the Companion tone group by default and when hideCompanionToneControls is not true', () => {
    for (const extra of [{}, { hideCompanionToneControls: false }, { hideCompanionToneControls: 'true' }]) {
      const { doc, body } = createMiniDom();
      const card = createYinTransparencyCardUI({ doc, container: body, ...filled(), ...extra });
      assert.ok(card.element.queryByTestId('yin-transparency-style-label'), JSON.stringify(extra));
      assert.ok(card.element.queryByTestId('yin-transparency-styles'), JSON.stringify(extra));
      for (const style of ['quiet', 'default', 'warm']) {
        assert.ok(card.element.queryByTestId(`yin-transparency-style-${style}`), style);
      }
      assert.match(card.element.allText(), /Companion tone/);
      card.destroy();
    }
  });

  it('hideCompanionToneControls omits only the tone group and keeps reset, undo and locale switching', () => {
    const { doc, body } = createMiniDom();
    const stores = filled();
    const card = createYinTransparencyCardUI({
      doc,
      container: body,
      ...stores,
      hideCompanionToneControls: true
    });
    const absent = () => {
      assert.equal(card.element.queryByTestId('yin-transparency-style-label'), null);
      assert.equal(card.element.queryByTestId('yin-transparency-styles'), null);
      for (const style of ['quiet', 'default', 'warm']) {
        assert.equal(card.element.queryByTestId(`yin-transparency-style-${style}`), null, style);
      }
    };
    absent();
    assert.doesNotMatch(card.element.allText(), /Companion tone/);
    assert.ok(card.element.queryByTestId('yin-transparency-title'));
    assert.ok(card.element.queryByTestId('yin-transparency-rows'));
    assert.ok(card.element.queryByTestId('yin-transparency-note'));

    card.element.queryByTestId('yin-transparency-reset-orientation').click();
    assert.equal(stores.storage.getItem('focus-tiger.cold-start-goal-choice.v1'), null);
    assert.ok(card.element.queryByTestId('yin-transparency-undo'));
    absent();
    card.element.queryByTestId('yin-transparency-undo').click();
    assert.equal(stores.storage.getItem('focus-tiger.cold-start-goal-choice.v1'), 'breath');

    card.element.queryByTestId('yin-transparency-reset-adaptation').click();
    assert.equal(stores.storage.getItem('focus-tiger.yin-adaptation.v1'), null);
    card.element.queryByTestId('yin-transparency-undo').click();
    assert.ok(stores.storage.getItem('focus-tiger.yin-adaptation.v1'));
    absent();

    card.setLocale('zh');
    assert.equal(card.element.queryByTestId('yin-transparency-title').textContent, '阿寅眼中的我');
    absent();
    card.setLocale('ja');
    assert.equal(card.element.queryByTestId('yin-transparency-title').textContent, 'Yin から見たこの端末');
    absent();
    card.refresh();
    absent();
    card.destroy();
    assert.equal(body.children.length, 0);
  });

  it('destroy removes listeners and DOM', () => {
    const { doc, body } = createMiniDom();
    const card = createYinTransparencyCardUI({ doc, container: body, ...filled() });
    const root = card.element;
    assert.ok(root.listenerCount() >= 5);
    card.destroy();
    assert.equal(root.listenerCount(), 0);
    assert.equal(body.children.length, 0);
    card.destroy();
    card.setLocale('ja');
  });
});
