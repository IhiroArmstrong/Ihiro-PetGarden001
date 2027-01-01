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
