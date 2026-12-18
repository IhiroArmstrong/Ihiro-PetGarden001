/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Honesty 桥接邀请 UI：轻量底栏 + Yes/No 同级按钮（对齐 Reflection Skip/Continue）。
 * 独立于 HonestyCheckInUI；不自动开计时。
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_BORDER_STRONG,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';

/**
 * 轻量半透明气泡（对齐 Arrival Notice）：角色动画须透出可见。
 */
const PANEL_CSS = [
  'position:absolute',
  'left:50%',
  'bottom:118px',
  'width:min(420px,calc(100vw - 48px))',
  'transform:translate(-50%, 12px)',
  'padding:14px 18px 12px',
  `border:${GLASS_BORDER}`,
  `border-radius:${GLASS_RADIUS}`,
  `background:${GLASS_FILL}`,
  GLASS_BLUR_CSS,
  `box-shadow:${GLASS_SHADOW}`,
  'color:#2c1f14',
  'transition:opacity 260ms ease,transform 260ms ease',
  'opacity:0',
  'pointer-events:auto',
  /* 须高于 session-start-dock(z16)，否则 Honesty / 微仪式入口会盖住 Yes/No */
  `z-index:${Z.GLASS_CARD}`
].join(';');

export const HONESTY_BRIDGE_NARROW_LAYER_STYLE_ID =
  'honesty-bridge-cta-narrow-layer-styles';
export const HONESTY_BRIDGE_BACKDROP_ID = 'honesty-bridge-cta-backdrop';

/**
 * 375 phone home v2: the v2 left column (`#ft-home-v2-left`, body, z12) paints
 * over `#ui-overlay` (z10), covering the top of the bridge CTA card
 * ("Welcome back. Yin is awake."). While the card is mounted on phone, lift
 * `#ui-overlay` to the journey-log dim tier (31) — above the left column (12)
 * and the narrow idle shell (30) — and show a full-viewport backdrop just
 * below the card. `:has()` stops matching once the card leaves the DOM, so the
 * overlay returns to z10. Same approach as the Honesty panel — kept in this
 * component so shared home v2 stylesheets stay untouched.
 */
export function honestyBridgeNarrowLayerCss() {
  return `
    #${HONESTY_BRIDGE_BACKDROP_ID} {
      display: none;
    }
    @media (max-width: 479px) {
      body.ft-home-layout-v2.ft-home-v2-phone:has(#honesty-bridge-cta) #ui-overlay {
        z-index: ${Z.JOURNEY_LOG_DIM};
      }
      body.ft-home-layout-v2.ft-home-v2-phone #${HONESTY_BRIDGE_BACKDROP_ID} {
        display: block;
        position: fixed;
        inset: 0;
        z-index: ${Z.WITNESS};
        pointer-events: auto;
        background: rgba(44, 31, 20, 0.18);
      }
    }
  `;
}

function ensureHonestyBridgeNarrowLayerStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(HONESTY_BRIDGE_NARROW_LAYER_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HONESTY_BRIDGE_NARROW_LAYER_STYLE_ID;
  style.textContent = honestyBridgeNarrowLayerCss();
  document.head.appendChild(style);
}

/** Reflection 同级按钮权重（不做主次强调）；略实一点以保持可点可读。 */
const EQUAL_BTN_CSS = [
  'appearance:none',
  '-webkit-appearance:none',
  'flex:1',
  'padding:7px 16px',
  'font-size:13px',
  'color:#4a3a28',
  `background:${GLASS_FILL_STRONG}`,
  `border:${GLASS_BORDER_STRONG}`,
  'border-radius:16px',
  'cursor:pointer',
  'box-shadow:0 1px 0 rgba(255,255,255,.7) inset'
].join(';');

export class HonestyBridgeCtaUI {
  /**
   * @param {HTMLElement} container
   * @param {object} [handlers]
   * @param {() => void} [handlers.onYes]
   * @param {() => void} [handlers.onNo]
   */
  constructor(container, handlers = {}) {
    this.container = container;
    this.handlers = handlers;
    this.root = null;
    this.backdrop = null;
    this._visible = false;
    this._unsubscribeLocale = onLocaleChange(() => this._refreshTexts());
  }

  show() {
    this._ensureRoot();
    this._visible = true;
    this._render();
    this._fadeIn();
  }

  hide() {
    this._visible = false;
    if (!this.root) return;
    this.root.style.opacity = '0';
    this.root.style.transform = 'translate(-50%, 12px)';
    window.setTimeout(() => {
      if (!this._visible) this._teardown();
    }, 280);
  }

  dispose() {
    this._unsubscribeLocale();
    this._teardown();
  }

  _ensureRoot() {
    if (this.root) return;
    ensureHonestyBridgeNarrowLayerStyles();
    this._ensureBackdrop();
    this.root = document.createElement('div');
    this.root.id = 'honesty-bridge-cta';
    this.root.style.cssText = PANEL_CSS;
    this.container.appendChild(this.root);
  }

  _ensureBackdrop() {
    if (this.backdrop?.isConnected) return;
    const backdrop = document.createElement('div');
    backdrop.id = HONESTY_BRIDGE_BACKDROP_ID;
    backdrop.setAttribute('aria-hidden', 'true');
    this.container.appendChild(backdrop);
    this.backdrop = backdrop;
  }

  _fadeIn() {
    if (!this.root) return;
    this.root.getBoundingClientRect();
    this.root.style.opacity = '1';
    this.root.style.transform = 'translate(-50%, 0)';
  }

  _teardown() {
    this.root?.remove();
    this.root = null;
    this.backdrop?.remove();
    this.backdrop = null;
  }

  _refreshTexts() {
    if (!this.root || !this._visible) return;
    this._render();
  }

  _render() {
    if (!this.root) return;
    this.root.replaceChildren();

    const thanks = document.createElement('div');
    thanks.style.cssText =
      'font-size:13px;line-height:1.45;color:rgba(74,58,40,.78);text-align:center;margin-bottom:8px;';
    thanks.textContent = t('HONESTY_CHECKIN_THANKS');

    const prompt = document.createElement('div');
    prompt.style.cssText =
      'font-size:16px;line-height:1.55;color:#2c1f14;text-align:center;font-weight:600;margin-bottom:14px;';
    prompt.textContent = t('HONESTY_BRIDGE_PROMPT');

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;';

    const yesBtn = document.createElement('button');
    yesBtn.type = 'button';
    yesBtn.style.cssText = EQUAL_BTN_CSS;
    yesBtn.textContent = t('HONESTY_BRIDGE_YES');
    yesBtn.addEventListener('click', () => this.handlers.onYes?.());

    const noBtn = document.createElement('button');
    noBtn.type = 'button';
    noBtn.style.cssText = EQUAL_BTN_CSS;
    noBtn.textContent = t('HONESTY_BRIDGE_NO');
    noBtn.addEventListener('click', () => this.handlers.onNo?.());

    row.append(yesBtn, noBtn);
    this.root.append(thanks, prompt, row);
  }
}
