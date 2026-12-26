/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * P1: free-user paid notice must not cover the My Practices list actions
 * (New practice / Import from link or code). While that panel is open the
 * notice docks into the panel header as an in-flow banner; otherwise it keeps
 * the default bottom: 27% body toast. Minimal DOM, no browser.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

function makeEl(tag) {
  const attrs = {};
  const node = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    dataset: {},
    children: [],
    parentNode: null,
    style: {},
    _text: '',
    get textContent() {
      return node._text + node.children.map((c) => c.textContent ?? '').join('');
    },
    set textContent(v) {
      node._text = v == null ? '' : String(v);
      node.children = [];
    },
    setAttribute(k, v) {
      attrs[k] = String(v);
      if (k === 'id') node.id = String(v);
    },
    getAttribute(k) {
      if (k === 'id') return node.id || null;
      if (k === 'class') return node.className || null;
      return Object.hasOwn(attrs, k) ? attrs[k] : null;
    },
    hasAttribute(k) {
      return Object.hasOwn(attrs, k);
    },
    appendChild(c) {
      c.parentNode = node;
      node.children.push(c);
      return c;
    },
    append(...cs) {
      cs.forEach((c) => node.appendChild(c));
    },
    replaceChildren(...cs) {
      node._text = '';
      node.children = [];
      cs.forEach((c) => node.appendChild(c));
    },
    remove() {
      const p = node.parentNode;
      if (p) p.children = p.children.filter((x) => x !== node);
      node.parentNode = null;
    },
    contains(other) {
      let c = other;
      while (c) {
        if (c === node) return true;
        c = c.parentNode;
      }
      return false;
    },
    descendants() {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          out.push(c);
          walk(c);
        }
      };
      walk(node);
      return out;
    },
    querySelector(sel) {
      const cls = sel.startsWith('.') ? sel.slice(1) : null;
      return (
        node.descendants().find((d) =>
          cls
            ? String(d.className || '').split(/\s+/).includes(cls)
            : d.id === sel.slice(1)
        ) ?? null
      );
    },
    querySelectorAll(sel) {
      const one = node.querySelector(sel);
      return one ? [one] : [];
    },
    addEventListener() {},
    removeEventListener() {}
  };
  Object.setPrototypeOf(node, FakeHTMLElement.prototype);
  return node;
}

class FakeHTMLElement {}
globalThis.HTMLElement = FakeHTMLElement;

const doc = {
  createElement: makeEl,
  createTextNode(text) {
    const t = makeEl('#text');
    t.nodeType = 3;
    t._text = String(text);
    return t;
  },
  getElementById(id) {
    for (const root of [doc.head, doc.body]) {
      if (root.id === id) return root;
      const hit = root.descendants().find((n) => n.id === id);
      if (hit) return hit;
    }
    return null;
  },
  querySelectorAll() {
    return [];
  },
  addEventListener() {},
  removeEventListener() {}
};
doc.head = makeEl('head');
doc.body = makeEl('body');
globalThis.document = doc;
globalThis.window = { __supportYin: { open() {} } };

const {
  showFreeUserPaidFeatureNotice,
  hideFreeUserPaidFeatureNotice,
  FREE_USER_PAID_FEATURE_NOTICE_INLINE_PLACEMENT
} = await import('./freeUserPaidFeatureNotice.js');

function buildMyPractices({ open }) {
  const panel = makeEl('div');
  panel.id = 'custom-rituals-library-panel';
  panel.hidden = !open;
  panel.className = open
    ? 'custom-rituals-library-panel is-visible'
    : 'custom-rituals-library-panel';
  panel.setAttribute('role', 'dialog');
  const header = makeEl('div');
  header.className = 'custom-rituals-library-panel__header';
  const body = makeEl('div');
  body.className = 'custom-rituals-library-panel__body';
  const actions = makeEl('div');
  actions.className = 'custom-rituals-library-panel__list-actions-bar';
  body.appendChild(actions);
  const footer = makeEl('div');
  footer.className = 'custom-rituals-library-panel__footer';
  panel.append(header, body, footer);
  doc.body.appendChild(panel);
  return { panel, header, actions };
}

test('My Practices open: notice docks in the panel header, not over the list actions', () => {
  hideFreeUserPaidFeatureNotice();
  const { panel, header, actions } = buildMyPractices({ open: true });
  const root = showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  assert.ok(root);
  assert.equal(root.parentNode, header, 'notice is an in-flow child of the panel header');
  assert.equal(root.dataset.placement, FREE_USER_PAID_FEATURE_NOTICE_INLINE_PLACEMENT);
  assert.equal(actions.contains(root), false, 'notice is not inside the list actions bar');
  assert.equal(doc.body.children.includes(root), false, 'notice is not a fixed body toast');
  assert.ok(panel.contains(root));
  assert.match(root.textContent, /deeper, more complete experience/);
  hideFreeUserPaidFeatureNotice();
  assert.equal(doc.getElementById('free-user-paid-feature-notice'), null, 'hide removes inline notice');
  panel.remove();
});

test('My Practices closed: notice keeps the default body toast placement', () => {
  hideFreeUserPaidFeatureNotice();
  const { panel } = buildMyPractices({ open: false });
  const root = showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  assert.equal(root.parentNode, doc.body);
  assert.equal(root.dataset.placement, undefined);
  hideFreeUserPaidFeatureNotice();
  panel.remove();
});

test('My Practices fading out (not is-visible) keeps the default placement', () => {
  hideFreeUserPaidFeatureNotice();
  const { panel } = buildMyPractices({ open: true });
  panel.className = 'custom-rituals-library-panel';
  const root = showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  assert.equal(root.parentNode, doc.body);
  hideFreeUserPaidFeatureNotice();
  panel.remove();
});

test('no My Practices panel at all: default body toast placement', () => {
  hideFreeUserPaidFeatureNotice();
  const root = showFreeUserPaidFeatureNotice({ visibleMs: 0 });
  assert.equal(root.parentNode, doc.body);
  hideFreeUserPaidFeatureNotice();
});

test('CSS contract: inline placement is static in-flow; default bottom 27% toast unchanged', () => {
  const src = readFileSync(join(here, 'freeUserPaidFeatureNotice.js'), 'utf8');
  const inline = src.match(
    /#\$\{ROOT_ID\}\[data-placement="my-practices-inline"\] \{([\s\S]*?)\n\}/
  );
  assert.ok(inline, 'inline placement rule exists');
  assert.match(inline[1], /position: static;/);
  assert.match(inline[1], /transform: none;/);
  assert.doesNotMatch(inline[1], /position: (fixed|absolute)/);
  const base = src.match(/#\$\{ROOT_ID\} \{([\s\S]*?)\n\}/);
  assert.ok(base);
  assert.match(base[1], /position: fixed;/);
  assert.match(base[1], /bottom: 27%;/);
  assert.match(base[1], /z-index: \$\{Z\.TOAST\};/);
});
