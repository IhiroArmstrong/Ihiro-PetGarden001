/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T136-K1b: compact left-rail "Where you are" drawer + lower left-rail A Quiet Reflection.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  HOME_V2_WHERE_MORE_DRAWER_ID,
  HOME_V2_WHERE_MORE_TOGGLE_TESTID,
  ensureHomeV2WhereMoreDrawer,
  expandHomeV2WhereMoreDrawer,
  isHomeV2WhereMoreDrawerOpen,
  releaseHomeV2WhereMoreDrawer
} from './homeV2WhereMoreDrawer.js';
import {
  HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID,
  syncHomeV2LeftQuietReflection,
  unmountHomeV2LeftQuietReflection
} from './homeV2LeftQuietReflectionMount.js';
import { QUIET_REFLECTION_ROOT_CLASS } from './QuietReflectionCardUI.js';
import { setLocale } from '../locales/i18n.js';

class El {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.parentElement = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.listeners = new Map();
    this.className = '';
    this.id = '';
    this.hidden = false;
    this._text = '';
  }
  get textContent() {
    if (this.children.length) return this.children.map((c) => c.textContent).join('');
    return this._text;
  }
  set textContent(v) {
    this._text = v == null ? '' : String(v);
    this.children = [];
  }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) {
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  appendChild(child) {
    child.parentNode?.removeChild?.(child);
    child.parentNode = this;
    child.parentElement = this;
    this.children.push(child);
    if (child.id) this.ownerDocument._ids.set(child.id, child);
    return child;
  }
  append(...nodes) {
    for (const n of nodes) this.appendChild(n);
  }
  insertBefore(child, ref) {
    if (!ref) return this.appendChild(child);
    child.parentNode?.removeChild?.(child);
    const i = this.children.indexOf(ref);
    child.parentNode = this;
    child.parentElement = this;
    if (i < 0) this.children.push(child);
    else this.children.splice(i, 0, child);
    if (child.id) this.ownerDocument._ids.set(child.id, child);
    return child;
  }
  removeChild(child) {
    const i = this.children.indexOf(child);
    if (i >= 0) this.children.splice(i, 1);
    child.parentNode = null;
    child.parentElement = null;
    return child;
  }
  remove() {
    this.parentNode?.removeChild?.(this);
    if (this.id) this.ownerDocument._ids.delete(this.id);
  }
  get nextSibling() {
    if (!this.parentNode) return null;
    const i = this.parentNode.children.indexOf(this);
    return this.parentNode.children[i + 1] || null;
  }
  get nextElementSibling() {
    return this.nextSibling;
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  click() {
    for (const fn of this.listeners.get('click') || []) fn({ stopPropagation() {} });
  }
  matches(sel) {
    if (sel.startsWith('#')) return this.id === sel.slice(1);
    const m = sel.match(/^\[data-testid="([^"]+)"\]$/);
    if (m) return this.dataset.testid === m[1];
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    return false;
  }
  querySelector(sel) {
    for (const c of this.children) {
      if (c.matches(sel)) return c;
      const hit = c.querySelector(sel);
      if (hit) return hit;
    }
    return null;
  }
  querySelectorAll(sel) {
    const out = [];
    for (const c of this.children) {
      if (c.matches(sel)) out.push(c);
      out.push(...c.querySelectorAll(sel));
    }
    return out;
  }
}

function makeDoc() {
  const doc = {
    _ids: new Map(),
    createElement: (tag) => new El(doc, tag),
    getElementById: (id) => doc._ids.get(id) || null,
    addEventListener() {},
    removeEventListener() {}
  };
  doc.documentElement = doc.createElement('html');
  doc.head = doc.createElement('head');
  doc.body = doc.createElement('body');
  doc.documentElement.append(doc.head, doc.body);
  doc.querySelector = (sel) => doc.documentElement.querySelector(sel);
  return doc;
}

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

describe('T136-K1b Where more drawer', () => {
  it('starts collapsed, toggles open/closed, and keeps all three sections inside', () => {
    const doc = makeDoc();
    const scroll = doc.createElement('div');
    scroll.className = 'ft-home-v2-where-detail-scroll';
    doc.body.appendChild(scroll);
    const stage = doc.createElement('p');
    const goals = doc.createElement('section');
    goals.className = 'growth-journey-detail__goals';
    const notebook = doc.createElement('section');
    notebook.className = 'growth-journey-detail__notebook';
    const paper = doc.createElement('section');
    paper.className = 'growth-journey-detail__paper';
    scroll.append(stage, goals, notebook, paper);

    const drawer = ensureHomeV2WhereMoreDrawer(scroll, [goals, notebook, paper]);
    assert.equal(drawer.id, HOME_V2_WHERE_MORE_DRAWER_ID);
    assert.equal(drawer.hidden, true, 'collapsed by default');
    assert.deepEqual(drawer.children, [goals, notebook, paper]);
    assert.equal(stage.parentElement, scroll, 'stage stays visible outside the drawer');

    const toggle = scroll.querySelector(`[data-testid="${HOME_V2_WHERE_MORE_TOGGLE_TESTID}"]`);
    assert.ok(toggle);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(toggle.getAttribute('aria-controls'), HOME_V2_WHERE_MORE_DRAWER_ID);

    toggle.click();
    assert.equal(drawer.hidden, false);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');

    // Re-ensure (re-render) keeps the user's open state and does not duplicate the toggle.
    ensureHomeV2WhereMoreDrawer(scroll, [goals, notebook, paper]);
    assert.equal(drawer.hidden, false);
    assert.equal(
      scroll.querySelectorAll(`[data-testid="${HOME_V2_WHERE_MORE_TOGGLE_TESTID}"]`).length,
      1
    );

    toggle.click();
    assert.equal(drawer.hidden, true);
    assert.equal(isHomeV2WhereMoreDrawerOpen(doc), false);
    assert.equal(expandHomeV2WhereMoreDrawer(doc), true);
    assert.equal(drawer.hidden, false);

    const root = doc.createElement('div');
    const close = doc.createElement('button');
    root.appendChild(close);
    releaseHomeV2WhereMoreDrawer(scroll, root, close);
    assert.deepEqual(root.children, [goals, notebook, paper, close]);
    assert.equal(scroll.querySelector(`#${HOME_V2_WHERE_MORE_DRAWER_ID}`), null);
  });

  it('toggle label is translated in EN and JA from the dedicated slice', async () => {
    const slice = JSON.parse(
      readFileSync(new URL('../locales/slices/t136-k1b-left-rail-quiet-reflection.json', import.meta.url), 'utf8')
    );
    for (const locale of ['en', 'zh', 'ja']) {
      assert.ok(slice[locale].T136_K1B_WHERE_MORE_TOGGLE);
      assert.ok(slice[locale].T136_K1B_WHERE_MORE_TOGGLE_ARIA);
    }
    assert.doesNotMatch(slice.en.T136_K1B_WHERE_MORE_TOGGLE, /zen|meditat|sacred|spirit|pray|buddh|divine|soul/i);
    await setLocale('ja');
    const doc = makeDoc();
    const scroll = doc.createElement('div');
    doc.body.appendChild(scroll);
    ensureHomeV2WhereMoreDrawer(scroll, []);
    const toggle = scroll.querySelector(`[data-testid="${HOME_V2_WHERE_MORE_TOGGLE_TESTID}"]`);
    assert.equal(toggle.textContent.replace('⌄', ''), slice.ja.T136_K1B_WHERE_MORE_TOGGLE);
    await setLocale('en');
  });
});

describe('T136-K1b left-rail Quiet Reflection mount', () => {
  it('mounts one card below Where you are and stays idempotent across syncs', () => {
    const doc = makeDoc();
    const prevDoc = globalThis.document;
    globalThis.document = doc;
    try {
      const left = doc.createElement('div');
      left.id = 'ft-home-v2-left';
      doc._ids.set(left.id, left);
      const where = doc.createElement('div');
      where.id = 'ft-home-v2-skeleton-left-where';
      doc._ids.set(where.id, where);
      doc.body.appendChild(left);
      left.appendChild(where);

      const storage = memStorage();
      const first = syncHomeV2LeftQuietReflection(doc, { storage });
      assert.ok(first && first.root);
      const host = doc.getElementById(HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID);
      assert.equal(where.nextElementSibling, host);
      assert.equal(host.querySelectorAll(`.${QUIET_REFLECTION_ROOT_CLASS}`).length, 1);

      const second = syncHomeV2LeftQuietReflection(doc, { storage });
      assert.equal(second, first, 'same card reused');
      assert.equal(host.querySelectorAll(`.${QUIET_REFLECTION_ROOT_CLASS}`).length, 1);
      assert.equal(left.children.filter((c) => c.id === HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID).length, 1);

      unmountHomeV2LeftQuietReflection(doc);
      assert.equal(doc.getElementById(HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID), null);
    } finally {
      globalThis.document = prevDoc;
    }
  });

  it('keeps the lower A Quiet Reflection host from shrinking when the Where drawer expands (P2)', () => {
    const mount = readFileSync(new URL('./homeV2LeftQuietReflectionMount.js', import.meta.url), 'utf8');
    const selector = '#' + '$' + '{HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} {';
    const at = mount.indexOf(selector);
    const close = at < 0 ? -1 : mount.indexOf('}', at + selector.length);
    const hostRule = at < 0 || close < 0 ? null : [null, mount.slice(at + selector.length, close)];
    assert.ok(hostRule, 'host rule present');
    const body = hostRule[1].replace(/\/\*[\s\S]*?\*\//g, '');
    // The host is a scroll container, so its automatic minimum size is 0: any
    // flex-shrink would let the expanded drawer squash the collapsed card (~48px).
    assert.match(body, /flex:\s*0 0 auto;/);
    assert.doesNotMatch(body, /flex-shrink:\s*[1-9]/);
    assert.doesNotMatch(body, /flex:\s*\d+\s+[1-9]/);
    // Expanded card still caps at ~46% of the rail (minus 4px slack so JA both-expanded
    // does not spill ~3px past the rail) and scrolls inside itself.
    assert.match(body, /max-height:\s*calc\(100vh - var\(--ft-v2-top, 64px\) - var\(--ft-v2-bottom, 88px\) - 410px\);/);
    assert.match(body, /overflow-y:\s*auto;/);
    // The upper Where card stays the flexible, scrollable region.
    const skeleton = readFileSync(new URL('./homeLayoutV2DesignFreezeSkeleton.js', import.meta.url), 'utf8');
    assert.match(
      skeleton,
      /#\$\{HOME_V2_SKELETON_LEFT_WHERE_ID\} \{\s*flex: 1 1 auto;\s*display: flex;\s*flex-direction: column;\s*min-height: 0;\s*overflow: hidden;/
    );
  });

  it('does not touch the right rail or Thought Drop Inner Mirror shortcut', () => {
    const mount = readFileSync(new URL('./homeV2LeftQuietReflectionMount.js', import.meta.url), 'utf8');
    assert.doesNotMatch(mount, /ft-home-v2-right|ConfideToYinUI|SimpleSitUI/);
  });
});
