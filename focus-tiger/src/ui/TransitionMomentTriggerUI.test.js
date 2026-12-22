/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 5 — TransitionMomentTriggerUI (executable; minimal DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setLocale, t } from '../locales/i18n.js';

function makeDoc() {
  const ids = new Map();
  function mk(tag) {
    const node = {
      tagName: String(tag).toUpperCase(),
      children: [],
      attrs: new Map(),
      dataset: {},
      listeners: {},
      style: {},
      className: '',
      id: '',
      hidden: false,
      textContent: '',
      parentNode: null,
      setAttribute(k, v) {
        this.attrs.set(k, String(v));
        if (k === 'id') { this.id = String(v); ids.set(this.id, this); }
      },
      getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; },
      appendChild(c) {
        this.children.push(c);
        c.parentNode = this;
        if (c.id) ids.set(c.id, c);
        return c;
      },
      remove() {
        const p = this.parentNode;
        if (p) p.children = p.children.filter((x) => x !== this);
        this.parentNode = null;
      },
      addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
      removeEventListener(type, fn) {
        this.listeners[type] = (this.listeners[type] || []).filter((x) => x !== fn);
      },
      click() {
        const ev = { type: 'click', prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
        for (const fn of [...(this.listeners.click || [])]) fn(ev);
        return ev;
      }
    };
    return node;
  }
  return {
    mk,
    createElement: mk,
    getElementById: (id) => ids.get(id) || null,
    head: mk('head'),
    body: mk('body')
  };
}

const { TransitionMomentTriggerUI } = await import('./TransitionMomentTriggerUI.js');

function setup(handlers) {
  const doc = makeDoc();
  globalThis.document = doc;
  const root = doc.mk('div');
  const ui = new TransitionMomentTriggerUI(root, handlers);
  return { doc, root, ui };
}

test('constructor builds a hidden trigger button with icon + tooltip and injects styles once', () => {
  setLocale('en');
  const { doc, root, ui } = setup({});
  assert.equal(root.children.length, 1);
  assert.equal(root.children[0], ui.btn);
  assert.equal(ui.btn.tagName, 'BUTTON');
  assert.equal(ui.btn.type, 'button');
  assert.equal(ui.btn.id, 'transition-moment-trigger');
  assert.equal(ui.btn.dataset.testid, 'transition-moment-trigger');
  assert.equal(ui.btn.getAttribute('aria-controls'), 'transition-moment-whisper');
  assert.equal(ui.btn.hidden, true);
  assert.deepEqual(ui.btn.children, [ui.icon, ui.tipEl]);
  assert.equal(ui.icon.getAttribute('aria-hidden'), 'true');
  assert.equal(ui.tipEl.getAttribute('role'), 'tooltip');
  assert.equal(ui.btn.getAttribute('aria-label'), t('TRANSITION_MOMENT_TRIGGER_LABEL'));
  assert.equal(ui.tipEl.textContent, t('TRANSITION_MOMENT_TRIGGER_LABEL'));
  assert.equal(doc.head.children.length, 1);
  assert.equal(doc.head.children[0].id, 'transition-moment-trigger-styles-v1');
  new TransitionMomentTriggerUI(root, {});
  assert.equal(doc.head.children.length, 1, 'styles not duplicated');
});

test('null mountRoot falls back to document.body; default handlers are fine', () => {
  const doc = makeDoc();
  globalThis.document = doc;
  const ui = new TransitionMomentTriggerUI(null);
  assert.equal(doc.body.children.length, 1);
  assert.equal(doc.body.children[0], ui.btn);
  ui.sync();
  assert.equal(ui.btn.hidden, true);
  assert.equal(ui.btn.disabled, true);
  assert.doesNotThrow(() => ui.btn.click());
});

test('sync shows only when canShow() is strictly true', () => {
  let value = false;
  const { ui } = setup({ canShow: () => value });
  ui.sync();
  assert.equal(ui.btn.hidden, true);
  assert.equal(ui.btn.disabled, true);
  for (const truthy of [1, 'yes', {}, 'true']) {
    value = truthy;
    ui.sync();
    assert.equal(ui.btn.hidden, true, `non-boolean truthy ${String(truthy)} stays hidden`);
  }
  value = true;
  ui.sync();
  assert.equal(ui.btn.hidden, false);
  assert.equal(ui.btn.disabled, false);
  value = false;
  ui.sync();
  assert.equal(ui.btn.hidden, true);
  assert.equal(ui.btn.disabled, true);
});

test('click activates only while canShow() is true, and re-syncs when it is not', () => {
  let show = false;
  let activated = 0;
  const { ui } = setup({ canShow: () => show, onActivate: () => activated++ });
  show = true;
  ui.sync();
  const ev = ui.btn.click();
  assert.equal(activated, 1);
  assert.equal(ev.prevented, true);
  assert.equal(ev.stopped, true);
  show = false;
  ui.btn.click();
  assert.equal(activated, 1, 'stale visible button does not activate');
  assert.equal(ui.btn.hidden, true, 'click re-syncs hidden state');
  assert.equal(ui.btn.disabled, true);
});

test('click without canShow handler goes straight to onActivate; missing onActivate is safe', () => {
  let activated = 0;
  const { ui } = setup({ onActivate: () => activated++ });
  ui.btn.click();
  assert.equal(activated, 1);
  const { ui: ui2 } = setup({});
  assert.doesNotThrow(() => ui2.btn.click());
});

test('label and tooltip follow live locale changes (en / ja) until destroy', () => {
  setLocale('en');
  const { root, ui } = setup({});
  const en = ui.btn.getAttribute('aria-label');
  setLocale('ja');
  const ja = ui.btn.getAttribute('aria-label');
  assert.notEqual(ja, en);
  assert.match(ja, /[\u3040-\u30ff\u4e00-\u9fff]/);
  assert.equal(ja, t('TRANSITION_MOMENT_TRIGGER_LABEL'));
  assert.equal(ui.tipEl.textContent, ja);
  setLocale('en');
  assert.equal(ui.btn.getAttribute('aria-label'), en);
  ui.destroy();
  assert.equal(root.children.length, 0);
  setLocale('ja');
  assert.equal(ui.btn.getAttribute('aria-label'), en, 'destroyed trigger no longer repaints');
  setLocale('en');
  ui.destroy();
});
