/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * SC-12 · Site-wide mouse edge / corner drag-resize for scrollable panels.
 *
 * Allows users to drag:
 *  - bottom edge         -> ns-resize   (height)
 *  - bottom-right corner -> nwse-resize (width + height)
 *  - bottom-left corner  -> nesw-resize (width + height, right edge anchored)
 *
 * Keeps panels clamped inside the viewport with sensible min/max bounds and
 * never disrupts internal vertical scrolling or top header close buttons.
 */

import { isExcludedFromPanelStack, isPanelVisible, TRACKED_PANEL_SELECTOR } from './panelFocusStackManager.js';

export const RESIZE_EDGE_PX = 12;
export const RESIZE_CORNER_PX = 18;
export const DEFAULT_MIN_WIDTH = 280;
export const DEFAULT_MIN_HEIGHT = 200;
export const DEFAULT_VIEWPORT_MARGIN = 16;

const INTERACTIVE_CHILD_SELECTOR =
  'button, a, input, textarea, select, label, summary, [role="button"], [contenteditable="true"]';

/**
 * @typedef {'bottom' | 'bottom-right' | 'bottom-left'} ResizeEdge
 */

/**
 * Pure hit-test helper for panel bottom edge and bottom corners.
 *
 * @param {{ left: number, top: number, right: number, bottom: number, width: number, height: number }} rect
 * @param {number} clientX
 * @param {number} clientY
 * @param {{ edgePx?: number, cornerPx?: number }} [opts]
 * @returns {ResizeEdge | null}
 */
export function detectResizeEdge(rect, clientX, clientY, opts = {}) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  const edgePx = typeof opts.edgePx === 'number' ? opts.edgePx : RESIZE_EDGE_PX;
  const cornerPx = typeof opts.cornerPx === 'number' ? opts.cornerPx : RESIZE_CORNER_PX;
  const outerSlack = 3;

  const withinX = clientX >= rect.left - outerSlack && clientX <= rect.right + outerSlack;
  const nearBottom = clientY >= rect.bottom - edgePx && clientY <= rect.bottom + outerSlack;
  if (!withinX || !nearBottom) return null;

  if (clientX >= rect.right - cornerPx) return 'bottom-right';
  if (clientX <= rect.left + cornerPx) return 'bottom-left';
  return 'bottom';
}

/**
 * Map a ResizeEdge to its CSS cursor value.
 *
 * @param {ResizeEdge | null} edge
 * @returns {string}
 */
export function cursorForResizeEdge(edge) {
  if (edge === 'bottom-right') return 'nwse-resize';
  if (edge === 'bottom-left') return 'nesw-resize';
  if (edge === 'bottom') return 'ns-resize';
  return '';
}

/**
 * Pure dimension clamping helper for edge/corner drags.
 *
 * @param {{
 *   startWidth: number,
 *   startHeight: number,
 *   startLeft: number,
 *   startTop?: number,
 *   dx: number,
 *   dy: number,
 *   edge: ResizeEdge,
 *   viewportWidth: number,
 *   viewportHeight: number,
 *   minWidth?: number,
 *   minHeight?: number,
 *   margin?: number
 * }} params
 * @returns {{ width: number, height: number, left: number, maxHeight: number }}
 */
export function clampPanelResizeDimensions(params) {
  const {
    startWidth,
    startHeight,
    startLeft,
    startTop = 0,
    dx,
    dy,
    edge,
    viewportWidth,
    viewportHeight
  } = params;
  const margin = typeof params.margin === 'number' ? params.margin : DEFAULT_VIEWPORT_MARGIN;
  const minWidth = typeof params.minWidth === 'number' ? params.minWidth : DEFAULT_MIN_WIDTH;
  const minHeight = typeof params.minHeight === 'number' ? params.minHeight : DEFAULT_MIN_HEIGHT;

  const vpMaxWidth = Math.max(minWidth, viewportWidth - margin * 2);
  const vpMaxHeight = Math.max(minHeight, viewportHeight - margin * 2);
  const topBoundedMaxHeight = Math.max(
    minHeight,
    Math.min(vpMaxHeight, viewportHeight - Math.max(margin, startTop) - margin)
  );

  const clampedHeight = Math.min(
    topBoundedMaxHeight,
    Math.max(minHeight, Math.round(startHeight + dy))
  );

  if (edge === 'bottom') {
    return {
      width: Math.round(startWidth),
      height: clampedHeight,
      left: Math.round(startLeft),
      maxHeight: vpMaxHeight
    };
  }

  if (edge === 'bottom-right') {
    const rightBoundMaxW = Math.max(
      minWidth,
      Math.min(vpMaxWidth, viewportWidth - Math.max(margin, startLeft) - margin)
    );
    const width = Math.min(rightBoundMaxW, Math.max(minWidth, Math.round(startWidth + dx)));
    return {
      width,
      height: clampedHeight,
      left: Math.round(startLeft),
      maxHeight: vpMaxHeight
    };
  }

  // bottom-left: keep right edge anchored while expanding/shrinking leftward.
  const rightEdge = startLeft + startWidth;
  const leftBoundMaxW = Math.max(minWidth, Math.min(vpMaxWidth, rightEdge - margin));
  const width = Math.min(leftBoundMaxW, Math.max(minWidth, Math.round(startWidth - dx)));
  const left = Math.max(margin, Math.round(rightEdge - width));
  return {
    width,
    height: clampedHeight,
    left,
    maxHeight: vpMaxHeight
  };
}

/**
 * @param {unknown} node
 * @returns {node is HTMLElement}
 */
function isElement(node) {
  return Boolean(node && typeof node === 'object' && /** @type {Node} */ (node).nodeType === 1);
}

/**
 * @param {Element | null | undefined} el
 * @param {Window | null} win
 * @returns {boolean}
 */
export function isResizableScrollablePanel(el, win = typeof window !== 'undefined' ? window : null) {
  if (!isElement(el) || isExcludedFromPanelStack(el) || !isPanelVisible(el)) return false;
  if (el.getAttribute('data-resizable-panel') === 'false') return false;
  if (el.getAttribute('data-resizable-panel') === 'true') return true;
  const matchesTracked = typeof el.matches === 'function' && el.matches(TRACKED_PANEL_SELECTOR);
  if (!matchesTracked) return false;
  if (el.scrollHeight > el.clientHeight) return true;
  if (win && typeof win.getComputedStyle === 'function') {
    const cs = win.getComputedStyle(el);
    if (cs && (cs.overflowY === 'auto' || cs.overflowY === 'scroll' || cs.overflow === 'auto' || cs.overflow === 'scroll')) {
      return true;
    }
  }
  const inlineOverflowY = /** @type {HTMLElement} */ (el).style?.overflowY || '';
  if (inlineOverflowY === 'auto' || inlineOverflowY === 'scroll') return true;
  return true;
}

/**
 * @param {Element | null} startEl
 * @param {Window | null} win
 * @returns {HTMLElement | null}
 */
function findClosestResizablePanel(startEl, win) {
  let cur = startEl;
  while (isElement(cur)) {
    if (isExcludedFromPanelStack(cur)) return null;
    if (isResizableScrollablePanel(cur, win)) return /** @type {HTMLElement} */ (cur);
    cur = cur.parentElement;
  }
  return null;
}

/**
 * Initialize site-wide mouse drag-resize on scrollable feature panels.
 *
 * @param {{
 *   doc?: Document,
 *   win?: Window,
 *   edgePx?: number,
 *   cornerPx?: number,
 *   minWidth?: number,
 *   minHeight?: number,
 *   margin?: number
 * }} [options]
 */
export function initScrollablePanelResize(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
  const win = options.win ?? (typeof window !== 'undefined' ? window : null);
  const edgePx = typeof options.edgePx === 'number' ? options.edgePx : RESIZE_EDGE_PX;
  const cornerPx = typeof options.cornerPx === 'number' ? options.cornerPx : RESIZE_CORNER_PX;
  const minWidth = typeof options.minWidth === 'number' ? options.minWidth : DEFAULT_MIN_WIDTH;
  const minHeight = typeof options.minHeight === 'number' ? options.minHeight : DEFAULT_MIN_HEIGHT;
  const margin = typeof options.margin === 'number' ? options.margin : DEFAULT_VIEWPORT_MARGIN;

  let destroyed = false;
  /** @type {HTMLElement | null} */
  let hoveredPanel = null;
  let hoveredPrevCursor = '';

  /**
   * @type {{
   *   panel: HTMLElement,
   *   edge: ResizeEdge,
   *   startX: number,
   *   startY: number,
   *   startWidth: number,
   *   startHeight: number,
   *   startLeft: number,
   *   startTop: number,
   *   canShiftLeft: boolean,
   *   prevRootCursor: string
   * } | null}
   */
  let drag = null;

  function clearHoverCursor() {
    if (hoveredPanel) {
      hoveredPanel.style.cursor = hoveredPrevCursor;
      hoveredPanel = null;
      hoveredPrevCursor = '';
    }
  }

  function endDrag() {
    if (!drag) return;
    delete drag.panel.dataset.ftResizing;
    if (doc?.documentElement) {
      doc.documentElement.style.cursor = drag.prevRootCursor;
    }
    drag = null;
  }

  /** @param {PointerEvent} event */
  function onPointerMove(event) {
    if (destroyed) return;
    if (drag) {
      const vpW = win?.innerWidth || 1440;
      const vpH = win?.innerHeight || 900;
      const next = clampPanelResizeDimensions({
        startWidth: drag.startWidth,
        startHeight: drag.startHeight,
        startLeft: drag.startLeft,
        startTop: drag.startTop,
        dx: event.clientX - drag.startX,
        dy: event.clientY - drag.startY,
        edge: drag.edge,
        viewportWidth: vpW,
        viewportHeight: vpH,
        minWidth,
        minHeight,
        margin
      });
      drag.panel.style.height = next.height + 'px';
      drag.panel.style.maxHeight = next.maxHeight + 'px';
      if (drag.edge !== 'bottom') {
        drag.panel.style.width = next.width + 'px';
        drag.panel.style.maxWidth = 'none';
      }
      if (drag.edge === 'bottom-left' && drag.canShiftLeft) {
        drag.panel.style.left = next.left + 'px';
        drag.panel.style.right = 'auto';
        drag.panel.style.transform = 'none';
      }
      return;
    }

    const target = /** @type {Element | null} */ (event?.target ?? null);
    const panel = findClosestResizablePanel(target, win);
    if (!panel) {
      clearHoverCursor();
      return;
    }
    const rect = panel.getBoundingClientRect();
    const edge = detectResizeEdge(rect, event.clientX, event.clientY, { edgePx, cornerPx });
    if (!edge) {
      clearHoverCursor();
      return;
    }
    const cursor = cursorForResizeEdge(edge);
    if (hoveredPanel !== panel) {
      clearHoverCursor();
      hoveredPanel = panel;
      hoveredPrevCursor = panel.style.cursor || '';
    }
    panel.style.cursor = cursor;
  }

  /** @param {PointerEvent} event */
  function onPointerDown(event) {
    if (destroyed) return;
    if (typeof event.button === 'number' && event.button !== 0) return;
    const target = /** @type {Element | null} */ (event?.target ?? null);
    if (isElement(target) && typeof target.closest === 'function' && target.closest(INTERACTIVE_CHILD_SELECTOR)) {
      return;
    }
    const panel = findClosestResizablePanel(target, win);
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const edge = detectResizeEdge(rect, event.clientX, event.clientY, { edgePx, cornerPx });
    if (!edge) return;

    if (typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    const cs = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(panel) : null;
    const pos = cs?.position || panel.style.position || '';
    const canShiftLeft = pos === 'fixed' || pos === 'absolute';

    const prevRootCursor = doc?.documentElement?.style?.cursor || '';
    if (doc?.documentElement) {
      doc.documentElement.style.cursor = cursorForResizeEdge(edge);
    }
    panel.dataset.ftResizing = edge;

    drag = {
      panel,
      edge,
      startX: event.clientX,
      startY: event.clientY,
      startWidth: rect.width,
      startHeight: rect.height,
      startLeft: rect.left,
      startTop: rect.top,
      canShiftLeft,
      prevRootCursor
    };
  }

  function onPointerUp() {
    if (destroyed) return;
    endDrag();
  }

  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('pointermove', onPointerMove);
    doc.addEventListener('pointerdown', onPointerDown);
    doc.addEventListener('pointerup', onPointerUp);
    doc.addEventListener('pointercancel', onPointerUp);
  }

  return {
    isDragging() {
      return drag !== null;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      endDrag();
      clearHoverCursor();
      if (doc && typeof doc.removeEventListener === 'function') {
        doc.removeEventListener('pointermove', onPointerMove);
        doc.removeEventListener('pointerdown', onPointerDown);
        doc.removeEventListener('pointerup', onPointerUp);
        doc.removeEventListener('pointercancel', onPointerUp);
      }
    }
  };
}
