/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Free-user paid notice auto-dismiss (fix/free-paid-notice-dismiss-on-panel-open).
 * Minimal DOM for node:test (no jsdom): ids, classes, attributes, capture-phase
 * document listeners, and a tiny MutationObserver.
 */

import assert from 'node:assert/strict';
import test from 'node:test';

function makeDom() {
  const listeners = [];
  function descendants(root, acc = []) {
    for (const c of root.children) {
      acc.push(c);
      descendants(c, acc);
    }
    return acc;
  }
  function matches(node, sel) {
    sel = sel.trim();
    const m = sel.match(/^([a-zA-Z][\w-]*)?(.*)$/);
    if (m[1] && node.tagName !== m[1].toUpperCase()) return false;
    const parts = m[2].match(/\.[\w-]+|#[\w-]+|\[[^\]]+\]/g) || [];
    for (const p of parts) {
      if (p[0] === '.') {
        if (!String(node.className || '').split(/\s+/).includes(p.slice(1))) return false;
      } else if (p[0] === '#') {
        if (node.id !== p.slice(1)) return false;
      } else {
        const a = p.slice(1, -1).match(/^([\w-]+)(?:=["']?([^"']*)["']?)?$/);
        if (!a) return false;
        const v = node.getAttribute(a[1]);
        if (v == null) return false;
        if (a[2] !== undefined && v !== a[2]) return false;
      }
    }
    return true;
  }
  function queryAll(root, sel) {
    const out = [];
    for (const part of String(sel).split(',')) {
      for (const d of descendants(root)) {
        if (matches(d, part) && !out.includes(d)) out.push(d);
      }
    }
    return out;
  }
  function createElement(tag) {
    const node = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      dataset: {},
      attrs: {},
      children: [],
      parentNode: null,
      style: {},
      _text: '',
      get textContent() {
        return node._text + node.children.map((c) => c.textContent).join('');
      },
      set textContent(v) {
        node._text = v == null ? '' : String(v);
        node.children = [];
      },
      setAttribute(k, v) {
        node.attrs[k] = String(v);
        if (k === 'id') node.id = String(v);
      },
      getAttribute(k) {
        if (k === 'id') return node.id || null;
        if (k === 'class') return node.className || null;
        return Object.hasOwn(node.attrs, k) ? node.attrs[k] : null;
      },
      hasAttribute(k) {
        return node.getAttribute(k) != null;
      },
      appendChild(child) {
        child.remove();
        child.parentNode = node;
        node.children.push(child);
        doc._mutated();
        return child;
      },
      append(...cs) {
        cs.forEach((c) => node.appendChild(c));
      },
      replaceChildren(...cs) {
        node.children.forEach((c) => {
          c.parentNode = null;
        });
        node.children = [];
        node._text = '';
        cs.forEach((c) => node.appendChild(c));
      },
      remove() {
        const p = node.parentNode;
        if (p) p.children = p.children.filter((x) => x !== node);
        node.parentNode = null;
        if (p) doc._mutated();
      },
      contains(other) {
        let c = other;
        while (c) {
          if (c === node) return true;
          c = c.parentNode;
        }
        return false;
      },
      querySelector(sel) {
        return queryAll(node, sel)[0] ?? null;
      },
      querySelectorAll(sel) {
        return queryAll(node, sel);
      },
      addEventListener(type, fn) {
        listeners.push({ node, type, fn, capture: false });
      },
      click() {
        for (const l of listeners.filter((l) => l.node === node && l.type === 'click')) {
          l.fn({ type: 'click', target: node, preventDefault() {}, stopPropagation() {} });
        }
      }
    };
    Object.setPrototypeOf(node, FakeHTMLElement.prototype);
    return node;
  }
  const observers = new Set();
  const doc = {
    nodeType: 9,
    children: [],
    createElement,
    createTextNode(text) {
      const t = createElement('#text');
      t.nodeType = 3;
      t._text = String(text);
      return t;
    },
    getElementById(id) {
      for (const root of [doc.head, doc.body]) {
        if (root.id === id) return root;
        const hit = descendants(root).find((n) => n.id === id);
        if (hit) return hit;
      }
      return null;
    },
    querySelectorAll(sel) {
      return [...queryAll(doc.head, sel), ...queryAll(doc.body, sel)];
    },
    addEventListener(type, fn, capture) {
      listeners.push({ node: doc, type, fn, capture: capture === true });
    },
    removeEventListener(type, fn, capture) {
      const i = listeners.findIndex(
        (l) => l.node === doc && l.type === type && l.fn === fn && l.capture === (capture === true)
      );
      if (i >= 0) listeners.splice(i, 1);
    },
    /** Fire a capture-phase document event (what the browser delivers first). */
    fireCapture(type, target, extra = {}) {
      for (const l of listeners.filter((l) => l.node === doc && l.type === type && l.capture)) {
        l.fn({ type, target, ...extra });
      }
    },
    countDocListeners(type) {
      return listeners.filter((l) => l.node === doc && l.type === type).length;
    },
    _observers: observers,
    _mutated() {
      for (const o of observers) o._pending = true;
    },
    async flushMutations() {
      await new Promise((r) => setTimeout(r, 0));
      for (const o of observers) {
        if (o._pending) {
          o._pending = false;
          o._cb();
        }
      }
    }
  };
  doc.head = createElement('head');
  doc.body = createElement('body');
  return doc;
}

class FakeHTMLElement {}
globalThis.HTMLElement = FakeHTMLElement;

class FakeMutationObserver {
  constructor(cb) {
    this._cb = cb;
    this._pending = false;
  }
  observe() {
    globalThis.document._observers.add(this);
  }
  disconnect() {
    globalThis.document._observers.delete(this);
  }
}

const doc = makeDom();
globalThis.document = doc;
globalThis.MutationObserver = FakeMutationObserver;
let supportYinOpens = 0;
globalThis.window = {
  __supportYin: {
    open() {
      supportYinOpens += 1;
    }
  }
};

const mod = await import('./freeUserPaidFeatureNotice.js');
const {
  showFreeUserPaidFeatureNotice,
  hideFreeUserPaidFeatureNotice,
  FREE_USER_PAID_FEATURE_NOTICE_LINK_TESTID
} = mod;

const notice = () => doc.getElementById('free-user-paid-feature-notice');
const tick = () => new Promise((r) => setTimeout(r, 0));

function outsideButton() {
  const b = doc.createElement('button');
  doc.body.appendChild(b);
  return b;
}

test('notice shows on paid-feature trigger and survives its own opening gesture', async () => {
  hideFreeUserPaidFeatureNotice();
  const rituals = outsideButton();
  // The triggering click is still dispatching when the handler shows the notice.
  showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  assert.ok(notice(), 'notice mounted');
  assert.match(notice().textContent, /deeper, more complete experience/);
  // Same gesture: no new capture-phase pointerdown reaches the listener.
  await tick();
  assert.ok(notice(), 'notice does not dismiss itself on the opening click');
  void rituals;
  hideFreeUserPaidFeatureNotice();
});

test('outside pointerdown (opening another panel) auto-dismisses the notice', async () => {
  showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  await tick();
  const quietTogether = outsideButton();
  doc.fireCapture('pointerdown', quietTogether);
  assert.equal(notice(), null, 'notice dismissed by outside press');
  assert.equal(doc.countDocListeners('pointerdown'), 0, 'pointer listener removed');
  assert.equal(doc.countDocListeners('keydown'), 0, 'key listener removed');
});

test('outside Enter / Space activation auto-dismisses; other keys do not', async () => {
  showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  await tick();
  const other = outsideButton();
  doc.fireCapture('keydown', other, { key: 'Tab' });
  assert.ok(notice(), 'Tab alone keeps the notice');
  doc.fireCapture('keydown', other, { key: 'Enter' });
  assert.equal(notice(), null);
});

test('press inside the notice keeps it; Support Yin click still opens Support Yin', async () => {
  supportYinOpens = 0;
  showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  await tick();
  const link = notice().querySelector('.free-user-paid-feature-notice__link');
  assert.ok(link, 'Support Yin link rendered');
  doc.fireCapture('pointerdown', link);
  assert.ok(notice(), 'press on Support Yin does not dismiss before click');
  link.click();
  assert.equal(supportYinOpens, 1, 'Support Yin opened');
  assert.equal(notice(), null, 'notice closes after Support Yin');
  assert.equal(doc.countDocListeners('pointerdown'), 0);
});

test('manual hide still works and repeated shows do not stack listeners', async () => {
  showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  assert.equal(doc.body.querySelectorAll('#free-user-paid-feature-notice').length, 1);
  assert.equal(doc.countDocListeners('pointerdown'), 1, 'one pointer listener');
  assert.equal(doc.countDocListeners('keydown'), 1, 'one key listener');
  hideFreeUserPaidFeatureNotice();
  assert.equal(notice(), null);
  assert.equal(doc.countDocListeners('pointerdown'), 0);
  assert.equal(doc.countDocListeners('keydown'), 0);
});

test('auto-hide timer still removes the notice and its listeners', async () => {
  showFreeUserPaidFeatureNotice({ visibleMs: 5 });
  assert.ok(notice());
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(notice(), null);
  assert.equal(doc.countDocListeners('pointerdown'), 0);
});

test('a dialog opened programmatically after the notice dismisses it', async () => {
  const already = doc.createElement('div');
  already.setAttribute('role', 'dialog');
  doc.body.appendChild(already);
  showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  await doc.flushMutations();
  await tick();
  assert.ok(notice(), 'dialog already open at baseline does not dismiss');

  const panel = doc.createElement('div');
  panel.id = 'quiet-together-panel';
  panel.setAttribute('role', 'dialog');
  panel.hidden = true;
  doc.body.appendChild(panel);
  await doc.flushMutations();
  assert.ok(notice(), 'hidden panel does not dismiss');

  panel.hidden = false;
  doc._mutated();
  await doc.flushMutations();
  assert.equal(notice(), null, 'newly opened dialog dismisses notice');
  assert.equal(doc.countDocListeners('pointerdown'), 0, 'listeners removed after dialog dismiss');
  hideFreeUserPaidFeatureNotice();
});
