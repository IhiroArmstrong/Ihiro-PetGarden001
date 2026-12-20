/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { describe, it, beforeEach, afterEach } from 'node:test';

// Node cannot load Vite "?inline" CSS imports; serve the real CSS text instead.
register(
  'data:text/javascript,' +
    encodeURIComponent(`
      import { readFileSync } from 'node:fs';
      import { fileURLToPath } from 'node:url';
      export function resolve(specifier, context, nextResolve) {
        if (specifier.endsWith('home-zen-lighting.css?inline')) {
          return { url: 'mock-css://home-zen-lighting', shortCircuit: true };
        }
        return nextResolve(specifier, context);
      }
      export function load(url, context, nextLoad) {
        if (url === 'mock-css://home-zen-lighting') {
          const css = readFileSync(new URL('../styles/home-zen-lighting.css', '${import.meta.url}'), 'utf8');
          return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(css) + ';' };
        }
        return nextLoad(url, context);
      }
    `.replace('${import.meta.url}', import.meta.url)),
  import.meta.url
);

const mod = await import('./homeLayoutV2ZenLighting.js');
const {
  resolveZenLightingPeriod,
  syncHomeLayoutV2ZenLighting,
  mountHomeLayoutV2ZenLighting,
  unmountHomeLayoutV2ZenLighting,
  isHomeLayoutV2ZenLightingMounted,
  ZEN_LIGHTING_CLASS,
  ZEN_LIGHTING_STYLE_ID,
  ZEN_LIGHTING_TEST_ID
} = mod;

const CSS = readFileSync(new URL('../styles/home-zen-lighting.css', import.meta.url), 'utf8');

// ---- Minimal DOM stub (no jsdom in this repo) ----
class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.parentNode = null;
    this.childNodes = [];
    this.attributes = new Map();
    this._className = '';
    this.id = '';
    this.textContent = '';
    const self = this;
    this.classList = {
      contains: (c) => self._className.split(/\s+/).includes(c)
    };
  }
  get className() {
    return this._className;
  }
  set className(v) {
    this._className = String(v);
  }
  get children() {
    return this.childNodes;
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) {
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  appendChild(n) {
    n.remove();
    n.parentNode = this;
    this.childNodes.push(n);
    return n;
  }
  insertBefore(n, ref) {
    n.remove();
    const i = this.childNodes.indexOf(ref);
    n.parentNode = this;
    if (i < 0) this.childNodes.push(n);
    else this.childNodes.splice(i, 0, n);
    return n;
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.childNodes.indexOf(this);
    if (i >= 0) this.parentNode.childNodes.splice(i, 1);
    this.parentNode = null;
  }
  descendants() {
    const out = [];
    for (const c of this.childNodes) {
      out.push(c, ...c.descendants());
    }
    return out;
  }
  matches(sel) {
    // supports "#id", ".cls", "tag", and combinations like ".a.b"
    const s = sel.replace(':scope > ', '').trim();
    const id = s.match(/#([\w-]+)/)?.[1];
    if (id && this.id !== id) return false;
    const classes = [...s.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
    return classes.every((c) => this.classList.contains(c));
  }
  querySelector(sel) {
    return this.descendants().find((d) => d.matches(sel)) ?? null;
  }
  querySelectorAll(sel) {
    return this.descendants().filter((d) => d.matches(sel));
  }
}

function makeDoc({ withStage = true } = {}) {
  const doc = {
    createElement: (tag) => new El(tag, doc),
    getElementById(id) {
      if (this.documentElement.id === id) return this.documentElement;
      return this.documentElement.descendants().find((d) => d.id === id) ?? null;
    },
    querySelector(sel) {
      return this.documentElement.querySelector(sel);
    },
    querySelectorAll(sel) {
      const all = this.documentElement.descendants();
      return all.filter((d) => d.matches(sel));
    }
  };
  doc.documentElement = new El('html', doc);
  doc.head = doc.createElement('head');
  doc.body = doc.createElement('body');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.body.className = 'ft-home-layout-v2';
  const app = doc.createElement('div');
  app.id = 'app';
  doc.body.appendChild(app);
  let face = null;
  if (withStage) {
    const stage = doc.createElement('div');
    stage.id = 'ft-home-v2-center-stage';
    face = doc.createElement('div');
    face.className = 'ft-home-v2-center-stage__face';
    const dock = doc.createElement('div');
    dock.className = 'ft-home-v2-center-stage__dock';
    stage.appendChild(face);
    stage.appendChild(dock);
    app.appendChild(stage);
  }
  const overlay = doc.createElement('div');
  overlay.id = 'sprite-overlay';
  app.appendChild(overlay);
  return { doc, app, face, overlay };
}

const at = (h, m = 0) => new Date(2026, 11, 20, h, m, 0);

beforeEach(() => unmountHomeLayoutV2ZenLighting(globalThis.document ?? undefined));
afterEach(() => unmountHomeLayoutV2ZenLighting(globalThis.document ?? undefined));

describe('homeLayoutV2ZenLighting · periods', () => {
  it('maps the existing 4 local time slots to morning/day/evening/night', () => {
    assert.equal(resolveZenLightingPeriod(at(7, 30)), 'morning');
    assert.equal(resolveZenLightingPeriod(at(5, 0)), 'morning');
    assert.equal(resolveZenLightingPeriod(at(11, 59)), 'morning');
    assert.equal(resolveZenLightingPeriod(at(13, 0)), 'day');
    assert.equal(resolveZenLightingPeriod(at(12, 0)), 'day');
    assert.equal(resolveZenLightingPeriod(at(16, 59)), 'day');
    assert.equal(resolveZenLightingPeriod(at(18, 30)), 'evening');
    assert.equal(resolveZenLightingPeriod(at(17, 0)), 'evening');
    assert.equal(resolveZenLightingPeriod(at(21, 59)), 'evening');
    assert.equal(resolveZenLightingPeriod(at(22, 30)), 'night');
    assert.equal(resolveZenLightingPeriod(at(22, 0)), 'night');
    assert.equal(resolveZenLightingPeriod(at(2, 0)), 'night');
    assert.equal(resolveZenLightingPeriod(at(4, 59)), 'night');
  });

  it('updates data-zen-lighting-period when the clock moves', () => {
    const { doc, face } = makeDoc();
    for (const [h, p] of [[7, 'morning'], [13, 'day'], [18, 'evening'], [22, 'night']]) {
      const layer = syncHomeLayoutV2ZenLighting(doc, at(h, 30));
      assert.equal(layer.getAttribute('data-zen-lighting-period'), p);
      assert.equal(face.firstChild, layer);
    }
    assert.equal(doc.querySelectorAll('.' + ZEN_LIGHTING_CLASS).length, 1);
  });
});

describe('homeLayoutV2ZenLighting · mount path', () => {
  it('mounts idempotently on the product path, aria-hidden, before Yin overlay', async () => {
    const { doc, app, face, overlay } = makeDoc();
    const a = mountHomeLayoutV2ZenLighting({ document: doc, now: () => at(7, 30) });
    const b = mountHomeLayoutV2ZenLighting({ document: doc, now: () => at(7, 30) });
    assert.ok(a);
    assert.equal(a, b);
    assert.equal(isHomeLayoutV2ZenLightingMounted(), true);
    assert.equal(doc.querySelectorAll('.' + ZEN_LIGHTING_CLASS).length, 1);
    assert.equal(a.getAttribute('aria-hidden'), 'true');
    assert.equal(a.getAttribute('data-testid'), ZEN_LIGHTING_TEST_ID);
    assert.equal(a.getAttribute('data-zen-lighting-period'), 'morning');
    assert.equal(face.firstChild, a);
    const stage = doc.getElementById('ft-home-v2-center-stage');
    assert.ok(app.children.indexOf(stage) < app.children.indexOf(overlay));
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(doc.getElementById(ZEN_LIGHTING_STYLE_ID));
    assert.match(doc.getElementById(ZEN_LIGHTING_STYLE_ID).textContent, /ft-zen-lighting-breathe/);
    assert.equal(doc.querySelectorAll('#' + ZEN_LIGHTING_STYLE_ID).length, 1);
  });

  it('waits for the stage if it is not built yet, then syncs', () => {
    const { doc } = makeDoc({ withStage: false });
    assert.equal(mountHomeLayoutV2ZenLighting({ document: doc }), null);
    assert.equal(doc.querySelectorAll('.' + ZEN_LIGHTING_CLASS).length, 0);
  });

  it('cleans up layer, styles, timer on unmount', () => {
    const { doc } = makeDoc();
    let cleared = 0;
    let scheduled = null;
    const prevClear = globalThis.clearInterval;
    mountHomeLayoutV2ZenLighting({
      document: doc,
      setIntervalFn: (fn, ms) => {
        scheduled = { fn, ms };
        return 123;
      }
    });
    assert.equal(scheduled.ms, 60_000);
    globalThis.clearInterval = (id) => {
      if (id === 123) cleared += 1;
    };
    try {
      unmountHomeLayoutV2ZenLighting(doc);
    } finally {
      globalThis.clearInterval = prevClear;
    }
    assert.equal(cleared, 1);
    assert.equal(isHomeLayoutV2ZenLightingMounted(), false);
    assert.equal(doc.querySelectorAll('.' + ZEN_LIGHTING_CLASS).length, 0);
    assert.equal(doc.getElementById(ZEN_LIGHTING_STYLE_ID), null);
  });

  it('is wired from the non-DEV v2 chrome injection path', () => {
    const src = readFileSync(new URL('./homeLayoutV2ResponsiveZIndexFix.js', import.meta.url), 'utf8');
    assert.match(src, /import \{ mountHomeLayoutV2ZenLighting \} from '\.\/homeLayoutV2ZenLighting\.js'/);
    assert.match(src, /export function injectHomeLayoutV2ResponsiveZIndexFix\(\) \{[\s\S]*mountHomeLayoutV2ZenLighting\(\)/);
    const chrome = readFileSync(new URL('./homeLayoutV2.js', import.meta.url), 'utf8');
    assert.match(chrome, /if \(enabled\) injectHomeLayoutV2ResponsiveZIndexFix\(\)/);
    const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
    assert.doesNotMatch(main, /ZenLighting/);
  });
});

describe('homeLayoutV2ZenLighting · CSS contract', () => {
  it('only shows on wide >=900px body.ft-home-layout-v2 and never captures pointer', () => {
    assert.match(CSS, /\.ft-home-v2-zen-lighting \{\s*display: none;\s*\}/);
    assert.match(CSS, /@media \(min-width: 900px\)/);
    assert.match(
      CSS,
      /body\.ft-home-layout-v2 \.ft-home-v2-center-stage__face > \.ft-home-v2-zen-lighting \{[^}]*pointer-events: none;/
    );
    assert.doesNotMatch(CSS, /z-index/);
    assert.doesNotMatch(CSS, /max-width/);
  });

  it('defines all four period washes', () => {
    for (const p of ['morning', 'day', 'evening', 'night']) {
      assert.ok(CSS.includes(`[data-zen-lighting-period='${p}']`), p);
    }
  });

  it('prefers-reduced-motion stops the breathing glow but keeps the static wash', () => {
    const i = CSS.indexOf('@media (prefers-reduced-motion: reduce)');
    assert.ok(i > 0);
    const block = CSS.slice(i);
    assert.match(block, /::after \{\s*animation: none;/);
    assert.doesNotMatch(block, /--ft-zen-lighting-wash:\s*none/);
    assert.doesNotMatch(block, /display:\s*none/);
    assert.match(CSS, /animation: ft-zen-lighting-breathe/);
  });
});
