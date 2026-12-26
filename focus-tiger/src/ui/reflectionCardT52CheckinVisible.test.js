/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T5b P1-1: wide Reflection card must keep the end check-in
 * (Ease / Restless / Tired / Skip) inside the card at 1440x900 and 1280x800
 * while the free on-device AI trial entry is shown.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, afterEach, mock, test } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const tigerSrc = readFileSync(join(here, 'TigerReflectionMoment.js'), 'utf8');
const checkInSrc = readFileSync(join(here, 'AwakenCheckInUI.js'), 'utf8');

/** T5b run1, 1440x900, check-in still mounted, trial entry visible. */
const T5B_CARD_TOP = 366;
const T5B_CHECKIN_BOTTOM = 733;
const T5B_CHECKIN_BOTTOM_OFFSET = T5B_CHECKIN_BOTTOM - T5B_CARD_TOP; // 367

function wideCheckInMaxHeight(viewportH) {
  const block = tigerSrc.match(
    /:has\(#awaken-check-in\) \{\s*max-height:\s*min\((\d+)vh, calc\(100dvh - (\d+)px - (\d+)px\)\) !important;[\s\S]*?padding-bottom:\s*(\d+)px !important;/
  );
  assert.ok(block, 'wide check-in max-height rule missing');
  const vh = Number(block[1]);
  const bottom = Number(block[2]);
  const reserve = Number(block[3]);
  const padBottom = Number(block[4]);
  const cap = Math.min((vh / 100) * viewportH, viewportH - bottom - reserve);
  return { cap, padBottom, vh };
}

test('wide card grows and tightens only while the end check-in is mounted', () => {
  assert.match(tigerSrc, /:has\(#awaken-check-in\)/);
  assert.match(
    tigerSrc,
    /max-height: min\(52vh, calc\(100dvh - 76px - 300px\)\) !important;/
  );
  assert.match(tigerSrc, /reflection-step-dots/);
  assert.match(tigerSrc, /aria-hidden/);
  const { vh } = wideCheckInMaxHeight(900);
  assert.ok(vh > 52, `check-in cap ${vh}vh should exceed the resting 52vh`);
});

test('1440x900 and 1280x800 leave the T52 check-in row above the card fold', () => {
  for (const viewportH of [900, 800]) {
    const { cap, padBottom } = wideCheckInMaxHeight(viewportH);
    const visibleBottomOffset = cap - padBottom;
    assert.ok(
      visibleBottomOffset >= T5B_CHECKIN_BOTTOM_OFFSET + 24,
      `${viewportH}px: visible bottom ${visibleBottomOffset} should clear check-in bottom offset ${T5B_CHECKIN_BOTTOM_OFFSET} with margin`
    );
  }
  assert.match(
    tigerSrc,
    /:has\(#awaken-check-in\) \[data-testid="reflection-free-local-ai-trial"\]/
  );
  assert.match(checkInSrc, /footer\.after\(root\)/);
});

test('end check-in auto-dismiss is longer than 10s; shared 10s constant stays', () => {
  assert.match(
    checkInSrc,
    /export const AWAKEN_END_CHECKIN_AUTO_DISMISS_MS = 30_000;/
  );
  assert.match(
    checkInSrc,
    /phase === 'end'\s*\? AWAKEN_END_CHECKIN_AUTO_DISMISS_MS\s*: AWAKEN_AUTO_DISMISS_MS/
  );
  const orchestrator = readFileSync(
    join(here, '../core/InterventionOrchestrator.js'),
    'utf8'
  );
  assert.match(orchestrator, /export const AWAKEN_AUTO_DISMISS_MS = 10_000;/);
});

function makeDom() {
  const byId = new Map();
  function descendants(root, acc = []) {
    for (const c of root.children) {
      acc.push(c);
      descendants(c, acc);
    }
    return acc;
  }
  function matchSimple(node, sel) {
    sel = sel.trim();
    if (!sel || sel === '*') return true;
    const m = sel.match(/^([a-zA-Z][\w-]*)?(.*)$/);
    const tag = m[1];
    const rest = m[2];
    if (tag && node.tagName !== tag.toUpperCase()) return false;
    const parts = rest.match(/\.[\w-]+|#[\w-]+|\[[^\]]+\]/g) || [];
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
      const chain = part.trim().split(/\s+/);
      let scopes = [root];
      for (const step of chain) {
        const next = [];
        for (const sc of scopes) {
          for (const d of descendants(sc)) {
            if (matchSimple(d, step) && !next.includes(d)) next.push(d);
          }
        }
        scopes = next;
      }
      for (const n of scopes) if (!out.includes(n)) out.push(n);
    }
    return out;
  }
  function detach(child) {
    const p = child.parentNode;
    if (p) p.children = p.children.filter((x) => x !== child);
    child.parentNode = null;
  }
  function createElement(tag) {
    const node = {
      tagName: String(tag).toUpperCase(),
      className: '',
      hidden: false,
      dataset: new Proxy(
        {},
        {
          set(t, k, v) {
            t[k] = String(v);
            node.attrs[
              'data-' + String(k).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
            ] = String(v);
            return true;
          }
        }
      ),
      attrs: {},
      children: [],
      parentNode: null,
      style: {
        setProperty(k, v) {
          this[k] = String(v);
        }
      },
      _listeners: {},
      _text: '',
      get textContent() {
        if (node.children.length === 0) return node._text;
        return node._text + node.children.map((c) => c.textContent).join('');
      },
      set textContent(v) {
        node._text = v == null ? '' : String(v);
        node.children = [];
      },
      get parentElement() {
        return node.parentNode;
      },
      get isConnected() {
        let c = node;
        while (c.parentNode) c = c.parentNode;
        return c === doc || c === doc.body || c === doc.head;
      },
      classList: {
        add(...cs) {
          const s = new Set(String(node.className || '').split(/\s+/).filter(Boolean));
          cs.forEach((c) => s.add(c));
          node.className = [...s].join(' ');
        },
        remove(...cs) {
          const s = new Set(String(node.className || '').split(/\s+/).filter(Boolean));
          cs.forEach((c) => s.delete(c));
          node.className = [...s].join(' ');
        },
        contains(c) {
          return String(node.className || '').split(/\s+/).includes(c);
        }
      },
      setAttribute(k, v) {
        node.attrs[k] = String(v);
        if (k === 'id') node.id = String(v);
      },
      getAttribute(k) {
        if (k === 'id') return node._id || null;
        return Object.hasOwn(node.attrs, k) ? node.attrs[k] : null;
      },
      addEventListener(type, fn) {
        (node._listeners[type] ||= []).push(fn);
      },
      dispatch(type, ev = {}) {
        const e = {
          type,
          preventDefault() {},
          stopPropagation() {},
          ...ev
        };
        for (const fn of [...(node._listeners[type] || [])]) fn(e);
        return e;
      },
      click() {
        return node.dispatch('click');
      },
      appendChild(child) {
        detach(child);
        child.parentNode = node;
        node.children.push(child);
        return child;
      },
      append(...cs) {
        cs.forEach((c) => node.appendChild(c));
      },
      after(...cs) {
        const p = node.parentNode;
        if (!p) return;
        const idx = p.children.indexOf(node);
        for (const c of cs) {
          detach(c);
          c.parentNode = p;
          p.children.splice(idx + 1, 0, c);
        }
      },
      insertBefore(child, ref) {
        detach(child);
        child.parentNode = node;
        const idx = ref ? node.children.indexOf(ref) : -1;
        if (idx >= 0) node.children.splice(idx, 0, child);
        else node.children.push(child);
        return child;
      },
      remove() {
        detach(node);
      },
      querySelector(sel) {
        return queryAll(node, sel)[0] ?? null;
      },
      querySelectorAll(sel) {
        return queryAll(node, sel);
      },
      getBoundingClientRect() {
        return { left: 0, top: 0, width: 10, height: 10 };
      }
    };
    Object.defineProperty(node, 'id', {
      get() {
        return node._id || '';
      },
      set(v) {
        if (node._id) byId.delete(node._id);
        node._id = String(v);
        if (v) byId.set(String(v), node);
      }
    });
    node._id = '';
    node.ownerDocument = null;
    return node;
  }
  const doc = {
    createElement,
    getElementById(id) {
      return byId.get(id) ?? null;
    },
    querySelector(sel) {
      return doc.body.querySelector(sel) ?? doc.head.querySelector(sel);
    },
    querySelectorAll(sel) {
      return [...doc.head.querySelectorAll(sel), ...doc.body.querySelectorAll(sel)];
    },
    head: null,
    body: null
  };
  doc.head = createElement('head');
  doc.body = createElement('body');
  return doc;
}

let doc;
beforeEach(() => {
  doc = makeDom();
  globalThis.document = doc;
  globalThis.window = globalThis;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  mock.timers.enable({ apis: ['setTimeout'] });
});
afterEach(() => {
  mock.timers.reset();
});

function mountReflectionShell() {
  const overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  doc.body.appendChild(overlay);
  const refl = doc.createElement('div');
  refl.id = 'tiger-reflection-moment';
  const footer = doc.createElement('div');
  const buttons = doc.createElement('div');
  const cont = doc.createElement('button');
  cont.dataset.testid = 'reflection-continue';
  buttons.appendChild(cont);
  footer.appendChild(buttons);
  const trial = doc.createElement('div');
  trial.dataset.testid = 'reflection-free-local-ai-trial';
  const tail = doc.createElement('div');
  tail.dataset.testid = 'reflection-daily-wisdom';
  refl.append(trial, footer, tail);
  overlay.appendChild(refl);
  return { overlay, refl };
}

test('clicking Ease, Restless, or Tired on the end check-in writes focus-tiger.awaken-check-ins.v1', async () => {
  const { AwakenCheckInUI } = await import('./AwakenCheckInUI.js');
  for (const label of ['ease', 'restless', 'tired']) {
    globalThis.localStorage.removeItem('focus-tiger.awaken-check-ins.v1');
    const { overlay, refl } = mountReflectionShell();
    const ui = new AwakenCheckInUI(overlay);
    assert.equal(ui.tryShow({ phase: 'end', sessionId: 'sit-t52' }), true);
    const row = refl.querySelector('#awaken-check-in');
    assert.ok(row, 'end check-in mounted in Reflection');
    const kids = [...refl.children];
    const footerIndex = kids.findIndex((c) =>
      c.querySelector?.('[data-testid="reflection-continue"]')
    );
    assert.equal(kids[footerIndex + 1], row, 'check-in stays directly after the footer');
    row.querySelector(`[data-testid="awaken-check-in-${label}"]`).click();
    const raw = globalThis.localStorage.getItem('focus-tiger.awaken-check-ins.v1');
    assert.ok(raw, `${label} should write the check-in ledger`);
    const parsed = JSON.parse(raw);
    const rows = Array.isArray(parsed) ? parsed : parsed.entries;
    assert.ok(Array.isArray(rows), 'ledger rows');
    assert.equal(rows.at(-1).label, label);
    assert.equal(rows.at(-1).phase, 'end');
    ui.destroy();
    overlay.remove();
  }
});

test('end check-in is still present after 10s and dismisses at 30s; mid stays on 10s', async () => {
  const { AwakenCheckInUI, AWAKEN_END_CHECKIN_AUTO_DISMISS_MS } = await import(
    './AwakenCheckInUI.js'
  );
  assert.equal(AWAKEN_END_CHECKIN_AUTO_DISMISS_MS, 30_000);
  const { overlay } = mountReflectionShell();
  const ui = new AwakenCheckInUI(overlay, { requestMidSlot: () => true });
  assert.equal(ui.tryShow({ phase: 'end', sessionId: 'sit-end' }), true);
  mock.timers.tick(10_000);
  assert.equal(ui.isVisible(), true, 'end check-in survives the old 10s timeout');
  mock.timers.tick(20_000);
  assert.equal(ui.isVisible(), false, 'end check-in still auto-dismisses at 30s');
  ui.destroy();

  const mid = new AwakenCheckInUI(overlay, {
    requestMidSlot: () => true,
    releaseMidSlot: () => {}
  });
  assert.equal(mid.tryShow({ phase: 'mid', sessionId: 'sit-mid' }), true);
  mock.timers.tick(10_000);
  assert.equal(mid.isVisible(), false, 'mid check-in keeps the 10s contract');
  mid.destroy();
});
