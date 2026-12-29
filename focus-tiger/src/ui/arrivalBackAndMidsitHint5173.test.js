/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeDom, makeStorage } from './coldStartLegacyBackupDom.helper.mjs';
import { ArrivalPracticeUI, ARRIVAL_TABLET_LAYER_STYLE_ID } from './ArrivalPracticeUI.js';
import { ARRIVAL_STEPS } from '../core/ArrivalPractice.js';
import {
  createColdStartSteppedHintsController,
  isIndependentSitActive
} from './coldStartSteppedHintsController.js';
import { createSteppedHintsStore } from '../core/coldStartSteppedHintsState.js';
import {
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { getLocale, setLocale, tInLocale } from '../locales/i18n.js';

function setup(t) {
  const doc = makeDom();
  const create = doc.createElement.bind(doc);
  doc.createElement = (tag) => {
    const el = create(tag);
    el.ownerDocument = doc;
    Object.defineProperty(el, 'nextSibling', {
      get() {
        if (!el.parentNode) return null;
        return el.parentNode.children[el.parentNode.children.indexOf(el) + 1] ?? null;
      }
    });
    return el;
  };
  doc.head = doc.createElement('head');
  doc.body = doc.createElement('body');
  doc.documentElement = doc.createElement('html');
  const events = new Map();
  const win = {
    document: doc,
    innerWidth: 1440,
    localStorage: makeStorage(),
    sessionStorage: makeStorage(),
    addEventListener(type, fn) { events.set(type, fn); },
    removeEventListener(type) { events.delete(type); },
    setTimeout(fn, ms) { const id = setTimeout(fn, ms); id.unref?.(); return id; },
    clearTimeout,
    setInterval,
    clearInterval,
    cancelAnimationFrame() {},
    requestAnimationFrame(fn) { queueMicrotask(fn); return 1; },
    getComputedStyle(el) { return { display: el.hidden ? 'none' : 'block', visibility: 'visible' }; }
  };
  let observer = null;
  win.MutationObserver = class {
    constructor(cb) { this.cb = cb; observer = this; }
    observe(_target, options) { this.options = options; }
    disconnect() { this.options = null; }
  };
  doc.addEventListener = (type, fn) => events.set('doc:' + type, fn);
  doc.removeEventListener = (type) => events.delete('doc:' + type);
  doc.defaultView = win;

  const previous = {};
  for (const key of ['document', 'window']) {
    previous[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value: key === 'document' ? doc : win, configurable: true, writable: true });
  }
  const locale = getLocale();
  const cleanups = [];
  t.after(() => {
    for (const fn of cleanups.reverse()) fn();
    setLocale(locale, { persist: false });
    for (const key of ['document', 'window']) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  });

  const overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  doc.body.appendChild(overlay);
  const add = (parent, tag, id, className = '') => {
    const el = doc.createElement(tag);
    if (id) el.id = id;
    el.className = className;
    parent.appendChild(el);
    return el;
  };
  return { doc, win, overlay, add, cleanups, getObserver: () => observer };
}

function cssRule(css, selector) {
  const start = css.indexOf(selector + ' {');
  assert.notEqual(start, -1, 'missing CSS rule: ' + selector);
  const bodyStart = css.indexOf('{', start) + 1;
  return css.slice(bodyStart, css.indexOf('}', bodyStart));
}

function rgb(color) {
  color = color.trim();
  if (color.startsWith('#')) {
    return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  }
  return color.match(/[\d.]+/g).map(Number);
}
function luminance(values) {
  const [r, g, b] = values.slice(0, 3).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(fg, bg) {
  const background = rgb(bg);
  const alpha = background[3] ?? 1;
  const cushion = [112, 52, 17];
  const composite = background.slice(0, 3).map((v, i) => v * alpha + cushion[i] * (1 - alpha));
  const a = luminance(rgb(fg));
  const b = luminance(composite);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
function decl(rule, name) {
  const m = rule.match(new RegExp('(?:^|;|\\n)\\s*' + name + '\\s*:\\s*([^;]+);'));
  return m ? m[1].trim() : null;
}

for (const [locale, expected] of Object.entries({
  en: 'Back to options',
  ja: '選択肢に戻る',
  zh: '返回选项'
})) {
  test('5173 #16: Arrival Back to options is a legible warm frosted pill (' + locale + ')', (t) => {
    const env = setup(t);
    if (locale === 'zh') {
      // Chinese remains a draft locale; verify its retained copy and the shared rendering.
      assert.equal(tInLocale('zh', 'ARRIVAL_CHOOSE_BACK_TO_OPTIONS'), expected);
    }
    setLocale(locale === 'zh' ? 'en' : locale, { persist: false });
    const ui = new ArrivalPracticeUI(env.overlay);
    env.cleanups.push(() => ui.dispose());
    ui._ensureRoot();
    ui.state = { ...ui.state, step: ARRIVAL_STEPS.CHOOSE };
    ui._render();

    const toggle = () => ui.root.children.find((el) => el.dataset.testid === 'arrival-choose-typed-toggle');
    const grid = () => ui.root.children.find((el) => el.dataset.testid === 'arrival-choose-icon-grid');
    assert.equal(toggle().className, '');
    assert.ok(grid());
    toggle().click();

    const back = toggle();
    assert.equal(back.tagName, 'BUTTON');
    assert.equal(back.type, 'button');
    assert.equal(back.textContent, locale === 'zh' ? 'Back to options' : expected);
    assert.ok(back.classList.contains('arrival-practice__back-to-options'));
    assert.equal(grid(), undefined);

    const css = env.doc.getElementById(ARRIVAL_TABLET_LAYER_STYLE_ID).textContent;
    const selector = '#arrival-practice button.arrival-practice__back-to-options';
    const normal = cssRule(css, selector);
    const hover = cssRule(css, selector + ':hover');
    const focus = cssRule(css, selector + ':focus-visible');
    assert.equal(decl(normal, 'background'), SECONDARY_BTN_BG);
    assert.equal(SECONDARY_BTN_BG, 'rgba(255, 252, 245, 0.78)');
    assert.equal(decl(hover, 'background'), SECONDARY_BTN_BG_HOVER);
    assert.equal(decl(normal, 'color'), SECONDARY_BTN_TEXT);
    assert.equal(decl(normal, 'border'), '1px solid ' + SECONDARY_BTN_BORDER);
    assert.equal(decl(normal, 'border-radius'), '999px');
    assert.equal(decl(normal, 'padding'), '7px 16px');
    assert.equal(decl(normal, 'backdrop-filter'), 'blur(8px)');
    assert.ok(decl(focus, 'outline'));
    assert.ok(contrast(decl(normal, 'color'), decl(normal, 'background')) >= 4.5);
    assert.ok(contrast(decl(hover, 'color'), decl(hover, 'background')) >= 4.5);
    // Inline background would override the hover state.
    assert.equal(back.style.cssText, undefined);

    back.click();
    assert.ok(grid());
    assert.equal(toggle().classList.contains('arrival-practice__back-to-options'), false);
    assert.match(toggle().style.cssText, /background:transparent/);
  });
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

function hintEnv(t) {
  const env = setup(t);
  const focus = env.add(env.overlay, 'button', 'btn-focus');
  focus.textContent = 'Sit';
  const question = env.add(env.overlay, 'div', 'contemplative-inquiry-card', 'contemplative-inquiry-card');
  question.hidden = true;
  const simple = env.add(env.doc.body, 'div', 'simple-sit-overlay');
  simple.hidden = true;
  const storage = makeStorage();
  const store = createSteppedHintsStore({ storage });
  const controller = createColdStartSteppedHintsController(env.win, {
    store,
    isDesktop: false,
    now: (() => { let n = 0; return () => (n += 1000); })()
  });
  env.cleanups.push(() => controller.stop());
  controller.start();

  // Reproduce T72: complete a formal sit, return home, then open Sit with a question.
  focus.textContent = 'Rise';
  controller.evaluate();
  focus.textContent = 'Sit';
  controller.evaluate();

  const strip = () => env.doc.querySelector('.ft-cold-start-stepped-hint');
  const mutate = async (attributeName) => {
    const observer = env.getObserver();
    assert.ok(observer?.options.attributeFilter.includes(attributeName), attributeName + ' is observed');
    observer.cb([{ type: 'attributes', attributeName }]);
    await flush();
  };
  return { ...env, focus, question, simple, store, storage, controller, strip, mutate };
}

test('5173 #23: Sit with a question hides the reminder hint and restores it afterwards', async (t) => {
  const e = hintEnv(t);
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');
  const before = e.storage.getItem('focus-tiger.cold-start-stepped-hints.v1');

  e.question.hidden = false;
  e.question.classList.add('is-visible');
  await e.mutate('class');
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder', 'question selection is not an active sit');

  e.question.classList.add('is-sitting-picture');
  const end = e.add(e.question, 'button', '', 'contemplative-inquiry-card__btn');
  end.textContent = 'End early';
  let clicked = 0;
  end.addEventListener('click', () => { clicked += 1; });
  await e.mutate('class');

  assert.equal(isIndependentSitActive(e.doc), true);
  assert.equal(e.strip(), null);
  assert.equal(e.controller.getCurrent(), null);
  e.controller.evaluate(); // subsequent timer / DOM updates must keep it hidden
  assert.equal(e.strip(), null);
  end.click();
  assert.equal(clicked, 1);
  assert.equal(e.store.hasSeen('d2-reminder'), false);
  assert.equal(e.storage.getItem('focus-tiger.cold-start-stepped-hints.v1'), before);

  // Ending early moves to the landing step.
  e.question.classList.remove('is-sitting-picture');
  await e.mutate('class');
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');

  // Starting again hides it; closing restores it immediately, even during fade-out.
  e.question.classList.add('is-sitting-picture');
  await e.mutate('class');
  assert.equal(e.strip(), null);
  e.question.classList.remove('is-visible');
  await e.mutate('class');
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');

  e.question.hidden = true;
  await e.mutate('hidden');
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');
});

test('5173 #23: Simple Sit hides hints while running or paused and restores them on completion', async (t) => {
  const e = hintEnv(t);
  e.simple.hidden = false;
  e.simple.setAttribute('data-status', 'idle');
  await e.mutate('hidden');
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');

  for (const status of ['running', 'paused']) {
    e.simple.setAttribute('data-status', status);
    await e.mutate('data-status');
    assert.equal(e.strip(), null, status);
  }
  e.simple.setAttribute('data-status', 'completed');
  await e.mutate('data-status');
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');

  e.simple.setAttribute('data-status', 'running');
  await e.mutate('data-status');
  e.simple.hidden = true;
  await e.mutate('hidden');
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');
});

test('5173 #23: formal sits keep dedicated D1 guidance and hide unrelated onboarding hints', (t) => {
  const e = hintEnv(t);
  for (const rise of ['Rise', '起身', '立つ']) {
    e.focus.textContent = rise;
    e.controller.evaluate();
    assert.equal(e.strip()?.dataset.hintId, 'd1-rise');
    e.focus.textContent = 'Sit';
    e.controller.evaluate();
    assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');
  }

  e.store.markSeen('d1-rise');
  const awaken = e.add(e.overlay, 'div', 'awaken-invite', 'is-visible');
  e.focus.textContent = 'Rise';
  e.controller.evaluate();
  assert.equal(e.strip(), null);

  // Even a question sit suppresses dedicated formal-sit hints.
  e.question.hidden = false;
  e.question.classList.add('is-visible', 'is-sitting-picture');
  e.controller.evaluate();
  assert.equal(e.strip(), null);

  e.question.hidden = true;
  e.focus.textContent = 'Sit';
  e.controller.evaluate();
  assert.ok(awaken);
  assert.equal(e.strip()?.dataset.hintId, 'd2-reminder');
});

test('5173 #23: production sitting views expose the DOM markers used by the hint controller', () => {
  const question = readFileSync(new URL('./ContemplativeInquiryUI.js', import.meta.url), 'utf8');
  assert.match(question, /const ROOT_ID = 'contemplative-inquiry-card'/);
  assert.match(question, /this\.root\.classList\.toggle\('is-sitting-picture', sitting\)/);
  assert.match(question, /this\.root\.classList\.add\('is-visible'\)/);
  assert.match(question, /this\.root\.classList\.remove\('is-visible'\)/);
  const simple = readFileSync(new URL('./SimpleSitUI.js', import.meta.url), 'utf8');
  assert.match(simple, /SIMPLE_SIT_ROOT_ID = 'simple-sit-overlay'/);
  assert.match(simple, /root\.setAttribute\('data-status', state\.status\)/);
});
