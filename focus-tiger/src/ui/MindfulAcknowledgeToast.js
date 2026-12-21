/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { homeClearanceBottomCss } from './homeChromeClearance.js';
import { Z } from './zIndexLayers.js';

const DEFAULT_VISIBLE_MS = 4_000;

/** 补登成功 / 微仪式完成等「也算数」类确认：同一套中置（勿各写百分比）。 */
export const MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE = 'center';

/**
 * 中置锚点（相对 #ui-overlay）：胸口/蒲团一带，避开脸。
 * Honesty `HONESTY_CHECKIN_RECORDED` 与 `micro_ritual.complete` 必须同值。
 */
export const MINDFUL_TOAST_CENTER_TOP = '62%';

const YIELD_STYLE_ID = 'ft-mindful-toast-panel-yield';

/**
 * F-144: the center "Today counts, too" breath-complete acknowledgement stays up
 * ~4.5s, while Reflection opens ~0.4s after the ceremony, so the capsule landed
 * on the Reflection title ("What did you notice today?"). The panel cannot step
 * aside, so the capsule yields (hidden) while #tiger-reflection-moment is
 * mounted; if the panel closes before the toast timer ends, it shows again.
 * Kept separate from MINDFUL_TOAST_PANEL_YIELD_CSS (bottom placement only).
 */
const REFLECTION_YIELD_STYLE_ID = 'ft-mindful-toast-reflection-yield';
export const MINDFUL_TOAST_REFLECTION_YIELD_CSS = `
body:has(#tiger-reflection-moment) #mindful-acknowledge-toast[data-placement="center"] {
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
}
`;

function ensureReflectionYieldStyles(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc?.head) return false;
  if (doc.getElementById(REFLECTION_YIELD_STYLE_ID)) return true;
  const style = doc.createElement('style');
  style.id = REFLECTION_YIELD_STYLE_ID;
  style.textContent = MINDFUL_TOAST_REFLECTION_YIELD_CSS;
  doc.head.appendChild(style);
  return true;
}

/**
 * Bottom resting / wellness toast sits at Z.GLASS_CARD (18), above Honesty
 * Z.PANEL (15) and peer glass cards inside #ui-overlay. While those surfaces
 * are open the toast steps aside so option text stays readable; center
 * placement acknowledgements keep Z.TOAST and are not gated here.
 *
 * Honesty / micro-ritual mount only while open (DOM removed on teardown), so
 * `body:has(#honesty-check-in)` / `#micro-ritual` match open state only.
 */
export const MINDFUL_TOAST_PANEL_YIELD_CSS = `
body:has(#honesty-check-in) #mindful-acknowledge-toast[data-placement="bottom"],
body:has(#micro-ritual) #mindful-acknowledge-toast[data-placement="bottom"],
body:has(#arrival-practice) #mindful-acknowledge-toast[data-placement="bottom"],
body:has(#in-app-notification-center-panel.is-open:not([hidden])) #mindful-acknowledge-toast[data-placement="bottom"],
body:has([data-ft-glass-card="1"].is-visible:not([hidden])) #mindful-acknowledge-toast[data-placement="bottom"],
body:has([data-ft-glass-card="1"].is-open:not([hidden])) #mindful-acknowledge-toast[data-placement="bottom"],
body:has(.ft-overlay-backdrop.is-visible:not([hidden])) #mindful-acknowledge-toast[data-placement="bottom"],
body:has([aria-modal="true"]:not([hidden]):not([aria-hidden="true"])) #mindful-acknowledge-toast[data-placement="bottom"] {
  visibility: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
}
`;

function ensurePanelYieldStyles(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc?.head) return false;
  if (doc.getElementById(YIELD_STYLE_ID)) return true;
  const style = doc.createElement('style');
  style.id = YIELD_STYLE_ID;
  style.textContent = MINDFUL_TOAST_PANEL_YIELD_CSS;
  doc.head.appendChild(style);
  return true;
}

const BASE_CSS = [
  'position:absolute',
  'left:50%',
  'max-width:min(520px,calc(100vw - 40px))',
  'padding:10px 16px',
  'border:1px solid rgba(139,115,85,.14)',
  'border-radius:16px',
  'background:rgba(255,252,245,.62)',
  'backdrop-filter:blur(8px)',
  '-webkit-backdrop-filter:blur(8px)',
  'box-shadow:0 4px 18px rgba(44,31,20,.06)',
  'color:#4a3a28',
  'font-size:14px',
  'line-height:1.5',
  'text-align:center',
  'opacity:0',
  'transition:opacity 260ms ease,transform 260ms ease',
  'pointer-events:none'
].join(';');

/**
 * @param {'bottom' | 'center'} placement
 */
function placementCss(placement) {
  if (placement === 'center') {
    const narrow =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 479px)').matches;
    // Narrow + Honesty bridge share the lower third — lift toast to upper band.
    const top = narrow ? '22%' : MINDFUL_TOAST_CENTER_TOP;
    return [
      `top:${top}`,
      'bottom:auto',
      `z-index:${Z.TOAST}`,
      'padding:14px 22px',
      'font-size:16px',
      'font-weight:560',
      'background:rgba(255,252,245,.96)',
      'box-shadow:0 12px 32px rgba(44,31,20,.16)',
      'transform:translate(-50%,8px)'
    ].join(';');
  }
  // Narrow: clear `#ft-narrow-home-ctas` Sit ball (shared homeChromeClearance).
  return [
    `bottom:${homeClearanceBottomCss()}`,
    'top:auto',
    `z-index:${Z.GLASS_CARD}`,
    'transform:translate(-50%,10px)'
  ].join(';');
}

export class MindfulAcknowledgeToast {
  /**
   * @param {HTMLElement} container
   * @param {object} [options]
   * @param {number} [options.visibleMs]
   */
  constructor(container, { visibleMs = DEFAULT_VISIBLE_MS } = {}) {
    this.visibleMs = visibleMs;
    this.hideTimer = null;
    /** @type {'bottom' | 'center'} */
    this._placement = 'bottom';

    ensurePanelYieldStyles(
      typeof document !== 'undefined' ? document : container?.ownerDocument
    );
    ensureReflectionYieldStyles(
      typeof document !== 'undefined' ? document : container?.ownerDocument
    );

    this.element = document.createElement('div');
    this.element.id = 'mindful-acknowledge-toast';
    this.element.setAttribute('role', 'status');
    this.element.setAttribute('aria-live', 'polite');
    this.element.dataset.placement = 'bottom';
    this.element.style.cssText = `${BASE_CSS};${placementCss('bottom')}`;
    container.appendChild(this.element);
  }

  /**
   * @param {string} message
   * @param {{ placement?: 'bottom' | 'center', visibleMs?: number }} [options]
   */
  show(message, options = {}) {
    if (!message) return false;
    window.clearTimeout(this.hideTimer);
    const placement = options.placement === 'center' ? 'center' : 'bottom';
    this._placement = placement;
    this.element.dataset.placement = placement;
    this.element.style.cssText = `${BASE_CSS};${placementCss(placement)}`;
    this.element.textContent = message;
    // force reflow so opacity/transform transition runs after placement swap
    this.element.getBoundingClientRect();
    this.element.style.opacity = '1';
    this.element.style.transform =
      placement === 'center'
        ? 'translate(-50%,-50%)'
        : 'translate(-50%,0)';
    const ms =
      Number.isFinite(options.visibleMs) && options.visibleMs > 0
        ? options.visibleMs
        : this.visibleMs;
    this.hideTimer = window.setTimeout(() => this.hide(), ms);
    return true;
  }

  hide() {
    this.element.style.opacity = '0';
    this.element.style.transform =
      this._placement === 'center'
        ? 'translate(-50%,-40%)'
        : 'translate(-50%,10px)';
  }

  dispose() {
    window.clearTimeout(this.hideTimer);
    this.element.remove();
  }
}
