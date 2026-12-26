/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Question-stage Close button on the "Sit with a question" card.
 * Minimal DOM stub, no Chromium.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));

function makeEl(tag = 'div') {
  const listeners = new Map();
  const attrs = new Map();
  const classes = new Set();
  const el = {
    tagName: String(tag).toUpperCase(), nodeType: 1, id: '', hidden: false, disabled: false,
    _text: '', dataset: {}, children: [], childNodes: [], parentNode: null,
    style: new Proxy({}, { get(t, k) { if (k === 'setProperty') return (a, b) => { t[a] = b; }; if (k === 'removeProperty') return (a) => { delete t[a]; }; return t[k] ?? ''; }, set(t, k, v) { t[k] = v; return true; } }),
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
      toggle: (c, f) => { const on = f === undefined ? !classes.has(c) : Boolean(f); if (on) classes.add(c); else classes.delete(c); return on; }
    },
    get textContent() { return this._text || this.children.map((c) => c.textContent ?? '').join(''); },
    set textContent(v) { this._text = String(v ?? ''); this.children = []; this.childNodes = this.children; },
    get className() { return [...classes].join(' '); },
    set className(v) { classes.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach((x) => classes.add(x)); },
    append(...ns) { for (const n of ns) this.appendChild(n); },
    appendChild(n) { n.parentNode = this; this.children.push(n); this.childNodes = this.children; return n; },
    replaceChildren(...ns) { this.children = []; this._text = ''; for (const n of ns) this.appendChild(n); },
    remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter((c) => c !== this); this.parentNode.childNodes = this.parentNode.children; this.parentNode = null; } },
    setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    hasAttribute(k) { return attrs.has(k); },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(e, fn) { if (!listeners.has(e)) listeners.set(e, []); listeners.get(e).push(fn); },
    removeEventListener(e, fn) { if (listeners.has(e)) listeners.set(e, listeners.get(e).filter((x) => x !== fn)); },
    dispatch(e, ev = {}) { for (const fn of [...(listeners.get(e) || [])]) fn({ target: this, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, ...ev }); },
    click() { if (this.disabled) return; this.dispatch('click'); },
    focus() {}, blur() {},
    getBoundingClientRect() { return { width: 380, height: 300, top: 0, left: 0, right: 380, bottom: 300 }; },
    contains(n) { if (n === this) return true; return this.children.some((c) => c.contains?.(n)); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; },
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => { for (const c of n.children || []) { if (sel.startsWith('.') && c.classList?.contains(sel.slice(1))) out.push(c); walk(c); } };
      walk(this); return out;
    }
  };
  return el;
}

function installDom() {
  const head = makeEl('head');
  const body = makeEl('body');
  const doc = {
    head, body, documentElement: makeEl('html'), activeElement: null,
    createElement: (t) => makeEl(t), createElementNS: (_n, t) => makeEl(t),
    getElementById(id) { const all = [...head.querySelectorAll('*'), ...body.querySelectorAll('*')]; return all.find((e) => e.id === id) ?? null; },
    querySelector(s) { return body.querySelector(s) ?? head.querySelector(s); },
    querySelectorAll(s) { return [...body.querySelectorAll(s)]; },
    addEventListener() {}, removeEventListener() {}
  };
  // querySelectorAll('*') is not implemented above; getElementById walks by class-less scan instead.
  doc.getElementById = (id) => {
    const walk = (n) => { for (const c of n.children || []) { if (c.id === id) return c; const r = walk(c); if (r) return r; } return null; };
    return walk(head) ?? walk(body);
  };
  const win = {
    innerWidth: 1440, innerHeight: 900,
    setTimeout: (...a) => setTimeout(...a), clearTimeout: (x) => clearTimeout(x),
    setInterval: (...a) => setInterval(...a), clearInterval: (x) => clearInterval(x),
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  };
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.localStorage = memStorage();
  return { doc, body };
}

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; }
  };
}

function tid(node, id) {
  for (const c of node.children || []) {
    if (c.dataset && c.dataset.testid === id) return c;
    const r = tid(c, id);
    if (r) return r;
  }
  return null;
}

const STORAGE_KEY = 'focus-tiger.contemplative-inquiry-ex1.v1';

async function openAtQuestion(handlers = {}) {
  installDom();
  const storage = memStorage({
    [STORAGE_KEY]: JSON.stringify({ firewallSeen: true, disabled: false, visitCount: 1, satQuestionIds: [] })
  });
  const { ContemplativeInquiryUI } = await import('./ContemplativeInquiryUI.js');
  const ui = new ContemplativeInquiryUI(document.body, { storage, ...handlers });
  ui.open();
  return ui;
}

test('question stage renders a visible Close button with localized label and accessible attributes', async () => {
  const ui = await openAtQuestion();
  assert.equal(ui._step, 'question');
  const btn = tid(ui.root, 'contemplative-inquiry-question-close');
  assert.ok(btn, 'Close button exists on the card');
  assert.equal(btn.tagName, 'BUTTON');
  assert.equal(btn.hidden, false);
  assert.equal(btn.textContent, 'Close');
  assert.equal(btn.getAttribute('aria-label'), 'Close');
  assert.equal(btn.type, 'button');
  assert.ok(ui.root.classList.contains('has-question-close'));
  // Existing question-stage actions stay in place.
  assert.ok(tid(ui.root, 'contemplative-inquiry-another'));
  assert.ok(tid(ui.root, 'contemplative-inquiry-browse'));
  assert.ok(tid(ui.root, 'contemplative-inquiry-begin-sit'));
  assert.ok(tid(ui.root, 'contemplative-inquiry-about'));
  ui.destroy();
});

test('Close button label follows locale (ja) and reuses the existing CI_EX1_CLOSE key', async () => {
  const ui = await openAtQuestion();
  const { setLocale, getLocale } = await import('../locales/i18n.js');
  const before = getLocale();
  const btn = tid(ui.root, 'contemplative-inquiry-question-close');
  try {
    setLocale('ja');
    assert.equal(btn.hidden, false);
    assert.equal(btn.textContent, '閉じる');
    assert.equal(btn.getAttribute('aria-label'), '閉じる');
  } finally {
    setLocale(before);
    ui.destroy();
  }
  assert.equal(btn.textContent, 'Close');
  // Reused key already ships en / zh / ja copy; no locale file was changed.
  const slice = JSON.parse(
    readFileSync(join(here, '../locales/slices/contemplative-inquiry-ex1.json'), 'utf8')
  );
  assert.equal(slice.en.CI_EX1_CLOSE, 'Close');
  assert.equal(slice.zh.CI_EX1_CLOSE, '关闭');
  assert.equal(slice.ja.CI_EX1_CLOSE, '閉じる');
  const src = readFileSync(join(here, 'ContemplativeInquiryUI.js'), 'utf8');
  assert.match(src, /contemplative-inquiry-question-close/);
  assert.match(src, /t\('CI_EX1_CLOSE'\)/);
});

test('Close button is hidden on firewall, browse and knowledge steps', async () => {
  installDom();
  const { ContemplativeInquiryUI } = await import('./ContemplativeInquiryUI.js');
  const ui = new ContemplativeInquiryUI(document.body, { storage: memStorage() });
  ui.open();
  const btn = tid(ui.root, 'contemplative-inquiry-question-close');
  assert.equal(ui._step, 'firewall');
  assert.equal(btn.hidden, true);
  tid(ui.root, 'contemplative-inquiry-come-in').click();
  assert.equal(ui._step, 'question');
  assert.equal(btn.hidden, false);
  tid(ui.root, 'contemplative-inquiry-browse').click();
  assert.equal(ui._step, 'browse');
  assert.equal(btn.hidden, true);
  tid(ui.root, 'contemplative-inquiry-browse-back').click();
  assert.equal(btn.hidden, false);
  tid(ui.root, 'contemplative-inquiry-about').click();
  assert.equal(ui._step, 'knowledge');
  assert.equal(btn.hidden, true);
  tid(ui.root, 'contemplative-inquiry-knowledge-close').click();
  assert.equal(ui._step, 'question');
  assert.equal(btn.hidden, false);
  tid(ui.root, 'contemplative-inquiry-begin-sit').click();
  assert.equal(ui._step, 'invite');
  // Invite step now keeps the visible Close (was Escape-only).
  assert.equal(btn.hidden, false);
  ui.destroy();
});

test('clicking Close dismisses exactly like Escape (same close path, onClose once, card hidden)', async () => {
  const { dispatchOverlayEscape } = await import('../core/overlayEscapeStack.js');

  let escCloses = 0;
  const escUi = await openAtQuestion({ onClose: () => { escCloses += 1; } });
  assert.equal(escUi.isOpen(), true);
  const handled = dispatchOverlayEscape({ key: 'Escape' });
  assert.equal(handled, true);
  assert.equal(escUi.isOpen(), false);
  assert.equal(escCloses, 1);
  const escState = { open: escUi.isOpen(), visible: escUi.root.classList.contains('is-visible'), step: escUi._step };
  escUi.destroy();

  let clickCloses = 0;
  const clickUi = await openAtQuestion({ onClose: () => { clickCloses += 1; } });
  assert.equal(clickUi.isOpen(), true);
  tid(clickUi.root, 'contemplative-inquiry-question-close').click();
  assert.equal(clickUi.isOpen(), false);
  assert.equal(clickCloses, 1);
  const clickState = { open: clickUi.isOpen(), visible: clickUi.root.classList.contains('is-visible'), step: clickUi._step };
  assert.deepEqual(clickState, escState);

  // Escape layer was popped by close(): a later Escape is not consumed by this card.
  assert.equal(dispatchOverlayEscape({ key: 'Escape' }), false);
  assert.equal(clickCloses, 1);

  // Reopening lands back on the question stage with the Close button visible again.
  clickUi.open();
  assert.equal(clickUi._step, 'question');
  assert.equal(tid(clickUi.root, 'contemplative-inquiry-question-close').hidden, false);
  clickUi.destroy();
});

test('invite step keeps a visible Close that dismisses like Escape', async () => {
  const { dispatchOverlayEscape } = await import('../core/overlayEscapeStack.js');

  let closes = 0;
  const ui = await openAtQuestion({ onClose: () => { closes += 1; } });
  tid(ui.root, 'contemplative-inquiry-begin-sit').click();
  assert.equal(ui._step, 'invite');
  const btn = tid(ui.root, 'contemplative-inquiry-question-close');
  assert.ok(btn, 'Close button exists on invite step');
  assert.equal(btn.hidden, false, 'Close button is visible on invite step');
  assert.equal(btn.textContent, 'Close');
  assert.equal(btn.getAttribute('aria-label'), 'Close');
  assert.ok(ui.root.classList.contains('has-question-close'));
  btn.click();
  assert.equal(ui.isOpen(), false, 'Close click dismisses the card from invite');
  assert.equal(closes, 1);
  ui.destroy();

  let escCloses = 0;
  const escUi = await openAtQuestion({ onClose: () => { escCloses += 1; } });
  tid(escUi.root, 'contemplative-inquiry-begin-sit').click();
  assert.equal(escUi._step, 'invite');
  assert.equal(dispatchOverlayEscape({ key: 'Escape' }), true);
  assert.equal(escUi.isOpen(), false, 'Escape still dismisses from invite');
  assert.equal(escCloses, 1);
  escUi.destroy();
});

test('invite step CTA label differs from the question step "Sit for a while" and starts the sit', async () => {
  const slice = JSON.parse(
    readFileSync(join(here, '../locales/slices/contemplative-inquiry-ex1.json'), 'utf8')
  );
  for (const loc of ['en', 'zh', 'ja']) {
    assert.ok(slice[loc].CI_EX1_INVITE_BEGIN, `${loc} has invite CTA`);
    assert.notEqual(slice[loc].CI_EX1_INVITE_BEGIN, slice[loc].CI_EX1_BEGIN_SIT);
  }
  assert.equal(slice.en.CI_EX1_INVITE_BEGIN, 'Begin sitting');

  const ui = await openAtQuestion();
  const questionCta = tid(ui.root, 'contemplative-inquiry-begin-sit');
  assert.equal(questionCta.textContent, slice.en.CI_EX1_BEGIN_SIT);
  questionCta.click();
  assert.equal(ui._step, 'invite');
  const inviteCta = tid(ui.root, 'contemplative-inquiry-begin-sit');
  assert.equal(inviteCta.textContent, slice.en.CI_EX1_INVITE_BEGIN, 'invite CTA shows the distinct label');
  inviteCta.click();
  assert.equal(ui._step, 'sit', 'single invite click starts the sit');
  // Sit step does not show the corner Close (it has End early).
  assert.equal(tid(ui.root, 'contemplative-inquiry-question-close').hidden, true);
  ui.close();
  ui.destroy();
});
