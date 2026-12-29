/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T146-K1: Before & After Reflection prompt UI (Clarity Moments).

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  BEFORE_AFTER_PROMPT_ID,
  BEFORE_AFTER_PROMPT_STYLE_TEXT,
  BeforeAfterReflectionPromptUI,
  clarityPromptSliceText,
  mountBeforeAfterReflectionPrompt
} from './BeforeAfterReflectionPromptUI.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import {
  CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY,
  setBeforeAfterPromptEnabled
} from '../core/clarityMoments/clarityMomentsStore.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG
} from './buttonStyles.js';
import { Z } from './zIndexLayers.js';

const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/clarity-moments-prompt.json', import.meta.url), 'utf8')
);

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.listeners = new Map();
    this.dataset = {};
    this.style = {};
    this.className = '';
    this.value = '';
    this._text = '';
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
  dispatch(type, ev = {}) {
    for (const fn of [...(this.listeners.get(type) || [])]) fn({ type, target: this, preventDefault() {}, ...ev });
  }
  click() {
    this.dispatch('click');
  }
  focus() {}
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
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function byTestId(root, id) {
  return [root, ...root.descendants()].find((n) => n.dataset?.testid === id) ?? null;
}

function setup() {
  const doc = new FakeDocument();
  return { doc, storage: memoryStorage() };
}

afterEach(() => resetOverlayEscapeStackForTests());

describe('T146-K1 prompt rendering', () => {
  it('renders the before prompt with dialog semantics and a prominent Skip', () => {
    const { doc, storage } = setup();
    const h = mountBeforeAfterReflectionPrompt({ doc, storage, mode: 'before', practiceType: 'sit', locale: 'en' });
    assert.equal(h.root.getAttribute('role'), 'dialog');
    assert.equal(h.root.getAttribute('aria-modal'), 'true');
    assert.ok(h.root.getAttribute('aria-labelledby'));
    assert.equal(h.root.style.zIndex, String(Z.SUPPORT_MODAL));
    const label = [...h.root.descendants()].find((n) => n.className === 'ft-clarity-prompt__label');
    assert.equal(label.textContent, 'What is on your mind?');
    assert.equal(h.input.tagName, 'INPUT');
    const skip = byTestId(h.root, 'before-after-reflection-skip');
    assert.equal(skip.textContent, 'Skip');
    assert.equal(skip.getAttribute('aria-label'), 'Skip');
    assert.match(skip.className, /secondary/);
    assert.equal(byTestId(h.root, 'before-after-reflection-submit').textContent, 'Continue');
    assert.equal(doc.body.children.includes(h.root), true);
  });

  it('renders the after prompt and Save label', () => {
    const { doc, storage } = setup();
    const h = mountBeforeAfterReflectionPrompt({ doc, storage, mode: 'after', locale: 'en' });
    const label = [...h.root.descendants()].find((n) => n.className === 'ft-clarity-prompt__label');
    assert.equal(label.textContent, 'What feels clearer now?');
    assert.equal(byTestId(h.root, 'before-after-reflection-submit').textContent, 'Save');
  });

  it('uses the shared warm ochre-gold primary and warm-cream secondary tokens, no dark fills', () => {
    assert.ok(BEFORE_AFTER_PROMPT_STYLE_TEXT.includes('background: ' + PRIMARY_BTN_BG + ';'));
    assert.ok(BEFORE_AFTER_PROMPT_STYLE_TEXT.includes('color: ' + PRIMARY_BTN_TEXT + ';'));
    assert.ok(BEFORE_AFTER_PROMPT_STYLE_TEXT.includes('background: ' + SECONDARY_BTN_BG + ';'));
    assert.doesNotMatch(BEFORE_AFTER_PROMPT_STYLE_TEXT, /background:\s*(#2c1f14|#000|black|rgb\(0, 0, 0\))/i);
    assert.doesNotMatch(BEFORE_AFTER_PROMPT_STYLE_TEXT, /position\s*:\s*fixed/i);
    assert.match(BEFORE_AFTER_PROMPT_STYLE_TEXT, /:lang\(ja\)[\s\S]*word-break: auto-phrase/);
  });
});

describe('T146-K1 zero-blocking pass-through', () => {
  it('Skip closes and calls onSkip', () => {
    const { doc, storage } = setup();
    const calls = [];
    const h = mountBeforeAfterReflectionPrompt({ doc, storage, locale: 'en', onSkip: (r) => calls.push(r) });
    byTestId(h.root, 'before-after-reflection-skip').click();
    assert.deepEqual(calls, ['skip']);
    assert.equal(h.isPromptOpen(), false);
    assert.equal(doc.getElementById(BEFORE_AFTER_PROMPT_ID), null);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });

  it('Escape through the shared overlay stack passes through as skip', () => {
    const { doc, storage } = setup();
    const calls = [];
    const h = mountBeforeAfterReflectionPrompt({ doc, storage, locale: 'en', onSkip: (r) => calls.push(r) });
    assert.deepEqual(peekOverlayEscapeStackIds(), [BEFORE_AFTER_PROMPT_ID]);
    assert.equal(dispatchOverlayEscape({ key: 'Escape' }), true);
    assert.deepEqual(calls, ['escape']);
    assert.equal(h.isPromptOpen(), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });

  it('empty submit and empty Enter pass straight through with no validation', () => {
    for (const how of ['button', 'enter']) {
      const { doc, storage } = setup();
      const skips = [];
      const submits = [];
      const h = mountBeforeAfterReflectionPrompt({
        doc,
        storage,
        locale: 'en',
        onSkip: (r) => skips.push(r),
        onSubmit: (v) => submits.push(v)
      });
      h.input.value = '    ';
      if (how === 'button') byTestId(h.root, 'before-after-reflection-submit').click();
      else h.input.dispatch('keydown', { key: 'Enter' });
      assert.deepEqual(skips, ['empty'], how);
      assert.deepEqual(submits, [], how);
      assert.equal(h.isPromptOpen(), false);
    }
  });

  it('non-empty submit / Enter calls onSubmit with trimmed text and closes', () => {
    const { doc, storage } = setup();
    const submits = [];
    const skips = [];
    const h = mountBeforeAfterReflectionPrompt({
      doc,
      storage,
      locale: 'en',
      onSubmit: (v) => submits.push(v),
      onSkip: (r) => skips.push(r)
    });
    h.input.value = '  a calmer   start ';
    h.input.dispatch('keydown', { key: 'Enter' });
    assert.deepEqual(submits, ['a calmer   start']);
    assert.deepEqual(skips, []);
    assert.equal(h.isPromptOpen(), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });

  it('a throwing caller callback never throws out of the prompt', () => {
    const { doc, storage } = setup();
    const h = mountBeforeAfterReflectionPrompt({
      doc,
      storage,
      locale: 'en',
      onSkip: () => {
        throw new Error('caller');
      }
    });
    assert.doesNotThrow(() => byTestId(h.root, 'before-after-reflection-skip').click());
  });
});

describe('T146-K1 preference', () => {
  it('"Don\'t ask again" turns the default-on preference off and passes through', () => {
    const { doc, storage } = setup();
    const disabled = [];
    const skips = [];
    const h = mountBeforeAfterReflectionPrompt({
      doc,
      storage,
      locale: 'en',
      onDisablePrompt: () => disabled.push(1),
      onSkip: (r) => skips.push(r)
    });
    byTestId(h.root, 'before-after-reflection-turn-off').click();
    assert.deepEqual(disabled, [1]);
    assert.deepEqual(skips, ['disabled']);
    assert.ok(storage.getItem(CLARITY_MOMENTS_PROMPT_PREF_STORAGE_KEY));
    const again = mountBeforeAfterReflectionPrompt({ doc, storage, locale: 'en', onSkip: (r) => skips.push(r) });
    assert.equal(again.skippedByPreference, true);
    assert.equal(again.root, null);
    assert.deepEqual(skips, ['disabled', 'disabled']);
    assert.equal(doc.getElementById(BEFORE_AFTER_PROMPT_ID), null);
  });

  it('shows again once the preference is turned back on', () => {
    const { doc, storage } = setup();
    setBeforeAfterPromptEnabled(false, { storage });
    setBeforeAfterPromptEnabled(true, { storage });
    const h = mountBeforeAfterReflectionPrompt({ doc, storage, locale: 'en' });
    assert.ok(h.root);
  });
});

describe('T146-K1 locale slice', () => {
  it('has matching EN / ZH / JA keys and the specified prompts', () => {
    const keys = Object.keys(slice.en).sort();
    assert.deepEqual(Object.keys(slice.zh).sort(), keys);
    assert.deepEqual(Object.keys(slice.ja).sort(), keys);
    for (const k of keys) assert.match(k, /^[A-Z0-9_]+$/);
    assert.equal(slice.en.CLARITY_MOMENTS_BEFORE_PROMPT, 'What is on your mind?');
    assert.equal(slice.en.CLARITY_MOMENTS_AFTER_PROMPT, 'What feels clearer now?');
    assert.equal(slice.en.CLARITY_MOMENTS_SKIP, 'Skip');
    assert.equal(clarityPromptSliceText('CLARITY_MOMENTS_SKIP', 'ja-JP'), slice.ja.CLARITY_MOMENTS_SKIP);
    assert.equal(clarityPromptSliceText('CLARITY_MOMENTS_SKIP', 'zh-CN'), slice.zh.CLARITY_MOMENTS_SKIP);
  });

  it('class wrapper opens and destroys cleanly', () => {
    const { doc, storage } = setup();
    const ui = new BeforeAfterReflectionPromptUI({ doc, storage, locale: 'en' });
    ui.open({ mode: 'after' });
    assert.equal(ui.isPromptOpen(), true);
    ui.destroy();
    assert.equal(ui.isPromptOpen(), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  });
});
