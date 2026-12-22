/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 2 — preferencePanelWideDock (minimal DOM/window stubs, no jsdom).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  syncPreferencePanelDock,
  resetPreferencePanelDragGeometry,
  onPreferencePanelOpen,
  installPreferencePanelDockListener
} from './preferencePanelWideDock.js';
import { GLASS_CARD_ELEMENT_IDS } from './glassCardDeck.js';

function makeStyle(initial = {}) {
  const props = { ...initial };
  return {
    props,
    setProperty(name, value) { props[name] = String(value); },
    removeProperty(name) { const old = props[name]; delete props[name]; return old ?? ''; },
    getPropertyValue(name) { return props[name] ?? ''; },
    get zIndex() { return props['z-index'] ?? ''; },
    set zIndex(v) { props['z-index'] = String(v); }
  };
}

function makeClassList(tokens = []) {
  const set = new Set(tokens);
  return {
    contains: (t) => set.has(t),
    add: (t) => set.add(t),
    remove: (t) => set.delete(t)
  };
}

function makePanel({ embed, hidden = false, style = {} } = {}) {
  return {
    dataset: embed === undefined ? {} : { prefSheetEmbed: embed },
    hidden,
    style: makeStyle(style),
    ownerDocument: null
  };
}

/** Document stub holding a few glass-card elements by id. */
function makeDoc({ bodyClasses = [], ids = [] } = {}) {
  const els = new Map();
  for (const id of ids) els.set(id, { id, style: makeStyle() });
  return {
    els,
    body: { classList: makeClassList(bodyClasses) },
    getElementById(id) { return els.get(id) ?? null; }
  };
}

function makeWindow(innerWidth) {
  const listeners = [];
  return {
    innerWidth,
    listeners,
    addEventListener(type, fn) { if (type === 'resize') listeners.push(fn); },
    removeEventListener(type, fn) {
      const i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    },
    resize() { for (const fn of [...listeners]) fn(); }
  };
}

function withGlobals(globals, fn) {
  const prev = {};
  for (const [k, v] of Object.entries(globals)) {
    prev[k] = Object.getOwnPropertyDescriptor(globalThis, k);
    if (v === undefined) delete globalThis[k];
    else Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  }
  try { return fn(); } finally {
    for (const [k, d] of Object.entries(prev)) {
      if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
    }
  }
}

const DRAG = { left: '10px', top: '20px', right: '30px', bottom: '40px', transform: 'none', margin: '5px' };

test('syncPreferencePanelDock maps viewport width to dock placement', () => {
  const cases = [
    [1440, 'right'],
    [1280, 'right'],
    [900, 'right'],
    [899, 'bottom'],
    [480, 'bottom'],
    [479, 'center'],
    [0, 'center']
  ];
  for (const [width, expected] of cases) {
    withGlobals({ window: makeWindow(width) }, () => {
      const panel = makePanel();
      syncPreferencePanelDock(panel);
      assert.equal(panel.dataset.dock, expected, `width ${width}`);
    });
  }
});

test('syncPreferencePanelDock without window treats width as 0 (center)', () => {
  withGlobals({ window: undefined }, () => {
    const panel = makePanel();
    syncPreferencePanelDock(panel);
    assert.equal(panel.dataset.dock, 'center');
  });
});

test('resetPreferencePanelDragGeometry clears drag-time inline geometry only', () => {
  const panel = makePanel({ style: { ...DRAG, opacity: '0.5', 'z-index': '7' } });
  resetPreferencePanelDragGeometry(panel);
  for (const key of Object.keys(DRAG)) {
    assert.equal(Object.hasOwn(panel.style.props, key), false, key);
  }
  assert.equal(panel.style.props.opacity, '0.5');
  assert.equal(panel.style.props['z-index'], '7');
});

test('onPreferencePanelOpen resets geometry, syncs dock and brings the deck card to front', () => {
  const doc = makeDoc({ ids: [GLASS_CARD_ELEMENT_IDS['help-center'], GLASS_CARD_ELEMENT_IDS.presence] });
  withGlobals({ window: makeWindow(1440), document: doc }, () => {
    const panel = makePanel({ style: DRAG });
    onPreferencePanelOpen(panel, 'help-center');
    for (const key of Object.keys(DRAG)) assert.equal(Object.hasOwn(panel.style.props, key), false, key);
    assert.equal(panel.dataset.dock, 'right');
    const help = doc.els.get(GLASS_CARD_ELEMENT_IDS['help-center']);
    const other = doc.els.get(GLASS_CARD_ELEMENT_IDS.presence);
    assert.notEqual(help.style.zIndex, '');
    assert.notEqual(help.style.zIndex, other.style.zIndex, 'front card differs from the rest');
    assert.ok(Number(help.style.zIndex) > Number(other.style.zIndex));
  });
});

test('onPreferencePanelOpen uses panel.ownerDocument when present', () => {
  const globalDoc = makeDoc({ ids: [GLASS_CARD_ELEMENT_IDS.presence] });
  const ownerDoc = makeDoc({ ids: [GLASS_CARD_ELEMENT_IDS.presence] });
  withGlobals({ window: makeWindow(700), document: globalDoc }, () => {
    const panel = makePanel();
    panel.ownerDocument = ownerDoc;
    onPreferencePanelOpen(panel, 'journey');
    assert.equal(panel.dataset.dock, 'bottom');
    assert.notEqual(ownerDoc.els.get(GLASS_CARD_ELEMENT_IDS.presence).style.zIndex, '');
    assert.equal(globalDoc.els.get(GLASS_CARD_ELEMENT_IDS.presence).style.zIndex, '');
  });
});

test('onPreferencePanelOpen inside the pref-sheet embed (body class) only clears z-index', () => {
  const doc = makeDoc({ bodyClasses: ['ft-pref-sheet-embed'], ids: [GLASS_CARD_ELEMENT_IDS.presence] });
  withGlobals({ window: makeWindow(1440), document: doc }, () => {
    const panel = makePanel({ style: { ...DRAG, 'z-index': '99' } });
    onPreferencePanelOpen(panel, 'journey');
    assert.equal(Object.hasOwn(panel.style.props, 'z-index'), false);
    assert.equal(Object.hasOwn(panel.style.props, 'left'), false, 'drag geometry still reset');
    assert.equal(panel.dataset.dock, undefined, 'dock not synced in embed');
    assert.equal(doc.els.get(GLASS_CARD_ELEMENT_IDS.presence).style.zIndex, '', 'deck untouched');
  });
});

test('onPreferencePanelOpen with data-pref-sheet-embed=1 behaves like the embed', () => {
  const doc = makeDoc({ ids: [GLASS_CARD_ELEMENT_IDS.presence] });
  withGlobals({ window: makeWindow(1440), document: doc }, () => {
    const panel = makePanel({ embed: '1', style: { 'z-index': '42' } });
    onPreferencePanelOpen(panel, 'journey');
    assert.equal(Object.hasOwn(panel.style.props, 'z-index'), false);
    assert.equal(panel.dataset.dock, undefined);
  });
  withGlobals({ window: makeWindow(1440), document: doc }, () => {
    const panel = makePanel({ embed: '0' });
    onPreferencePanelOpen(panel, 'journey');
    assert.equal(panel.dataset.dock, 'right', 'embed flag other than 1 is not embed');
  });
});

test('resize listener resets geometry and resyncs dock while the panel is visible', () => {
  const win = makeWindow(1440);
  withGlobals({ window: win }, () => {
    const panel = makePanel();
    let syncs = 0;
    const dispose = installPreferencePanelDockListener(panel, () => { syncs += 1; });
    assert.equal(win.listeners.length, 1);
    panel.style.props.left = '5px';
    win.resize();
    assert.equal(syncs, 1);
    assert.equal(Object.hasOwn(panel.style.props, 'left'), false);
    dispose();
    assert.equal(win.listeners.length, 0);
    win.resize();
    assert.equal(syncs, 1, 'disposed listener no longer fires');
  });
});

test('resize listener ignores hidden panels and embedded panels', () => {
  const win = makeWindow(1440);
  withGlobals({ window: win }, () => {
    let syncs = 0;
    const hidden = makePanel({ hidden: true, style: { left: '1px' } });
    installPreferencePanelDockListener(hidden, () => { syncs += 1; });
    win.resize();
    assert.equal(syncs, 0);
    assert.equal(hidden.style.props.left, '1px');

    const embedded = makePanel({ embed: '1', style: { left: '1px' } });
    installPreferencePanelDockListener(embedded, () => { syncs += 1; });
    win.resize();
    assert.equal(syncs, 0);
    assert.equal(embedded.style.props.left, '1px');
  });
});

test('installPreferencePanelDockListener without window returns a no-op disposer', () => {
  withGlobals({ window: undefined }, () => {
    const dispose = installPreferencePanelDockListener(makePanel(), () => {});
    assert.equal(typeof dispose, 'function');
    dispose();
  });
  withGlobals({ window: {} }, () => {
    const dispose = installPreferencePanelDockListener(makePanel(), () => {});
    assert.equal(typeof dispose, 'function');
    dispose();
  });
});
