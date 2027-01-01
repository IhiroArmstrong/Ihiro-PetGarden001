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
import {
  readFollowDaylightPreference,
  writeFollowDaylightPreference
} from '../core/zenSpaceBackdrop/zenSpaceBackdropStore.js';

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

test('picker renders tatami default + 3 room + 9 daytime presets + upload + reset, without any [data-group]', () => {
  const doc = fakeDoc();
  const list = doc.createElement('ul');
  doc.body.appendChild(list);
  const section = mountZenSpaceBackdropPicker(list, { radialListOnly: false, doc });
  assert.ok(section);
  assert.equal(list.children[0], section);
  const presets = section.querySelectorAll('.ft-zen-space-picker__preset');
  assert.equal(presets.length, 13);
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

// ---- T125 Circadian Sanctuary ----

function fakeTimers() {
  const timers = new Map();
  let next = 1;
  const cleared = [];
  return {
    timers,
    cleared,
    setIntervalFn: (fn, ms) => {
      const id = next++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearIntervalFn: (id) => {
      cleared.push(id);
      timers.delete(id);
    },
    fire() {
      for (const { fn } of [...timers.values()]) fn();
    }
  };
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function mountWith(doc, extra = {}) {
  const app = doc.createElement('div');
  app.setAttribute('id', 'app');
  doc.body.appendChild(app);
  const ui = new ZenSpaceBackdropUI({
    doc,
    resolveSource: async () => ({ kind: 'preset', mode: 'preset-1', src: '/images/zen-backdrops/zen-room-1.webp' }),
    urlApi: null,
    ...extra
  });
  const root = ui.mount();
  return { app, ui, root };
}

test('T125: daylight layer sits above the image and below the veil; follow daylight ON by default', async () => {
  const doc = fakeDoc();
  const clock = new Date(2026, 11, 27, 18, 30);
  const ft = fakeTimers();
  const { ui, root } = mountWith(doc, {
    storeDeps: { storage: memoryStorage() },
    now: () => clock,
    setIntervalFn: ft.setIntervalFn,
    clearIntervalFn: ft.clearIntervalFn
  });
  await tick();
  const classes = root.children.map((c) => c.className);
  assert.deepEqual(classes, [
    'ft-zen-space-backdrop__image',
    'ft-zen-space-backdrop__daylight',
    'ft-zen-space-backdrop__veil'
  ]);
  assert.equal(root.querySelectorAll('.ft-zen-space-backdrop__daylight-tone').length, 4);
  assert.equal(root.getAttribute('data-follow-daylight'), 'true');
  assert.equal(root.getAttribute('data-circadian-period'), 'evening');
  assert.equal(ft.timers.size, 1);
  assert.equal([...ft.timers.values()][0].ms, 10 * 60 * 1000);
  ui.destroy();
});

test('T125: 10-minute check updates the period only when the clock crosses a boundary; destroy clears the timer', () => {
  const doc = fakeDoc();
  let clock = new Date(2026, 11, 27, 16, 55);
  const ft = fakeTimers();
  const { ui, root } = mountWith(doc, {
    storeDeps: { storage: memoryStorage() },
    now: () => clock,
    setIntervalFn: ft.setIntervalFn,
    clearIntervalFn: ft.clearIntervalFn
  });
  assert.equal(root.getAttribute('data-circadian-period'), 'midday');
  ft.fire();
  assert.equal(root.getAttribute('data-circadian-period'), 'midday');
  clock = new Date(2026, 11, 27, 17, 0);
  ft.fire();
  assert.equal(root.getAttribute('data-circadian-period'), 'evening');
  clock = new Date(2026, 11, 27, 21, 0);
  ft.fire();
  assert.equal(root.getAttribute('data-circadian-period'), 'night');
  clock = new Date(2026, 11, 28, 5, 0);
  ft.fire();
  assert.equal(root.getAttribute('data-circadian-period'), 'morning');
  assert.equal(ft.timers.size, 1);
  ui.destroy();
  assert.equal(ft.timers.size, 0);
  assert.equal(ft.cleared.length, 1);
});

test('T125: turning Follow daylight OFF hides the glow at once, pauses the timer, and turning it ON re-arms', () => {
  const doc = fakeDoc();
  const storage = memoryStorage();
  const ft = fakeTimers();
  const { ui, root } = mountWith(doc, {
    storeDeps: { storage },
    now: () => new Date(2026, 11, 27, 22, 0),
    setIntervalFn: ft.setIntervalFn,
    clearIntervalFn: ft.clearIntervalFn
  });
  assert.equal(root.getAttribute('data-follow-daylight'), 'true');
  assert.equal(root.getAttribute('data-circadian-period'), 'night');
  writeFollowDaylightPreference(storage, false);
  assert.equal(root.getAttribute('data-follow-daylight'), 'false');
  assert.equal(ft.timers.size, 0);
  writeFollowDaylightPreference(storage, true);
  assert.equal(root.getAttribute('data-follow-daylight'), 'true');
  assert.equal(ft.timers.size, 1);
  // A stored OFF preference is honoured on mount and arms no timer.
  ui.destroy();
  writeFollowDaylightPreference(storage, false);
  const again = mountWith(doc, {
    storeDeps: { storage },
    now: () => new Date(2026, 11, 27, 22, 0),
    setIntervalFn: ft.setIntervalFn,
    clearIntervalFn: ft.clearIntervalFn
  });
  assert.equal(again.root.getAttribute('data-follow-daylight'), 'false');
  assert.equal(ft.timers.size, 0);
  again.ui.destroy();
  assert.equal(ft.timers.size, 0);
});

test('T125: picker shows a Follow daylight switch, ON by default, toggling persists and syncs', () => {
  const doc = fakeDoc();
  const storage = memoryStorage();
  const list = doc.createElement('ul');
  doc.body.appendChild(list);
  const section = mountZenSpaceBackdropPicker(list, { radialListOnly: false, doc, storeDeps: { storage } });
  const toggle = section.querySelector('[data-testid="ft-zen-space-follow-daylight"]');
  assert.ok(toggle);
  assert.equal(toggle.getAttribute('role'), 'switch');
  assert.equal(toggle.getAttribute('aria-checked'), 'true');
  // Node tests may run without the generated slice index; slice copy is locked in circadianDaylight.test.js.
  assert.ok(
    ['Follow daylight', 'ZEN_SPACE_BACKDROP_FOLLOW_DAYLIGHT'].includes(
      section.querySelector('.ft-zen-space-picker__switch-label').textContent
    )
  );
  toggle.click();
  assert.equal(toggle.getAttribute('aria-checked'), 'false');
  assert.equal(readFollowDaylightPreference(storage), false);
  assert.equal(section.dataset.followDaylight, 'false');
  toggle.click();
  assert.equal(toggle.getAttribute('aria-checked'), 'true');
  assert.equal(readFollowDaylightPreference(storage), true);
  // Stored OFF is reflected when the picker is rendered again.
  writeFollowDaylightPreference(storage, false);
  const list2 = doc.createElement('ul');
  doc.body.appendChild(list2);
  const section2 = mountZenSpaceBackdropPicker(list2, { radialListOnly: false, doc, storeDeps: { storage } });
  assert.equal(
    section2.querySelector('[data-testid="ft-zen-space-follow-daylight"]').getAttribute('aria-checked'),
    'false'
  );
});

test('T125 CSS: 2s daylight transition, reduced motion disables it, off hides it, idle recede keeps it', () => {
  const css = readFileSync(path.join(here, '..', 'styles', 'zen-space-backdrop.css'), 'utf8');
  assert.match(css, /\.ft-zen-space-backdrop__daylight\s*\{[^}]*pointer-events:\s*none/);
  assert.match(css, /\.ft-zen-space-backdrop__daylight-tone\s*\{[^}]*transition:\s*opacity 2s ease/);
  for (const p of ['morning', 'midday', 'evening', 'night']) {
    assert.match(css, new RegExp("data-circadian-period='" + p + "'"));
  }
  assert.match(
    css,
    /\[data-follow-daylight='false'\] \.ft-zen-space-backdrop__daylight\s*\{[^}]*opacity:\s*0;[^}]*transition:\s*none/
  );
  assert.match(
    css,
    /body\.ft-home-idle-receded #ft-zen-space-backdrop\[data-follow-daylight='true'\] \.ft-zen-space-backdrop__daylight\s*\{[^}]*opacity:\s*1/
  );
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)', css.indexOf('daylight')));
  assert.match(reduced, /\.ft-zen-space-backdrop__daylight,[\s\S]*?transition:\s*none !important/);
});
