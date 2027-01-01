/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { appendQuietRoomDeskOrnaments } from './QuietRoomDeskOrnamentsUI.js';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { QUIET_ROOM_DESK_ORNAMENTS_TESTID } from './QuietRoomDeskOrnamentsUI.js';
import {
  QUIET_ROOM_DESK_ORNAMENTS_LAYER_Z_INDEX,
  QUIET_ROOM_DESK_ORNAMENTS_NEUTRAL_PERIOD,
  bootstrapQuietRoomDeskOrnaments,
  resolveQuietRoomDeskOrnamentsHost
} from './quietRoomDeskOrnamentsBootstrap.js';

const here = dirname(fileURLToPath(import.meta.url));

function matches(node, selector) {
  if (!node || node.nodeType !== 1) return false;
  let m = /^\[data-testid="([^"]+)"\]$/.exec(selector);
  if (m) return node.attributes['data-testid'] === m[1];
  m = /^\[data-circadian-period\]$/.exec(selector);
  if (m) return Object.hasOwn(node.attributes, 'data-circadian-period');
  m = /^#([\w-]+)$/.exec(selector);
  if (m) return node.attributes.id === m[1];
  return false;
}

function makeDoc() {
  const doc = { nodeType: 9, _notify() {}, _notifyAttr() {} };
  const byId = new Map();
  function createElement(tag) {
    const listeners = new Map();
    const node = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      ownerDocument: doc,
      parentNode: null,
      childNodes: [],
      attributes: {},
      style: {},
      className: '',
      hidden: false,
      _text: '',
      get id() {
        return this.attributes.id || '';
      },
      set id(v) {
        this.attributes.id = String(v);
        byId.set(String(v), this);
      },
      get textContent() {
        if (this.childNodes.length === 0) return this._text;
        return this.childNodes.map((c) => c.textContent).join('');
      },
      set textContent(v) {
        this.childNodes = [];
        this._text = String(v ?? '');
      },
      appendChild(child) {
        if (child.parentNode) child.parentNode.removeChild(child);
        child.parentNode = this;
        this.childNodes.push(child);
        doc._notify();
        return child;
      },
      removeChild(child) {
        const i = this.childNodes.indexOf(child);
        if (i >= 0) this.childNodes.splice(i, 1);
        child.parentNode = null;
        doc._notify();
        return child;
      },
      setAttribute(k, v) {
        const prev = this.attributes[k];
        this.attributes[k] = String(v);
        if (k === 'id') byId.set(String(v), this);
        if (prev !== String(v)) doc._notifyAttr(this, k);
      },
      getAttribute(k) {
        return Object.hasOwn(this.attributes, k) ? this.attributes[k] : null;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const list = listeners.get(type) || [];
        const i = list.indexOf(fn);
        if (i >= 0) list.splice(i, 1);
      },
      listenerCount() {
        let n = 0;
        for (const list of listeners.values()) n += list.length;
        for (const c of this.childNodes) n += c.listenerCount ? c.listenerCount() : 0;
        return n;
      },
      querySelectorAll(selector) {
        const out = [];
        const walk = (n) => {
          for (const c of n.childNodes) {
            if (matches(c, selector)) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
      }
    };
    return node;
  }
  doc.createElement = createElement;
  doc.body = createElement('body');
  doc.head = createElement('head');
  doc.documentElement = createElement('html');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.getElementById = (id) => byId.get(id) || null;
  doc.querySelector = (s) => doc.documentElement.querySelector(s);
  doc.querySelectorAll = (s) => doc.documentElement.querySelectorAll(s);
  doc._observers = [];
  doc._notify = () => {
    for (const o of [...doc._observers]) if (o.childList) o.cb();
  };
  doc._notifyAttr = (node, attr) => {
    for (const o of [...doc._observers]) {
      if (!o.childList && o.targets.includes(node) && (!o.filter || o.filter.includes(attr))) o.cb();
    }
  };
  return doc;
}

class FakeMutationObserver {
  constructor(cb) {
    this.cb = cb;
    this.targets = [];
    this.childList = false;
    this.filter = null;
    this.disconnected = false;
    FakeMutationObserver.instances.push(this);
  }
  observe(target, init = {}) {
    this.doc = target.ownerDocument || target;
    this.targets.push(target);
    this.childList = Boolean(init.childList);
    this.filter = init.attributeFilter || null;
    this.doc._observers.push(this);
  }
  disconnect() {
    this.disconnected = true;
    if (this.doc) this.doc._observers = this.doc._observers.filter((o) => o !== this);
  }
}
FakeMutationObserver.instances = [];

function makeTimers() {
  const timers = new Map();
  let seq = 0;
  return {
    timers,
    setInterval(fn) {
      seq += 1;
      timers.set(seq, fn);
      return seq;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    tick() {
      for (const fn of [...timers.values()]) fn();
    }
  };
}

function makeLocale() {
  const listeners = new Set();
  return {
    listeners,
    onLocaleChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    emit() {
      for (const fn of [...listeners]) fn('ja');
    }
  };
}

function setup({ stage = true, app = true, backdrop = true, period = 'morning', follow = 'true' } = {}) {
  const doc = makeDoc();
  let appEl = null;
  if (app) {
    appEl = doc.createElement('div');
    appEl.id = 'app';
    doc.body.appendChild(appEl);
  }
  let backdropEl = null;
  if (backdrop && appEl) {
    backdropEl = doc.createElement('div');
    backdropEl.id = 'ft-zen-space-backdrop';
    if (period) backdropEl.setAttribute('data-circadian-period', period);
    if (follow) backdropEl.setAttribute('data-follow-daylight', follow);
    appEl.appendChild(backdropEl);
  }
  let stageEl = null;
  if (stage && appEl) {
    stageEl = doc.createElement('div');
    stageEl.id = 'ft-home-v2-center-stage';
    appEl.appendChild(stageEl);
  }
  const timers = makeTimers();
  const locale = makeLocale();
  const winListeners = new Map();
  const win = {
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type) || [];
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
    count() {
      let n = 0;
      for (const list of winListeners.values()) n += list.length;
      return n;
    }
  };
  const options = {
    document: doc,
    MutationObserver: FakeMutationObserver,
    setInterval: timers.setInterval,
    clearInterval: timers.clearInterval,
    onLocaleChange: locale.onLocaleChange,
    window: win,
    readFollowDaylight: () => true
  };
  return { doc, appEl, stageEl, backdropEl, timers, locale, win, options };
}

function ornamentsIn(doc) {
  return doc.documentElement.querySelectorAll('[data-testid="' + QUIET_ROOM_DESK_ORNAMENTS_TESTID + '"]');
}

describe('quietRoomDeskOrnamentsBootstrap (T130-K2)', () => {
it("SC-03: repeated home bootstraps leave the center stage clear", () => {
    const env = setup();
    const first = bootstrapQuietRoomDeskOrnaments(env.options);
    const handle = bootstrapQuietRoomDeskOrnaments(env.options);

    assert.equal(handle.mounted, false);
    assert.equal(handle.getElement(), null);
    assert.equal(ornamentsIn(env.doc).length, 0);
    assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornaments-toggle"]').length, 0);
    for (const i of [0, 1, 2]) {
      assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornament-slot-' + i + '"]').length, 0);
    }

    first.refresh();
    handle.refresh();

    assert.equal(first.mounted, false);
    assert.equal(first.getElement(), null);
    assert.equal(ornamentsIn(env.doc).length, 0);
    assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornaments-toggle"]').length, 0);
    for (const i of [0, 1, 2]) {
      assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornament-slot-' + i + '"]').length, 0);
    }

    assert.equal(resolveQuietRoomDeskOrnamentsHost(env.doc), env.stageEl);
    handle.destroy();
  });

it("SC-03: late stage and fallback hosts remain free of desk keepsakes", () => {
    const env = setup({ stage: false, app: false });
    const handle = bootstrapQuietRoomDeskOrnaments(env.options);
    assert.equal(handle.mounted, false);
    const app = env.doc.createElement('div');
    app.id = 'app';
    env.doc.body.appendChild(app);
    handle.refresh();
    assert.equal(resolveQuietRoomDeskOrnamentsHost(env.doc), app);

    assert.equal(handle.mounted, false);
    assert.equal(handle.getElement(), null);
    assert.equal(ornamentsIn(env.doc).length, 0);
    assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornaments-toggle"]').length, 0);
    for (const i of [0, 1, 2]) {
      assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornament-slot-' + i + '"]').length, 0);
    }

    const stage = env.doc.createElement('div');
    stage.id = 'ft-home-v2-center-stage';
    app.appendChild(stage);
    handle.refresh();
    assert.equal(resolveQuietRoomDeskOrnamentsHost(env.doc), stage);

    assert.equal(handle.mounted, false);
    assert.equal(handle.getElement(), null);
    assert.equal(ornamentsIn(env.doc).length, 0);
    assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornaments-toggle"]').length, 0);
    for (const i of [0, 1, 2]) {
      assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornament-slot-' + i + '"]').length, 0);
    }

    handle.destroy();
  });

it("SC-03: daylight changes preserve the room backdrop without adding desk keepsakes", () => {
    const env = setup();
    const handle = bootstrapQuietRoomDeskOrnaments(env.options);
    for (const period of ['morning', 'evening', 'night', 'midday']) {
      env.backdropEl.setAttribute('data-circadian-period', period);
      env.timers.tick();
      handle.refresh();
      assert.equal(env.backdropEl.getAttribute('data-circadian-period'), period);

      assert.equal(handle.mounted, false);
      assert.equal(handle.getElement(), null);
      assert.equal(ornamentsIn(env.doc).length, 0);
      assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornaments-toggle"]').length, 0);
      for (const i of [0, 1, 2]) {
        assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornament-slot-' + i + '"]').length, 0);
      }

    }
    assert.equal(env.backdropEl.parentNode, env.appEl);
    handle.destroy();
  });

it("SC-03: removes an existing desk overlay and creates no listeners or timers", () => {
    const env = setup();
    const old = appendQuietRoomDeskOrnaments(env.stageEl, { document: env.doc, observeDaylight: false, translate: (key) => key });
    assert.equal(ornamentsIn(env.doc).length, 1);
    const handle = bootstrapQuietRoomDeskOrnaments(env.options);

    assert.equal(handle.mounted, false);
    assert.equal(handle.getElement(), null);
    assert.equal(ornamentsIn(env.doc).length, 0);
    assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornaments-toggle"]').length, 0);
    for (const i of [0, 1, 2]) {
      assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornament-slot-' + i + '"]').length, 0);
    }

    assert.equal(old.element.parentNode, null);
    env.locale.emit();
    assert.equal(env.locale.listeners.size, 0);
    assert.equal(env.timers.timers.size, 0);
    assert.equal(env.win.count(), 0);
    handle.destroy();
    handle.destroy();
    assert.equal(env.doc._observers.length, 0);
    const again = bootstrapQuietRoomDeskOrnaments(env.options);
    assert.notEqual(again, handle);
    assert.equal(again.mounted, false);
    assert.equal(ornamentsIn(env.doc).length, 0);
    again.destroy();
  });

it("SC-03: the primary home action remains the only stage control", () => {
    const env = setup();
    const begin = env.doc.createElement('button');
    begin.id = 'ft-home-begin-practice';
    env.stageEl.appendChild(begin);
    const handle = bootstrapQuietRoomDeskOrnaments(env.options);

    assert.equal(handle.mounted, false);
    assert.equal(handle.getElement(), null);
    assert.equal(ornamentsIn(env.doc).length, 0);
    assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornaments-toggle"]').length, 0);
    for (const i of [0, 1, 2]) {
      assert.equal(env.doc.querySelectorAll('[data-testid="quiet-room-desk-ornament-slot-' + i + '"]').length, 0);
    }

    assert.deepEqual(env.stageEl.childNodes, [begin]);
    assert.equal(begin.parentNode, env.stageEl);
    assert.equal(begin.hidden, false);
    handle.destroy();
  });

  it('is wired from index.html next to the Three Breaths bootstrap', () => {
    const html = readFileSync(join(here, '../../index.html'), 'utf8');
    const tag = '<script type="module" src="/src/ui/quietRoomDeskOrnamentsBootstrap.js"></script>';
    assert.equal(html.split(tag).length - 1, 1);
    assert.ok(html.indexOf(tag) > html.indexOf('/src/ui/threeBreathsQuickSessionBootstrap.js'));
  });

  it('importing the module in Node has no side effects', () => {
    assert.equal(typeof window, 'undefined');
    assert.equal(typeof bootstrapQuietRoomDeskOrnaments, 'function');
  });
});
