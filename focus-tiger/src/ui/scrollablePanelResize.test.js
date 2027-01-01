/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clampPanelResizeDimensions,
  cursorForResizeEdge,
  detectResizeEdge,
  initScrollablePanelResize
} from './scrollablePanelResize.js';

/**
 * Minimal DOM stand-in for one panel.
 */
function makePanel({ id, rect, role = 'dialog', matchesSelector = true, glass = true }) {
  const state = { rect: { ...rect } };
  const panel = {
    nodeType: 1,
    id,
    hidden: false,
    isConnected: true,
    parentElement: null,
    scrollHeight: 2000,
    clientHeight: rect.height,
    dataset: {},
    style: {
      cursor: '',
      width: '',
      height: '',
      maxWidth: '',
      maxHeight: '',
      left: '',
      right: '',
      transform: '',
      position: 'fixed'
    },
    classList: { contains: () => false },
    getAttribute: (k) => (k === 'role' ? role : k === 'data-ft-glass-card' && glass ? '1' : null),
    matches: (sel) =>
      sel.includes('#' + id) || (matchesSelector && role === 'dialog' && sel.includes('[role="dialog"]')),
    closest: () => null,
    contains: (n) => n === panel,
    getBoundingClientRect: () => ({ ...state.rect }),
    state
  };
  return panel;
}

function makeEnv(panels) {
  const listeners = new Map();
  const add = (type, fn) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
  };
  const remove = (type, fn) => listeners.get(type)?.delete(fn);
  const rootAttrs = new Map();
  const doc = {
    documentElement: {
      style: { cursor: '' },
      setAttribute: (k, v) => rootAttrs.set(k, v),
      removeAttribute: (k) => rootAttrs.delete(k),
      getAttribute: (k) => rootAttrs.get(k) ?? null
    },
    head: null,
    addEventListener: add,
    removeEventListener: remove,
    querySelectorAll: () => panels,
    getElementById: () => null
  };
  const win = {
    innerWidth: 1440,
    innerHeight: 900,
    getComputedStyle: (el) => ({ overflowY: 'auto', position: 'fixed', zIndex: el?.id === 'ft-wide-more-menu' ? '27' : '20' })
  };
  const emit = (type, ev) => {
    for (const fn of [...(listeners.get(type) ?? [])]) fn(ev);
  };
  return { doc, win, emit, listeners, rootAttrs };
}

function pointer(target, x, y, extra = {}) {
  const calls = { prevented: 0, stopped: 0 };
  return {
    target,
    button: 0,
    clientX: x,
    clientY: y,
    cancelable: true,
    preventDefault() {
      calls.prevented += 1;
    },
    stopPropagation() {
      calls.stopped += 1;
    },
    stopImmediatePropagation() {
      calls.stopped += 1;
    },
    calls,
    ...extra
  };
}

describe('SC-12 scrollablePanelResize pure helpers', () => {
  const rect = { left: 200, top: 100, right: 640, bottom: 560, width: 440, height: 460 };

  it('detects bottom edge, bottom-right corner, bottom-left corner, and interior', () => {
    assert.equal(detectResizeEdge(rect, 420, 556), 'bottom');
    assert.equal(cursorForResizeEdge('bottom'), 'ns-resize');

    assert.equal(detectResizeEdge(rect, 634, 556), 'bottom-right');
    assert.equal(cursorForResizeEdge('bottom-right'), 'nwse-resize');

    assert.equal(detectResizeEdge(rect, 206, 556), 'bottom-left');
    assert.equal(cursorForResizeEdge('bottom-left'), 'nesw-resize');

    // Interior & top edge should not trigger resize
    assert.equal(detectResizeEdge(rect, 420, 300), null);
    assert.equal(detectResizeEdge(rect, 420, 102), null);
    assert.equal(cursorForResizeEdge(null), '');
  });

  it('clamps bottom, bottom-right, and bottom-left drags within min and viewport bounds', () => {
    // Bottom edge: shrinks below min -> clamped to minHeight; grows beyond viewport -> clamped
    const tooSmall = clampPanelResizeDimensions({
      startWidth: 440,
      startHeight: 460,
      startLeft: 200,
      startTop: 100,
      dx: 120,
      dy: -400,
      edge: 'bottom',
      viewportWidth: 1440,
      viewportHeight: 900
    });
    assert.equal(tooSmall.width, 440);
    assert.equal(tooSmall.height, 200);

    const tooTall = clampPanelResizeDimensions({
      startWidth: 440,
      startHeight: 460,
      startLeft: 200,
      startTop: 100,
      dx: 0,
      dy: 900,
      edge: 'bottom',
      viewportWidth: 1440,
      viewportHeight: 900
    });
    assert.equal(tooTall.height, 900 - 100 - 16);

    // Bottom-right corner: adjusts width & height, clamps to viewport right margin
    const br = clampPanelResizeDimensions({
      startWidth: 440,
      startHeight: 460,
      startLeft: 200,
      startTop: 100,
      dx: 2000,
      dy: 100,
      edge: 'bottom-right',
      viewportWidth: 1440,
      viewportHeight: 900
    });
    assert.equal(br.width, 1440 - 200 - 16);
    assert.equal(br.height, 560);

    // Bottom-left corner: expands left while keeping right edge (200+440=640) anchored
    const bl = clampPanelResizeDimensions({
      startWidth: 440,
      startHeight: 460,
      startLeft: 200,
      startTop: 100,
      dx: -80,
      dy: 40,
      edge: 'bottom-left',
      viewportWidth: 1440,
      viewportHeight: 900
    });
    assert.equal(bl.width, 520);
    assert.equal(bl.left, 120);
    assert.equal(bl.left + bl.width, 640);
    assert.equal(bl.height, 500);
  });
});

describe('SC-12 scrollablePanelResize pointer lifecycle', () => {
  it('updates cursor on hover, resizes panel on drag, and cleans up on destroy', () => {
    const listeners = new Map();
    const doc = {
      documentElement: { style: { cursor: '' } },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      },
      emit(type, ev) {
        for (const fn of [...(listeners.get(type) ?? [])]) fn(ev);
      }
    };
    const win = {
      innerWidth: 1440,
      innerHeight: 900,
      getComputedStyle: () => ({ overflowY: 'auto', position: 'fixed' })
    };

    const panel = {
      nodeType: 1,
      id: 'help-center',
      className: 'help-center',
      hidden: false,
      isConnected: true,
      parentElement: null,
      scrollHeight: 900,
      clientHeight: 460,
      dataset: {},
      style: { cursor: '', width: '', height: '', maxWidth: '', maxHeight: '', left: '', right: '', transform: '' },
      classList: { contains: () => false },
      getAttribute: (k) => (k === 'role' ? 'dialog' : null),
      matches: (sel) => sel.includes('#help-center'),
      closest: () => null,
      getBoundingClientRect: () => ({ left: 200, top: 100, right: 640, bottom: 560, width: 440, height: 460 })
    };

    const mgr = initScrollablePanelResize({ doc, win });

    // Hover bottom-right corner -> nwse-resize
    doc.emit('pointermove', { target: panel, clientX: 635, clientY: 556 });
    assert.equal(panel.style.cursor, 'nwse-resize');

    // Hover interior -> restores cursor
    doc.emit('pointermove', { target: panel, clientX: 400, clientY: 300 });
    assert.equal(panel.style.cursor, '');

    // Drag bottom-right corner by (+100, +60)
    let prevented = false;
    doc.emit('pointerdown', {
      target: panel,
      button: 0,
      clientX: 636,
      clientY: 556,
      preventDefault() {
        prevented = true;
      }
    });
    assert.equal(prevented, true);
    assert.equal(mgr.isDragging(), true);

    doc.emit('pointermove', { target: panel, clientX: 736, clientY: 616 });
    assert.equal(panel.style.width, '540px');
    assert.equal(panel.style.height, '520px');

    doc.emit('pointerup', {});
    assert.equal(mgr.isDragging(), false);
    assert.equal(doc.documentElement.style.cursor, '');

    mgr.destroy();
    for (const type of ['pointermove', 'pointerdown', 'pointerup', 'pointercancel']) {
      assert.equal(listeners.get(type)?.size ?? 0, 0);
    }
  });
});

describe('SC-12 residue: Help Center corners and Preferences drawer', () => {
  // Help Center docked right at 1440×900: right edge sits on the 16px viewport margin.
  const helpRect = { left: 1044, top: 130, right: 1424, bottom: 770, width: 380, height: 640 };
  // Preferences drawer #ft-wide-more-menu: role=menu, 400×828.
  const prefRect = { left: 1028, top: 56, right: 1428, bottom: 884, width: 400, height: 828 };

  it('treats the cornerPx square as a corner, including above the thin bottom strip', () => {
    // 14px above the bottom and 14px from the right: previously null -> glass-card grab.
    assert.equal(detectResizeEdge(helpRect, 1410, 756), 'bottom-right');
    assert.equal(cursorForResizeEdge(detectResizeEdge(helpRect, 1410, 756)), 'nwse-resize');
    assert.equal(detectResizeEdge(helpRect, 1058, 756), 'bottom-left');
    assert.equal(cursorForResizeEdge(detectResizeEdge(helpRect, 1058, 756)), 'nesw-resize');
    // Middle of the panel, 14px above the bottom, is still not a resize zone.
    assert.equal(detectResizeEdge(helpRect, 1234, 756), null);
    // Bottom edge strip in the middle stays ns-resize.
    assert.equal(detectResizeEdge(helpRect, 1234, 766), 'bottom');
  });

  it('resolves Help Center corner hover through the backdrop in a rounded corner and never leaves grab', () => {
    const help = makePanel({ id: 'help-center', rect: helpRect });
    const env = makeEnv([help]);
    const backdrop = {
      nodeType: 1,
      id: 'help-center-backdrop',
      parentElement: null,
      closest: () => null,
      matches: () => false,
      getAttribute: () => null
    };
    const mgr = initScrollablePanelResize({ doc: env.doc, win: env.win });

    env.emit('pointermove', pointer(backdrop, 1422, 768));
    assert.equal(help.style.cursor, 'nwse-resize');
    assert.equal(env.rootAttrs.get('data-ft-resize-cursor'), 'nwse-resize');

    env.emit('pointermove', pointer(backdrop, 1046, 768));
    assert.equal(help.style.cursor, 'nesw-resize');
    assert.equal(env.rootAttrs.get('data-ft-resize-cursor'), 'nesw-resize');

    env.emit('pointermove', pointer(help, 1410, 756));
    assert.equal(help.style.cursor, 'nwse-resize');

    env.emit('pointermove', pointer(help, 1234, 767));
    assert.equal(help.style.cursor, 'ns-resize');
    assert.equal(env.rootAttrs.get('data-ft-resize-cursor'), 'ns-resize');

    // Leaving the zones clears the forced cursor.
    env.emit('pointermove', pointer(help, 1234, 400));
    assert.equal(help.style.cursor, '');
    assert.equal(env.rootAttrs.has('data-ft-resize-cursor'), false);
    mgr.destroy();
  });

  it('bottom edge hover over a child topic button still forces ns-resize', () => {
    const help = makePanel({ id: 'help-center', rect: helpRect });
    const env = makeEnv([help]);
    const button = {
      nodeType: 1,
      id: '',
      parentElement: help,
      style: { cursor: '' },
      closest: () => null,
      matches: () => false,
      getAttribute: () => null
    };
    const mgr = initScrollablePanelResize({ doc: env.doc, win: env.win });
    env.emit('pointermove', pointer(button, 1234, 767));
    assert.equal(help.style.cursor, 'ns-resize');
    assert.equal(button.style.cursor, 'ns-resize');
    assert.equal(env.rootAttrs.get('data-ft-resize-cursor'), 'ns-resize');
    mgr.destroy();
  });

  it('Help Center bottom-right drag outward past the panel bounds widens and heightens it, and swallows the trailing outside click', () => {
    const help = makePanel({ id: 'help-center', rect: helpRect });
    const env = makeEnv([help]);
    const mgr = initScrollablePanelResize({ doc: env.doc, win: env.win });
    const backdrop = {
      nodeType: 1,
      id: 'help-center-backdrop',
      parentElement: null,
      closest: () => null,
      matches: () => false,
      getAttribute: () => null
    };

    const down = pointer(help, 1416, 762);
    env.emit('pointerdown', down);
    assert.equal(mgr.isDragging(), true);
    assert.equal(down.calls.stopped > 0, true, 'resize pointerdown must stop glass-card drag-move');

    env.emit('pointermove', pointer(help, 1436, 860));
    assert.equal(help.style.height, '738px');
    assert.equal(help.style.width, '400px');
    assert.equal(help.style.left, '1024px');
    assert.equal(Number.parseInt(help.style.width, 10) > 380, true);

    env.emit('pointerup', pointer(backdrop, 1436, 860));
    assert.equal(mgr.isDragging(), false);

    const click = pointer(backdrop, 1436, 860);
    env.emit('click', click);
    assert.equal(click.calls.stopped > 0, true, 'outside click after resize must not dismiss');
    assert.equal(click.calls.prevented > 0, true);

    // A later ordinary outside click is not swallowed.
    const later = pointer(backdrop, 300, 300);
    env.emit('click', later);
    assert.equal(later.calls.stopped, 0);
    mgr.destroy();
  });

  it('Preferences drawer is resizable: bottom edge and bottom-left corner change height and width from 400×828', () => {
    const pref = makePanel({ id: 'ft-wide-more-menu', rect: prefRect, role: 'menu', matchesSelector: false });
    const env = makeEnv([pref]);
    const mgr = initScrollablePanelResize({ doc: env.doc, win: env.win });

    env.emit('pointermove', pointer(pref, 1228, 880));
    assert.equal(pref.style.cursor, 'ns-resize');
    assert.notEqual(pref.style.cursor, 'grab');

    env.emit('pointermove', pointer(pref, 1034, 878));
    assert.equal(pref.style.cursor, 'nesw-resize');
    env.emit('pointermove', pointer(pref, 1042, 870));
    assert.equal(pref.style.cursor, 'nesw-resize');
    env.emit('pointermove', pointer(pref, 1422, 878));
    assert.equal(pref.style.cursor, 'nwse-resize');

    // Bottom edge drag upward shrinks height.
    env.emit('pointerdown', pointer(pref, 1228, 880));
    assert.equal(mgr.isDragging(), true);
    env.emit('pointermove', pointer(pref, 1228, 730));
    env.emit('pointerup', pointer(pref, 1228, 730));
    assert.equal(pref.style.height, '678px');
    assert.equal(pref.style.width, '');

    // Bottom-left corner drag leftward widens and moves the left edge.
    pref.state.rect = { left: 1028, top: 56, right: 1428, bottom: 734, width: 400, height: 678 };
    env.emit('pointerdown', pointer(pref, 1034, 728));
    assert.equal(mgr.isDragging(), true);
    env.emit('pointermove', pointer(pref, 934, 760));
    env.emit('pointerup', pointer(pref, 934, 760));
    assert.equal(pref.style.width, '500px');
    assert.equal(pref.style.maxWidth, 'none');
    assert.equal(pref.style.left, '928px');
    assert.equal(pref.style.height, '710px');
    mgr.destroy();
  });
});
