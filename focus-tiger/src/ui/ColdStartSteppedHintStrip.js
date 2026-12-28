/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Gentle inline hint strip for Product Knife 2.
 * Rendered in normal document flow next to its host (never fixed positioning,
 * never a backdrop mask, spotlight or arrow, no z-index), so it cannot cover
 * the central start button or other controls.
 */

import { onLocaleChange } from '../locales/i18n.js';
import { steppedHintText } from './coldStartSteppedHintsCopy.js';

export const STEPPED_HINT_STRIP_CLASS = 'ft-cold-start-stepped-hint';
const STYLE_ID = 'ft-cold-start-stepped-hint-styles';

const CSS = `
.${STEPPED_HINT_STRIP_CLASS} {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  max-width: 420px;
  margin: 8px auto;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(255, 252, 245, 0.62);
  color: #3b3328;
  font-size: 13px;
  line-height: 1.45;
  box-sizing: border-box;
  /* #ui-overlay is pointer-events: none; re-enable hits so Close / Don't show again work while sitting. */
  pointer-events: auto;
}
.${STEPPED_HINT_STRIP_CLASS}[hidden] { display: none; }
.${STEPPED_HINT_STRIP_CLASS} .ft-cssh-step { opacity: 0.7; font-size: 12px; }
.${STEPPED_HINT_STRIP_CLASS} .ft-cssh-text { flex: 1 1 200px; margin: 0; }
.${STEPPED_HINT_STRIP_CLASS} button {
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  text-decoration: underline;
  padding: 2px 4px;
}
/* T15c P2-1: inside the Reflection card the d3-awaken strip is only ~420px wide.
   Beside the wrapped description, Close / Don't show again sit vertically centred
   on its second line ("...simply let it"), reading as part of that line.
   Give the description its own full-width row and put the two links on a
   separate row below it. Scoped to d3-awaken so home / sitting clearance
   (which widens other strips to one line) is unchanged. */
.${STEPPED_HINT_STRIP_CLASS}[data-hint-id="d3-awaken"] .ft-cssh-text {
  flex: 1 1 100%;
}
.${STEPPED_HINT_STRIP_CLASS}[data-hint-id="d3-awaken"] .ft-cssh-dismiss {
  margin-left: auto;
}
`;


/** Wide-screen clearance (1440x900 home v2). Kept out of the stylesheet on purpose:
 * the strip stays in normal flow; only a visual translate + wider single-line layout
 * is applied, and only while the strip actually intersects a control. */
export const WIDE_CLEARANCE_MIN_WIDTH = 1100;
const CLEARANCE_GAP = 8;

function toRect(r) {
  if (!r) return null;
  const left = Number(r.left);
  const top = Number(r.top);
  const right = r.right != null ? Number(r.right) : left + Number(r.width || 0);
  const bottom = r.bottom != null ? Number(r.bottom) : top + Number(r.height || 0);
  if (![left, top, right, bottom].every(Number.isFinite)) return null;
  if (right - left <= 0 || bottom - top <= 0) return null;
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export function rectsOverlap(a, b, gap = 0) {
  const ra = toRect(a);
  const rb = toRect(b);
  if (!ra || !rb) return false;
  return (
    ra.left < rb.right + gap &&
    ra.right > rb.left - gap &&
    ra.top < rb.bottom + gap &&
    ra.bottom > rb.top - gap
  );
}

function unionRect(a, b) {
  const ra = toRect(a);
  const rb = toRect(b);
  if (!ra) return rb;
  if (!rb) return ra;
  return toRect({
    left: Math.min(ra.left, rb.left),
    top: Math.min(ra.top, rb.top),
    right: Math.max(ra.right, rb.right),
    bottom: Math.max(ra.bottom, rb.bottom)
  });
}

/**
 * Home: move the bottom hint below Begin Practice, above the journey strip.
 * @returns {null | { dx: number, dy: number, mode: 'home-below-begin' | 'home-above-begin' }}
 */
export function computeHomeClearanceShift({ hint, begin, journey, greeting } = {}) {
  const h = toRect(hint);
  const b = toRect(begin);
  if (!h || !b) return null;
  if (!rectsOverlap(h, b, 2)) return null;
  const j = toRect(journey);
  const belowTop = b.bottom + CLEARANCE_GAP;
  const fitsBelow = !j || belowTop + h.height <= j.top - CLEARANCE_GAP;
  let targetTop = belowTop;
  let mode = 'home-below-begin';
  if (!fitsBelow) {
    const g = toRect(greeting);
    const aboveTop = b.top - CLEARANCE_GAP - h.height;
    if (!g || aboveTop >= g.bottom + 4) {
      targetTop = aboveTop;
      mode = 'home-above-begin';
    }
  }
  const dx = (b.left + b.right) / 2 - (h.left + h.right) / 2;
  return { dx, dy: targetTop - h.top, mode };
}

/** Height of the fixed home v2 top bar (homeLayoutV2TopBar.js HOME_V2_TOPBAR_HEIGHT_PX). */
export const SITTING_TOPBAR_FALLBACK_BOTTOM = 48;

/**
 * Sitting: the band above the Pause / Add 5 min row lies inside the fixed 48px
 * top bar, whose brand / tools children take pointer events, so a strip parked
 * there cannot be closed. Place the hint below the controls row instead, as long
 * as it stays clear of the top bar.
 * Call after the strip has been widened to a single line when possible.
 * @returns {null | { dx: number, dy: number, mode: 'sit-below-controls' }}
 */
export function computeSittingClearanceShift({ hint, controls, topbarBottom = SITTING_TOPBAR_FALLBACK_BOTTOM } = {}) {
  const h = toRect(hint);
  const c = toRect(controls);
  if (!h || !c) return null;
  const barBottom = Number.isFinite(topbarBottom) ? topbarBottom : SITTING_TOPBAR_FALLBACK_BOTTOM;
  const overlapsControls = rectsOverlap(h, c, 2);
  const underTopbar = h.top < barBottom + 2;
  if (!overlapsControls && !underTopbar) return null;
  const belowTop = c.bottom + CLEARANCE_GAP;
  // Controls row itself sits under the top bar: nowhere safe below it either.
  if (belowTop < barBottom + 2 && !overlapsControls) return null;
  const dx = (c.left + c.right) / 2 - (h.left + h.right) / 2;
  return { dx, dy: belowTop - h.top, mode: 'sit-below-controls' };
}

function sittingTopbarBottom(doc) {
  const bar = shownRect(doc, '#ft-home-v2-skeleton-topbar');
  return bar ? bar.bottom : SITTING_TOPBAR_FALLBACK_BOTTOM;
}

function isShown(el) {
  if (!el || el.hidden) return false;
  const r = toRect(el.getBoundingClientRect?.());
  if (!r) return false;
  const view = el.ownerDocument?.defaultView;
  const cs = view?.getComputedStyle?.(el);
  if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
  if (r.right < 0 || r.bottom < 0) return false;
  return true;
}

function shownRect(doc, selector) {
  const el = doc.querySelector?.(selector);
  return isShown(el) ? toRect(el.getBoundingClientRect()) : null;
}

const CLEARANCE_PROPS = ['max-width', 'width', 'flex-wrap', 'transform', 'margin-left', 'margin-right'];

function clearClearance(root) {
  if (!root?.style || !root.dataset?.csshClearance) return;
  for (const prop of CLEARANCE_PROPS) root.style.removeProperty(prop);
  delete root.dataset.csshClearance;
}

function widenForOneLine(root, win) {
  const vw = win.innerWidth || 1440;
  root.style.setProperty('max-width', `${Math.min(780, vw - 48)}px`);
  root.style.setProperty('width', 'max-content');
  root.style.setProperty('flex-wrap', 'nowrap');
}

export function applyWideClearance(root) {
  const doc = root?.ownerDocument;
  const win = doc?.defaultView;
  if (!doc || !win || !root.isConnected || root.hidden) return null;
  clearClearance(root);
  if ((win.innerWidth || 0) < WIDE_CLEARANCE_MIN_WIDTH) return null;
  if (!isShown(root)) return null;

  const begin = shownRect(doc, '#ft-home-begin-practice');
  let hint = toRect(root.getBoundingClientRect());
  if (begin && rectsOverlap(hint, begin, 2)) {
    widenForOneLine(root, win);
    hint = toRect(root.getBoundingClientRect());
    const shift = computeHomeClearanceShift({
      hint,
      begin,
      journey: shownRect(doc, '.ft-home-v2-journey-strip'),
      greeting: shownRect(doc, '#ft-home-idle-greeting')
    });
    if (shift) {
      root.style.setProperty('transform', `translate(${shift.dx.toFixed(1)}px, ${shift.dy.toFixed(1)}px)`);
      root.dataset.csshClearance = shift.mode;
      return shift;
    }
    clearClearance(root);
    return null;
  }

  // T45 P2-1: measure the whole #focus-sit-adjust column, not just the button
  // row. Pause / Resume / Add 5 min reveal a status line ("Paused. The clock is
  // holding.", "Sitting again.", "Added 5 minutes…") under the buttons, which
  // grows the column ~23px downward into the hint parked 8px below the buttons.
  const buttons = unionRect(
    shownRect(doc, '[data-testid="focus-sit-pause"]'),
    shownRect(doc, '[data-testid="focus-sit-add-five"]')
  );
  const controls = unionRect(buttons, shownRect(doc, '#focus-sit-adjust')) || buttons;
  if (controls && root.dataset?.hintId === 'd1-rise') {
    const topbarBottom = sittingTopbarBottom(doc);
    if (rectsOverlap(hint, controls, 2) || hint.top < topbarBottom + 2) {
      widenForOneLine(root, win);
      hint = toRect(root.getBoundingClientRect());
      const shift = computeSittingClearanceShift({ hint, controls, topbarBottom });
      if (shift) {
        root.style.setProperty('transform', `translate(${shift.dx.toFixed(1)}px, ${shift.dy.toFixed(1)}px)`);
        root.dataset.csshClearance = shift.mode;
        return shift;
      }
      root.dataset.csshClearance = 'sit-widened';
      return { dx: 0, dy: 0, mode: 'sit-widened' };
    }
  }
  return null;
}

function bindWideClearance(root) {
  const win = root?.ownerDocument?.defaultView;
  if (!win || typeof win.addEventListener !== 'function') return () => {};
  const run = () => {
    try {
      applyWideClearance(root);
    } catch {
      /* layout is best-effort; never break the hint */
    }
  };
  queueMicrotask(run);
  win.requestAnimationFrame?.(() => win.requestAnimationFrame?.(run));
  const timers = [win.setTimeout(run, 150), win.setTimeout(run, 700)];
  win.addEventListener('resize', run);
  // T45 P2-1: Pause / Resume / Add 5 min change the #focus-sit-adjust column
  // (status line shown / hidden / rewrapped) long after the mount-time passes.
  // Re-run clearance when that column or the top bar mutates or resizes.
  // Mutations inside the strip itself (our own inline styles) are ignored, and
  // runs are coalesced to one animation frame, so this cannot loop.
  const Observer = win.MutationObserver;
  const observed = [queryInOwner(root, '#focus-sit-adjust'), queryInOwner(root, '#ft-home-v2-skeleton-topbar')].filter(Boolean);
  let observer = null;
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    if (typeof win.requestAnimationFrame !== 'function') {
      run();
      return;
    }
    frame = win.requestAnimationFrame(() => {
      frame = 0;
      run();
    });
  };
  if (typeof Observer === 'function' && observed.length) {
    observer = new Observer((records) => {
      const external = (records || []).some((rec) => {
        const t = rec?.target;
        return !(t === root || (t && root.contains?.(t)));
      });
      if (external) schedule();
    });
    for (const el of observed) {
      observer.observe(el, {
        attributes: true,
        childList: true,
        subtree: true,
        characterData: true,
        attributeFilter: ['hidden', 'class', 'style']
      });
    }
  }
  const ResizeObs = win.ResizeObserver;
  let resizeObserver = null;
  if (typeof ResizeObs === 'function' && observed.length) {
    resizeObserver = new ResizeObs(() => schedule());
    for (const el of observed) resizeObserver.observe(el);
  }
  return () => {
    win.removeEventListener('resize', run);
    for (const t of timers) win.clearTimeout(t);
    observer?.disconnect();
    resizeObserver?.disconnect();
    if (frame && typeof win.cancelAnimationFrame === 'function') win.cancelAnimationFrame(frame);
    frame = 0;
  };
}

function queryInOwner(root, selector) {
  try {
    return root?.ownerDocument?.querySelector?.(selector) ?? null;
  } catch {
    return null;
  }
}

function ensureStyle(doc) {
  if (!doc || doc.getElementById?.(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  (doc.head || doc.body)?.appendChild?.(style);
}

/**
 * Create a hint strip element (not yet attached).
 * @param {Document} doc
 * @param {{
 *   hintId: string,
 *   copyKey: string,
 *   step?: { n: number, total: number } | null,
 *   locale?: string,
 *   onDismiss?: (hintId: string) => void,
 *   onDontShowAgain?: (hintId: string) => void
 * }} opts
 */
export function createSteppedHintStrip(doc, opts) {
  ensureStyle(doc);
  const root = doc.createElement('div');
  root.className = STEPPED_HINT_STRIP_CLASS;
  root.dataset.testid = STEPPED_HINT_STRIP_CLASS;
  root.dataset.hintId = opts.hintId;
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');

  const stepEl = doc.createElement('span');
  stepEl.className = 'ft-cssh-step';
  const textEl = doc.createElement('p');
  textEl.className = 'ft-cssh-text';
  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ft-cssh-dismiss';
  closeBtn.dataset.testid = 'ft-cssh-dismiss';
  const muteBtn = doc.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'ft-cssh-mute';
  muteBtn.dataset.testid = 'ft-cssh-mute';

  if (opts.step) root.appendChild(stepEl);
  root.appendChild(textEl);
  root.appendChild(closeBtn);
  root.appendChild(muteBtn);

  function render() {
    const locale = opts.locale;
    if (opts.step) {
      stepEl.textContent = steppedHintText('CSSH_STEP_OF', locale, {
        n: opts.step.n,
        total: opts.step.total
      });
    }
    textEl.textContent = steppedHintText(opts.copyKey, locale);
    closeBtn.textContent = steppedHintText('CSSH_DISMISS', locale);
    closeBtn.setAttribute('aria-label', steppedHintText('CSSH_DISMISS', locale));
    muteBtn.textContent = steppedHintText('CSSH_DONT_SHOW_AGAIN', locale);
    if (root.isConnected) applyWideClearance(root);
  }
  render();
  const releaseClearance = bindWideClearance(root);

  closeBtn.addEventListener('click', () => opts.onDismiss?.(opts.hintId));
  muteBtn.addEventListener('click', () => opts.onDontShowAgain?.(opts.hintId));

  let unsubscribe = null;
  try {
    unsubscribe = onLocaleChange?.(() => render());
  } catch {
    unsubscribe = null;
  }

  return {
    root,
    render,
    setContent(next) {
      Object.assign(opts, next);
      render();
      applyWideClearance(root);
    },
    destroy() {
      releaseClearance();
      if (typeof unsubscribe === 'function') unsubscribe();
      root.remove?.();
    }
  };
}
