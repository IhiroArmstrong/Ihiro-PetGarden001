/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Phase 1 P2（SCENARIO_TESTS）：
 * 1) Day1 首次造访吹花气泡：不用回归句（Welcome back / おかえりなさい），EN 不夹日文副行；
 * 2) 「Today's direction options were updated」提示条：数秒后自动收起、重复触发重置计时、
 *    打开浮层 / 菜单时立即收起，且本会话不被 sync 重新弹出。
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tInLocale } from '../locales/i18n.js';
import { resolveFlowerBlowWelcomeMessage } from './flowerBlowWelcomeCopy.js';
import {
  TodayDirectionOptionsBannerUI,
  TODAY_DIRECTION_OPTIONS_BANNER_AUTO_DISMISS_MS,
  hasOpenOverlayOrMenu
} from './TodayDirectionOptionsBannerUI.js';

const JA_SCRIPT = /[\u3040-\u30ff\u3400-\u9fff]/;
const SAMPLES = [0, 0.2, 0.4, 0.5, 0.7, 0.99];

function joined(msg) {
  return msg.lines.map((l) => l.text).join('\n');
}

describe('P1 Day1 flower welcome copy', () => {
  it('EN first visit never says "Welcome back" and never carries a Japanese secondary line', () => {
    for (const r of SAMPLES) {
      for (const copyKey of [undefined, 'FLOWER_BLOW_WELCOME_2']) {
        const msg = resolveFlowerBlowWelcomeMessage({
          bilingual: true,
          locale: 'en',
          copyKey,
          random: () => r,
          tInLocale
        });
        assert.equal(msg.lines.length, 1);
        assert.equal(msg.lines[0].role, 'primary');
        assert.doesNotMatch(joined(msg), /welcome back/i);
        assert.doesNotMatch(joined(msg), JA_SCRIPT);
        assert.notEqual(msg.copyKey, 'FLOWER_BLOW_WELCOME_2');
      }
    }
  });

  it('JA first visit never says 「おかえりなさい」 and stays Japanese only', () => {
    for (const r of SAMPLES) {
      const msg = resolveFlowerBlowWelcomeMessage({
        bilingual: true,
        locale: 'ja',
        random: () => r,
        tInLocale
      });
      assert.equal(msg.lines.length, 1);
      assert.doesNotMatch(joined(msg), /おかえり/);
      assert.doesNotMatch(joined(msg), /[A-Za-z]{3,}/);
      assert.match(joined(msg), JA_SCRIPT);
    }
  });

  it('returning users (bubble already seen) can still get the returning copy in EN / JA', () => {
    const keys = new Set();
    for (const r of SAMPLES) {
      keys.add(
        resolveFlowerBlowWelcomeMessage({
          bilingual: false,
          locale: 'en',
          random: () => r,
          tInLocale
        }).copyKey
      );
    }
    assert.equal(keys.has('FLOWER_BLOW_WELCOME_2'), true);

    const en = resolveFlowerBlowWelcomeMessage({
      bilingual: false,
      locale: 'en',
      copyKey: 'FLOWER_BLOW_WELCOME_2',
      tInLocale
    });
    assert.match(joined(en), /^Welcome back\./);
    assert.equal(en.lines.length, 1);

    const ja = resolveFlowerBlowWelcomeMessage({
      bilingual: false,
      locale: 'ja',
      copyKey: 'FLOWER_BLOW_WELCOME_2',
      tInLocale
    });
    assert.match(joined(ja), /^おかえりなさい。/);
    assert.equal(ja.lines.length, 1);
  });
});

// ---------- banner fake DOM ----------

class FakeEl {
  constructor(tagName, doc) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.style = {};
    this.attributes = {};
    this.listeners = {};
    this.hidden = false;
    this.id = '';
    this.className = '';
    const classes = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c))
    };
    this._text = '';
  }
  get textContent() {
    return this._text;
  }
  set textContent(v) {
    this._text = String(v ?? '');
  }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
  }
  getAttribute(k) {
    return k in this.attributes ? this.attributes[k] : null;
  }
  appendChild(c) {
    c.parentElement = this;
    this.children.push(c);
    return c;
  }
  append(...cs) {
    cs.forEach((c) => this.appendChild(c));
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  click() {
    for (const fn of this.listeners.click || []) {
      fn({ preventDefault() {}, stopPropagation() {} });
    }
  }
  contains(n) {
    if (n === this) return true;
    return this.children.some((c) => c.contains(n));
  }
  remove() {
    if (!this.parentElement) return;
    const i = this.parentElement.children.indexOf(this);
    if (i >= 0) this.parentElement.children.splice(i, 1);
    this.parentElement = null;
  }
  *walk() {
    yield this;
    for (const c of this.children) yield* c.walk();
  }
}

function matchesSimple(el, sel) {
  let m;
  if ((m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel))) {
    const v = el.getAttribute(m[1]);
    return m[2] === undefined ? v !== null : v === m[2];
  }
  if ((m = /^#([\w-]+)$/.exec(sel))) return el.id === m[1];
  return false;
}

function installFakeDom() {
  const timers = new Map();
  let nextId = 1;
  const observers = [];
  const doc = {
    createElement: (tag) => new FakeEl(tag, doc),
    getElementById(id) {
      for (const root of [doc.head, doc.body]) {
        for (const el of root.walk()) if (el.id === id) return el;
      }
      return null;
    },
    querySelectorAll(selector) {
      const sels = selector.split(',').map((s) => s.trim());
      const out = [];
      for (const el of doc.body.walk()) {
        if (sels.some((s) => matchesSimple(el, s))) out.push(el);
      }
      return out;
    },
    addEventListener() {},
    removeEventListener() {}
  };
  doc.head = new FakeEl('head', doc);
  doc.body = new FakeEl('body', doc);
  doc.documentElement = doc.body;

  class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb;
      observers.push(this);
      this.active = true;
    }
    observe() {}
    disconnect() {
      this.active = false;
    }
  }

  const win = {
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    }
  };

  const prev = {};
  const globals = {
    document: doc,
    window: win,
    MutationObserver: FakeMutationObserver,
    requestAnimationFrame: (fn) => fn()
  };
  for (const [k, v] of Object.entries(globals)) {
    prev[k] = globalThis[k];
    globalThis[k] = v;
  }

  return {
    doc,
    timers,
    observers,
    flushMutations() {
      for (const o of [...observers]) if (o.active) o.cb([]);
    },
    runTimers(ms) {
      for (const [id, t] of [...timers]) {
        if (t.ms === ms) {
          timers.delete(id);
          t.fn();
        }
      }
    },
    pendingAutoTimers() {
      return [...timers.values()].filter(
        (t) => t.ms === TODAY_DIRECTION_OPTIONS_BANNER_AUTO_DISMISS_MS
      ).length;
    },
    restore() {
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete globalThis[k];
        else globalThis[k] = v;
      }
    }
  };
}

function makeBanner(env) {
  const overlay = env.doc.createElement('div');
  overlay.id = 'ui-overlay';
  env.doc.body.appendChild(overlay);
  return new TodayDirectionOptionsBannerUI(overlay);
}

describe('P1 today-direction options banner auto dismiss', () => {
  it('auto dismisses after the hold time and stays hidden when sync() calls show() again', () => {
    const env = installFakeDom();
    try {
      const banner = makeBanner(env);
      banner.show();
      assert.equal(banner.isVisible(), true);
      assert.equal(banner.element.hidden, false);
      assert.equal(env.pendingAutoTimers(), 1);
      assert.ok(TODAY_DIRECTION_OPTIONS_BANNER_AUTO_DISMISS_MS >= 5000);
      assert.ok(TODAY_DIRECTION_OPTIONS_BANNER_AUTO_DISMISS_MS <= 15000);

      env.runTimers(TODAY_DIRECTION_OPTIONS_BANNER_AUTO_DISMISS_MS);
      assert.equal(banner.isVisible(), false);
      env.runTimers(280); // fade
      assert.equal(banner.element.hidden, true);

      banner.show(); // syncTodayDirectionOptionsBanner re-evaluates
      assert.equal(banner.isVisible(), false);
      assert.equal(banner.element.hidden, true);
      banner.dispose();
    } finally {
      env.restore();
    }
  });

  it('repeated show() resets the auto-dismiss timer instead of stacking timers', () => {
    const env = installFakeDom();
    try {
      const banner = makeBanner(env);
      banner.show();
      banner.show();
      banner.show();
      assert.equal(env.pendingAutoTimers(), 1);
      banner.hide();
      assert.equal(env.pendingAutoTimers(), 0);
      banner.dispose();
      assert.equal(env.timers.size, 0);
    } finally {
      env.restore();
    }
  });

  it('manual dismiss button path (hide) clears the auto timer', () => {
    const env = installFakeDom();
    try {
      const banner = makeBanner(env);
      let dismissed = 0;
      banner.handlers.onDismiss = () => {
        dismissed += 1;
        banner.hide();
      };
      banner.show();
      banner.dismissBtn.click();
      assert.equal(dismissed, 1);
      assert.equal(banner.isVisible(), false);
      assert.equal(env.pendingAutoTimers(), 0);
      banner.dispose();
    } finally {
      env.restore();
    }
  });

  it('opening a dialog / menu while visible hides the banner immediately', () => {
    const env = installFakeDom();
    try {
      const banner = makeBanner(env);
      const dialog = env.doc.createElement('div');
      dialog.setAttribute('role', 'dialog');
      dialog.hidden = true;
      env.doc.body.appendChild(dialog);
      const menu = env.doc.createElement('div');
      menu.id = 'ft-wide-more-menu';
      menu.setAttribute('role', 'menu');
      menu.hidden = true;
      env.doc.body.appendChild(menu);

      banner.show();
      assert.equal(banner.isVisible(), true);
      env.flushMutations();
      assert.equal(banner.isVisible(), true, 'closed overlays do not hide');

      dialog.hidden = false;
      env.flushMutations();
      assert.equal(banner.isVisible(), false);
      assert.equal(banner.element.hidden, true);
      assert.equal(env.pendingAutoTimers(), 0);

      dialog.hidden = true;
      banner.show();
      assert.equal(banner.isVisible(), false, 'suppressed for this session');
      banner.dispose();

      const env2 = installFakeDom();
      try {
        const b2 = makeBanner(env2);
        const m2 = env2.doc.createElement('div');
        m2.id = 'ft-wide-more-menu';
        m2.hidden = true;
        env2.doc.body.appendChild(m2);
        b2.show();
        m2.hidden = false;
        env2.flushMutations();
        assert.equal(b2.isVisible(), false);
        b2.dispose();
      } finally {
        env2.restore();
      }
    } finally {
      env.restore();
    }
  });

  it('does not show over an overlay / menu that is already open', () => {
    const env = installFakeDom();
    try {
      const banner = makeBanner(env);
      const dialog = env.doc.createElement('div');
      dialog.setAttribute('aria-modal', 'true');
      env.doc.body.appendChild(dialog);
      assert.equal(hasOpenOverlayOrMenu(env.doc, banner.element), true);
      banner.show();
      assert.equal(banner.isVisible(), false);
      banner.dispose();
    } finally {
      env.restore();
    }
  });
});
