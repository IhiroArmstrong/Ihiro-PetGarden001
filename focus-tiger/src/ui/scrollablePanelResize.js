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

/**
 * Scrollable panels that are not part of the focus-stack selector, e.g. the
 * wide Preferences drawer (`role="menu"`).
 */
export const EXTRA_RESIZABLE_PANEL_SELECTOR = '#ft-wide-more-menu';

/** Grace window after a resize ends during which the synthetic click is swallowed. */
export const RESIZE_CLICK_SUPPRESS_MS = 400;

const RESIZE_CURSOR_STYLE_ID = 'ft-scrollable-panel-resize-cursor';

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
  // Corners are a cornerPx × cornerPx square: a pointer ~14px above the bottom
  // but within cornerPx of a side is still the corner (it used to fall through
  // to the glass-card `grab` cursor because only the edgePx strip counted).
  const nearCornerBand = clientY >= rect.bottom - cornerPx && clientY <= rect.bottom + outerSlack;
  if (!withinX || !nearCornerBand) return null;

  if (clientX >= rect.right - cornerPx) return 'bottom-right';
  if (clientX <= rect.left + cornerPx) return 'bottom-left';
  if (!nearBottom) return null;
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
    let width = Math.min(rightBoundMaxW, Math.max(minWidth, Math.round(startWidth + dx)));
    let left = Math.round(startLeft);
    const startRight = startLeft + startWidth;
    const rightLimit = viewportWidth - margin;
    // Right-docked panels (Help Center on wide desktop) already sit on the right
    // viewport margin, so an outward bottom-right drag could never widen them.
    // Let those grow leftward instead, keeping the right edge where it is.
    if (dx > 0 && startRight >= rightLimit - 1 && startWidth < vpMaxWidth) {
      const wanted = Math.min(vpMaxWidth, Math.max(minWidth, Math.round(startWidth + dx)));
      if (wanted > startWidth) {
        width = wanted;
        left = Math.max(margin, Math.round(startRight - width));
        width = Math.round(startRight - left);
      }
    }
    return {
      width,
      height: clampedHeight,
      left,
      maxHeight: vpMaxHeight,
      shiftLeft: left !== Math.round(startLeft)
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
  if (typeof el.matches === 'function' && el.matches(EXTRA_RESIZABLE_PANEL_SELECTOR)) return true;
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
 * @param {HTMLElement} panel
 * @returns {number}
 */
function panelZIndex(panel, win) {
  let z = 0;
  let cur = panel;
  while (isElement(cur)) {
    const cs = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(cur) : null;
    const raw = cs?.zIndex ?? cur.style?.zIndex ?? '';
    const n = Number.parseInt(String(raw), 10);
    if (Number.isFinite(n)) {
      z = n;
      break;
    }
    cur = cur.parentElement;
  }
  return z;
}

/**
 * Initialize site-wide mouse drag-resize on scrollable feature panels.
 *
 * Listeners run in the capture phase on `window` so a resize gesture on a
 * panel edge / corner wins over glass-card drag-move (bubble on document) and
 * over drawer outside-dismiss (capture on document).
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
  /** @type {HTMLElement | null} */
  let hoveredTarget = null;
  let hoveredTargetPrevCursor = '';
  let suppressClickUntil = 0;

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
   *   moved: boolean,
   *   prevRootCursor: string
   * } | null}
   */
  let drag = null;

  const listenTarget =
    win && typeof win.addEventListener === 'function'
      ? win
      : doc && typeof doc.addEventListener === 'function'
        ? doc
        : null;

  function ensureCursorStyle() {
    if (!doc || typeof doc.createElement !== 'function' || !doc.head) return;
    if (typeof doc.getElementById === 'function' && doc.getElementById(RESIZE_CURSOR_STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = RESIZE_CURSOR_STYLE_ID;
    // The hovered element may be a child (topic button, menu row) or the
    // backdrop showing through a rounded corner, so force the cursor on the
    // whole document while a resize zone is hovered or dragged.
    style.textContent = ['ns-resize', 'nwse-resize', 'nesw-resize']
      .map(
        (c) =>
          `html[data-ft-resize-cursor="${c}"], html[data-ft-resize-cursor="${c}"] *, html[data-ft-resize-cursor="${c}"] *::before, html[data-ft-resize-cursor="${c}"] *::after { cursor: ${c} !important; }`
      )
      .join('\n');
    doc.head.appendChild(style);
  }

  function setRootResizeCursor(cursor) {
    const root = doc?.documentElement;
    if (!root) return;
    if (cursor) {
      ensureCursorStyle();
      if (typeof root.setAttribute === 'function') root.setAttribute('data-ft-resize-cursor', cursor);
    } else if (typeof root.removeAttribute === 'function') {
      root.removeAttribute('data-ft-resize-cursor');
    }
  }

  function clearHoverCursor() {
    if (hoveredPanel) {
      hoveredPanel.style.cursor = hoveredPrevCursor;
      hoveredPanel = null;
      hoveredPrevCursor = '';
    }
    if (hoveredTarget) {
      hoveredTarget.style.cursor = hoveredTargetPrevCursor;
      hoveredTarget = null;
      hoveredTargetPrevCursor = '';
    }
    if (!drag) setRootResizeCursor('');
  }

  function endDrag() {
    if (!drag) return;
    delete drag.panel.dataset.ftResizing;
    if (doc?.documentElement) {
      doc.documentElement.style.cursor = drag.prevRootCursor;
    }
    const moved = drag.moved;
    drag = null;
    if (moved) suppressClickUntil = Date.now() + RESIZE_CLICK_SUPPRESS_MS;
    setRootResizeCursor('');
  }

  /**
   * Find the topmost visible resizable panel whose bottom edge / corner zone
   * contains (x, y). Works even when the pointer is over the backdrop showing
   * through a rounded corner, or over a child control.
   *
   * @param {Element | null} target
   * @param {number} x
   * @param {number} y
   * @returns {{ panel: HTMLElement, edge: ResizeEdge } | null}
   */
  function resolveResizeHit(target, x, y) {
    const direct = findClosestResizablePanel(target, win);
    if (direct) {
      // Pointer is on a panel: only that panel's own zones count, never a
      // panel underneath whose corner happens to overlap this interior point.
      const edge = detectResizeEdge(direct.getBoundingClientRect(), x, y, { edgePx, cornerPx });
      return edge ? { panel: direct, edge } : null;
    }
    if (!doc || typeof doc.querySelectorAll !== 'function') return null;
    let nodes = [];
    try {
      nodes = [...doc.querySelectorAll(`${TRACKED_PANEL_SELECTOR}, ${EXTRA_RESIZABLE_PANEL_SELECTOR}`)];
    } catch {
      return null;
    }
    let best = null;
    let bestZ = -Infinity;
    for (const node of nodes) {
      if (!isElement(node) || node === direct) continue;
      if (!isResizableScrollablePanel(node, win)) continue;
      const edge = detectResizeEdge(node.getBoundingClientRect(), x, y, { edgePx, cornerPx });
      if (!edge) continue;
      const z = panelZIndex(/** @type {HTMLElement} */ (node), win);
      // Later DOM nodes win ties (painted later when z-index is equal).
      if (!best || z >= bestZ) {
        best = { panel: /** @type {HTMLElement} */ (node), edge };
        bestZ = z;
      }
    }
    return best;
  }

  function applyHoverCursor(panel, target, cursor) {
    if (hoveredPanel !== panel) {
      clearHoverCursor();
      hoveredPanel = panel;
      hoveredPrevCursor = panel.style.cursor || '';
    }
    panel.style.cursor = cursor;
    if (isElement(target) && target !== panel && typeof target.style === 'object' && target.style) {
      if (hoveredTarget !== target) {
        if (hoveredTarget) hoveredTarget.style.cursor = hoveredTargetPrevCursor;
        hoveredTarget = /** @type {HTMLElement} */ (target);
        hoveredTargetPrevCursor = hoveredTarget.style.cursor || '';
      }
      hoveredTarget.style.cursor = cursor;
    }
    setRootResizeCursor(cursor);
  }

  /** @param {PointerEvent} event */
  function onPointerMove(event) {
    if (destroyed) return;
    if (drag) {
      if (typeof event.preventDefault === 'function' && event.cancelable) event.preventDefault();
      const vpW = win?.innerWidth || 1440;
      const vpH = win?.innerHeight || 900;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) drag.moved = true;
      const next = clampPanelResizeDimensions({
        startWidth: drag.startWidth,
        startHeight: drag.startHeight,
        startLeft: drag.startLeft,
        startTop: drag.startTop,
        dx,
        dy,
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
      if (
        ((drag.edge === 'bottom-left' && drag.canShiftLeft) ||
          (drag.edge === 'bottom-right' && next.shiftLeft)) &&
        drag.canShiftLeft
      ) {
        drag.panel.style.left = next.left + 'px';
        drag.panel.style.right = 'auto';
        // Centred panels use translate(-50%, -50%); dropping it without pinning
        // top would jump the panel to its untransformed CSS top.
        drag.panel.style.top = drag.startTop + 'px';
        drag.panel.style.bottom = 'auto';
        drag.panel.style.transform = 'none';
      }
      return;
    }

    const target = /** @type {Element | null} */ (event?.target ?? null);
    const hit = resolveResizeHit(target, event.clientX, event.clientY);
    if (!hit) {
      clearHoverCursor();
      return;
    }
    applyHoverCursor(hit.panel, target, cursorForResizeEdge(hit.edge));
  }

  /** @param {PointerEvent} event */
  function onPointerDown(event) {
    if (destroyed) return;
    if (typeof event.button === 'number' && event.button !== 0) return;
    const target = /** @type {Element | null} */ (event?.target ?? null);
    const hit = resolveResizeHit(target, event.clientX, event.clientY);
    if (!hit) return;
    const { panel, edge } = hit;

    // Resize wins over buttons / rows that happen to reach the bottom edge,
    // and over glass-card drag-move and outside-dismiss listeners.
    if (typeof event.preventDefault === 'function') event.preventDefault();
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();

    const cs = win && typeof win.getComputedStyle === 'function' ? win.getComputedStyle(panel) : null;
    const pos = cs?.position || panel.style.position || '';
    const rect = panel.getBoundingClientRect();
    const canShiftLeft = pos === 'fixed' || pos === 'absolute';

    const prevRootCursor = doc?.documentElement?.style?.cursor || '';
    if (doc?.documentElement) {
      doc.documentElement.style.cursor = cursorForResizeEdge(edge);
    }
    setRootResizeCursor(cursorForResizeEdge(edge));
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
      moved: false,
      prevRootCursor
    };
  }

  function onPointerUp() {
    if (destroyed) return;
    endDrag();
  }

  /** @param {MouseEvent} event */
  function onClickCapture(event) {
    if (destroyed) return;
    if (!drag && Date.now() >= suppressClickUntil) return;
    suppressClickUntil = 0;
    if (typeof event.preventDefault === 'function') event.preventDefault();
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
  }

  const listenerOpts = { capture: true };
  if (listenTarget) {
    listenTarget.addEventListener('pointermove', onPointerMove, listenerOpts);
    listenTarget.addEventListener('pointerdown', onPointerDown, listenerOpts);
    listenTarget.addEventListener('pointerup', onPointerUp, listenerOpts);
    listenTarget.addEventListener('pointercancel', onPointerUp, listenerOpts);
    listenTarget.addEventListener('click', onClickCapture, listenerOpts);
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
      suppressClickUntil = 0;
      if (listenTarget && typeof listenTarget.removeEventListener === 'function') {
        listenTarget.removeEventListener('pointermove', onPointerMove, listenerOpts);
        listenTarget.removeEventListener('pointerdown', onPointerDown, listenerOpts);
        listenTarget.removeEventListener('pointerup', onPointerUp, listenerOpts);
        listenTarget.removeEventListener('pointercancel', onPointerUp, listenerOpts);
        listenTarget.removeEventListener('click', onClickCapture, listenerOpts);
      }
    }
  };
}
