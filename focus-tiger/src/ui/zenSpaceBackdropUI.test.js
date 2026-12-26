/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { ZenSpaceBackdropUI, ZEN_SPACE_BACKDROP_ELEMENT_ID } from './ZenSpaceBackdropUI.js';
import {
  mountZenSpaceBackdropPicker,
  shouldShowZenSpaceBackdropPicker
} from './ZenSpaceBackdropPickerUI.js';

const here = path.dirname(fileURLToPath(import.meta.url));

class FakeEl {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentElement = null;
    this.attrs = {};
    this.dataset = {};
    this.listeners = {};
    this.style = {};
    this.hidden = false;
    this.textContent = '';
    this.id = '';
    this.className = '';
    const classes = new Set();
    this.classList = {
      add: (...n) => n.forEach((x) => classes.add(x)),
      remove: (...n) => n.forEach((x) => classes.delete(x)),
      contains: (x) => classes.has(x)
    };
    this._classes = classes;
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  get isConnected() {
    let n = this;
    while (n) {
      if (n._isRoot) return true;
      n = n.parentElement;
    }
    return false;
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) {
    return k in this.attrs ? this.attrs[k] : null;
  }
  removeAttribute(k) {
    delete this.attrs[k];
    if (k === 'src') delete this.src;
  }
  appendChild(c) {
    c.parentElement = this;
    this.children.push(c);
    return c;
  }
  append(...cs) {
    cs.forEach((c) => this.appendChild(c));
  }
  insertBefore(node, ref) {
    if (node.parentElement) node.parentElement._detach(node);
    const i = ref ? this.children.indexOf(ref) : -1;
    node.parentElement = this;
    if (i < 0) this.children.push(node);
    else this.children.splice(i, 0, node);
    return node;
  }
  _detach(node) {
    const i = this.children.indexOf(node);
    if (i >= 0) this.children.splice(i, 1);
  }
  remove() {
    this.parentElement?._detach(this);
    this.parentElement = null;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  dispatch(type, extra = {}) {
    for (const fn of this.listeners[type] || []) fn({ type, target: this, stopPropagation() {}, preventDefault() {}, ...extra });
  }
  click() {
    this.dispatch('click');
  }
  _all() {
    return this.children.flatMap((c) => [c, ...c._all()]);
  }
  _matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    if (sel.startsWith('#')) return this.id === sel.slice(1);
    const ds = sel.match(/^\[data-testid="([^"]+)"\]$/);
    if (ds) return this.dataset.testid === ds[1];
    return false;
  }
  querySelector(sel) {
    return this._all().find((c) => c._matches(sel)) ?? null;
  }
  querySelectorAll(sel) {
    return this._all().filter((c) => c._matches(sel));
  }
}

function fakeDoc() {
  const doc = {
    createElement: (tag) => new FakeEl(tag, doc),
    getElementById: (id) => {
      for (const root of [doc.body]) {
        if (root.id === id) return root;
        const hit = root._all().find((c) => c.id === id);
        if (hit) return hit;
      }
      return null;
    }
  };
  doc.body = new FakeEl('body', doc);
  doc.body._isRoot = true;
  return doc;
}

function tick() {
  return new Promise((r) => setTimeout(r, 0));
}

test('backdrop mounts as the first child (bottom layer) of #app', async () => {
  const doc = fakeDoc();
  const app = doc.createElement('div');
  app.id = 'app';
  app.setAttribute('id', 'app');
  const canvas = doc.createElement('canvas');
  canvas.id = 'scene-canvas';
  app.appendChild(canvas);
  doc.body.appendChild(app);

  const ui = new ZenSpaceBackdropUI({
    doc,
    resolveSource: async () => ({ kind: 'preset', mode: 'preset-1', src: '/images/zen-backdrops/zen-room-1.webp' }),
    urlApi: null
  });
  const root = ui.mount();
  await tick();
  assert.equal(root.id, ZEN_SPACE_BACKDROP_ELEMENT_ID);
  assert.equal(app.firstChild, root);
  assert.equal(app.children[1], canvas);
  assert.equal(root.getAttribute('aria-hidden'), 'true');
  const img = root.querySelector('.ft-zen-space-backdrop__image');
  assert.equal(img.src, '/images/zen-backdrops/zen-room-1.webp');
  assert.ok(root.querySelector('.ft-zen-space-backdrop__veil'));
  // Idempotent: second mount does not duplicate.
  ui.mount();
  assert.equal(app.children.filter((c) => c.id === ZEN_SPACE_BACKDROP_ELEMENT_ID).length, 1);
  ui.destroy();
});

test('custom blob uses an object URL and revokes the previous one on switch and destroy', async () => {
  const doc = fakeDoc();
  const app = doc.createElement('div');
  app.setAttribute('id', 'app');
  doc.body.appendChild(app);
  let n = 0;
  const revoked = [];
  const urlApi = {
    createObjectURL: () => 'blob:zen-' + ++n,
    revokeObjectURL: (u) => revoked.push(u)
  };
  let source = { kind: 'custom', mode: 'custom', blob: { size: 1 } };
  const ui = new ZenSpaceBackdropUI({ doc, resolveSource: async () => source, urlApi });
  ui.mount();
  await tick();
  const img = ui.img;
  assert.equal(img.src, 'blob:zen-1');
  source = { kind: 'custom', mode: 'custom', blob: { size: 2 } };
  await ui.refresh();
  assert.equal(img.src, 'blob:zen-2');
  assert.deepEqual(revoked, ['blob:zen-1']);
  source = { kind: 'preset', mode: 'preset-2', src: '/images/zen-backdrops/zen-room-2.webp' };
  await ui.refresh();
  assert.equal(img.src, '/images/zen-backdrops/zen-room-2.webp');
  assert.deepEqual(revoked, ['blob:zen-1', 'blob:zen-2']);
  source = { kind: 'custom', mode: 'custom', blob: { size: 3 } };
  await ui.refresh();
  ui.destroy();
  assert.deepEqual(revoked, ['blob:zen-1', 'blob:zen-2', 'blob:zen-3']);
  assert.equal(app.children.length, 0);
});

test('backdrop CSS: fixed bottom layer, cover, lower-center crop, idle recede hides veil', () => {
  const css = readFileSync(path.join(here, '..', 'styles', 'zen-space-backdrop.css'), 'utf8');
  assert.match(css, /#ft-zen-space-backdrop\s*\{[^}]*position:\s*fixed/);
  assert.match(css, /#ft-zen-space-backdrop\s*\{[^}]*z-index:\s*var\(--z-wash/);
  assert.match(css, /#ft-zen-space-backdrop\s*\{[^}]*pointer-events:\s*none/);
  assert.match(css, /object-fit:\s*cover/);
  assert.match(css, /object-position:\s*50% 62%/);
  assert.match(css, /body\.ft-home-idle-receded #ft-zen-space-backdrop \.ft-zen-space-backdrop__veil\s*\{[^}]*opacity:\s*0/);
});

test('bootstrap is loaded from index.html and mounts without touching main.js', () => {
  const html = readFileSync(path.join(here, '..', '..', 'index.html'), 'utf8');
  assert.match(html, /zenSpaceBackdropBootstrap\.js/);
});

test('picker visibility: full menu and Preferences sheet only', () => {
  assert.equal(shouldShowZenSpaceBackdropPicker({ radialListOnly: false, activeListGroup: null }), true);
  assert.equal(shouldShowZenSpaceBackdropPicker({ radialListOnly: true, activeListGroup: 'MENU_GROUP_PREFERENCES' }), true);
  assert.equal(shouldShowZenSpaceBackdropPicker({ radialListOnly: true, activeListGroup: 'MENU_GROUP_PRACTICE' }), false);
});

test('picker renders 3 presets + upload + reset, without any [data-group]', () => {
  const doc = fakeDoc();
  const list = doc.createElement('ul');
  doc.body.appendChild(list);
  const section = mountZenSpaceBackdropPicker(list, { radialListOnly: false, doc });
  assert.ok(section);
  assert.equal(list.children[0], section);
  const presets = section.querySelectorAll('.ft-zen-space-picker__preset');
  assert.equal(presets.length, 3);
  assert.equal(presets.filter((b) => b.getAttribute('aria-pressed') === 'true').length, 1);
  assert.equal(presets[0].getAttribute('aria-pressed'), 'true');
  const file = section.querySelector('[data-testid="ft-zen-space-file"]');
  assert.equal(file.type, 'file');
  assert.equal(file.accept, 'image/png,image/jpeg,image/webp');
  assert.equal(file.hidden, true);
  assert.ok(section.querySelector('[data-testid="ft-zen-space-upload"]'));
  assert.ok(section.querySelector('[data-testid="ft-zen-space-restore-default"]'));
  assert.ok(section.querySelector('[data-testid="ft-zen-space-remove-custom"]'));
  const status = section.querySelector('[data-testid="ft-zen-space-status"]');
  assert.equal(status.getAttribute('role'), 'status');
  assert.ok(status.className.includes('samatia-notice-box'));
  const withGroup = [section, ...section._all()].filter((el) => 'group' in el.dataset || 'data-group' in el.attrs);
  assert.equal(withGroup.length, 0);
  assert.equal(section.className.includes('ft-wide-more__section'), false);
});

test('picker is skipped on non-Preferences radial group sheets', () => {
  const doc = fakeDoc();
  const list = doc.createElement('ul');
  const out = mountZenSpaceBackdropPicker(list, {
    radialListOnly: true,
    activeListGroup: 'MENU_GROUP_RECORDS',
    doc
  });
  assert.equal(out, null);
  assert.equal(list.children.length, 0);
});

test('WideIdleMoreMenu wires the picker after rendering its list', () => {
  const src = readFileSync(path.join(here, 'WideIdleMoreMenu.js'), 'utf8');
  assert.match(src, /mountZenSpaceBackdropPicker\(this\.listEl/);
});
