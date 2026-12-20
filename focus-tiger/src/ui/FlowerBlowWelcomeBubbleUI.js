/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 变花吹散鼓励气泡（Phase 2a Lab）。
 * 气质：随风喃喃 — 白玉毛玻璃 + 头顶悬浮；非 Toast/Modal。
 * 驻留 3.0–3.5s；点气泡或空白处可消；≤3.5s 强制销毁。
 *
 * 样式与共享 Arrival 暖米 glass（glassPanelStyles）分离：吹花场景粉紫高光
 * 需要更高对比可读性（分析师 2026-08-05）。
 */

import {
  onLocaleChange,
  tInLocale as defaultTInLocale
} from '../locales/i18n.js';
import {
  FLOWER_BLOW_BUBBLE_FADE_MS,
  FLOWER_BLOW_BUBBLE_HOLD_MS,
  getFlowerBlowWelcomeLinesMeta,
  resolveFlowerBlowWelcomeMessage,
  splitFlowerBlowBubbleSentences
} from './flowerBlowWelcomeCopy.js';
import {
  HOME_CHROME_NARROW_MQ,
  NARROW_ACTION_BAR_HEIGHT_PX,
  NARROW_ACTION_BAR_TOP_PAD_PX,
  NARROW_COPY_BELOW_ACTION_BAR_GAP_PX,
  homeClearanceTopCss,
  narrowActionBarCopyClearanceTopPx
} from './homeChromeClearance.js';
import { Z } from './zIndexLayers.js';

const ROOT_ID = 'flower-blow-welcome-bubble';
const STYLE_ID = 'flower-blow-welcome-bubble-styles-v2-topbar';

/** 白玉高透毛玻璃（Lab；勿回写到 Arrival 暖米 panel） */
const JADE_SURFACE = [
  'background:rgba(255,255,255,0.90)',
  'backdrop-filter:blur(16px)',
  '-webkit-backdrop-filter:blur(16px)',
  'border:1px solid rgba(255,255,255,0.72)',
  'border-radius:20px',
  'box-shadow:0 10px 30px rgba(0,0,0,0.08),0 2px 6px rgba(0,0,0,0.04)'
].join(';');

const PRIMARY_CSS =
  'margin:0;padding:0;color:#2C2C2E;font-size:15px;font-weight:560;line-height:1.55;letter-spacing:0.01em';

const SECONDARY_CSS =
  'margin:6px 0 0;padding:0;color:#727277;font-size:12.5px;font-weight:400;line-height:1.45;letter-spacing:0.01em';

/**
 * @param {string | { text?: string, role?: string }} line
 * @returns {{ text: string, role: 'primary' | 'secondary' }}
 */
function normalizeLine(line) {
  if (typeof line === 'string') {
    return { text: line.trim(), role: 'primary' };
  }
  const text = String(line?.text || '').trim();
  const role = line?.role === 'secondary' ? 'secondary' : 'primary';
  return { text, role };
}

export class FlowerBlowWelcomeBubbleUI {
  /**
   * @param {HTMLElement} container typically `#ui-overlay`
   */
  constructor(container) {
    this.container = container;
    this._injectStyles();
    /** @type {HTMLElement | null} */
    this.root = null;
    /** @type {HTMLElement | null} */
    this._tail = null;
    /** @type {HTMLElement[]} */
    this._lineNodes = [];
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._holdTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._fadeTimer = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._outsideTimer = null;
    /** @type {((ev: MouseEvent) => void) | null} */
    this._outsideHandler = null;
    /** @type {(() => void) | null} */
    this._localeUnsub = null;
    /** @type {{ copyKey: string, bilingual: boolean, tInLocale: (locale: string, key: string) => string } | null} */
    this._activeLocaleSpec = null;
    this._visible = false;
  }

  /** @returns {boolean} */
  isOpen() {
    return this._visible === true;
  }

  /**
   * 5173 #1: home v2 top bar (body, z14) covers `#ui-overlay` (z10). The inline
   * `top` from `homeClearanceTopCss()` (~12px wide) sits under the 48px bar, so
   * on v2 push the bubble below the bar (never above the narrow clearance).
   */
  _injectStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    const v2BelowTopBar = `calc(
            env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) +
              var(--ft-v2-topbar-gap, 8px)
          )`;
    style.textContent = `
      body.ft-home-layout-v2 #${ROOT_ID} {
        top: max(
          max(12px, calc(env(safe-area-inset-top, 0px) + 10px)),
          ${v2BelowTopBar}
        ) !important;
      }
      @media ${HOME_CHROME_NARROW_MQ} {
        body.ft-home-layout-v2 #${ROOT_ID} {
          top: max(
            max(${narrowActionBarCopyClearanceTopPx()}px, calc(${NARROW_ACTION_BAR_TOP_PAD_PX}px + env(safe-area-inset-top, 0px) + ${NARROW_ACTION_BAR_HEIGHT_PX}px + ${NARROW_COPY_BELOW_ACTION_BAR_GAP_PX}px)),
            ${v2BelowTopBar}
          ) !important;
        }
      }
    `;
    /*
     * 5173 narrow v2: on phone the v2 left column (`#ft-home-v2-left`, body,
     * z12) paints over `#ui-overlay` (z10), hiding most of the bubble. While
     * the bubble is mounted, lift `#ui-overlay` to the panel tier (15) — above
     * the v2 columns (12), still below body-level landscape hint / docks (16)
     * and every modal / backdrop (16+). `:has()` stops matching as soon as the
     * bubble leaves the DOM, so the overlay returns to z10 by itself. Same
     * approach as the Messages panel and the narrow reflection card.
     */
    style.textContent += `
      body.ft-home-layout-v2:has(#${ROOT_ID}) #ui-overlay {
        z-index: ${Z.PANEL};
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * @param {Array<{ text: string, role: 'primary' | 'secondary' }>} normalized
   */
  _renderLines(normalized) {
    const root = this.root;
    if (!root) return;
    for (const node of this._lineNodes) {
      if (node.parentNode === root) root.removeChild(node);
    }
    this._lineNodes = [];

    for (let i = 0; i < normalized.length; i += 1) {
      const { text, role } = normalized[i];
      const p = document.createElement('p');
      p.dataset.role = role;
      p.style.cssText = role === 'secondary' ? SECONDARY_CSS : PRIMARY_CSS;
      const sentences = splitFlowerBlowBubbleSentences(text);
      if (sentences.length <= 1) {
        p.textContent = sentences[0] || text;
      } else {
        // 一句一行：比 CSS 硬折更符合 EN「句后再起」习惯，也避免孤儿短行
        for (let s = 0; s < sentences.length; s += 1) {
          const span = document.createElement('span');
          span.style.cssText =
            'display:block' + (s > 0 ? ';margin-top:2px' : '');
          span.textContent = sentences[s];
          p.appendChild(span);
        }
      }
      if (this._tail && this._tail.parentNode === root) {
        root.insertBefore(p, this._tail);
      } else {
        root.appendChild(p);
      }
      this._lineNodes.push(p);
    }
  }

  /**
   * @param {string} nextLocale
   */
  _handleLocaleChange(nextLocale) {
    if (!this._visible || !this.root || !this._activeLocaleSpec) return;
    const { copyKey, bilingual, tInLocale } = this._activeLocaleSpec;
    const nextMsg = resolveFlowerBlowWelcomeMessage({
      bilingual,
      locale: nextLocale,
      copyKey,
      tInLocale
    });
    const nextNormalized = (nextMsg.lines || [])
      .map(normalizeLine)
      .filter((l) => l.text);
    if (!nextNormalized.length) return;
    this._renderLines(nextNormalized);
  }

  /**
   * @param {Array<string | { text: string, role?: string }>} lines
   * @param {{
   *   holdMs?: number,
   *   onHidden?: () => void,
   *   copyKey?: string,
   *   bilingual?: boolean,
   *   tInLocale?: (locale: string, key: string) => string,
   *   onLocaleChange?: (fn: (locale: string) => void) => () => void
   * }} [opts]
   */
  show(lines, opts = {}) {
    const normalized = (lines || [])
      .map(normalizeLine)
      .filter((l) => l.text);
    if (!normalized.length) return false;

    const meta = getFlowerBlowWelcomeLinesMeta(lines);
    const copyKey =
      typeof opts.copyKey === 'string' && opts.copyKey
        ? opts.copyKey
        : meta?.copyKey || null;
    const bilingual =
      typeof opts.bilingual === 'boolean'
        ? opts.bilingual
        : meta?.bilingual === true;
    const resolveT =
      typeof opts.tInLocale === 'function'
        ? opts.tInLocale
        : meta?.tInLocale || defaultTInLocale;
    const subscribeLocale =
      typeof opts.onLocaleChange === 'function'
        ? opts.onLocaleChange
        : onLocaleChange;

    this.hide({ immediate: true });

    const root = document.createElement('div');
    root.id = ROOT_ID;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.dataset.ftFlowerBlowBubble = '1';
    root.style.cssText = [
      'position:absolute',
      'left:50%',
      // 窄屏须让开 ActionBar（time/Calm）；宽屏仅 safe-area
      `top:${homeClearanceTopCss()}`,
      'bottom:auto',
      `z-index:${Z.OVERLAY_DIM}`,
      'max-width:min(340px,calc(100vw - 48px))',
      'width:max-content',
      'padding:14px 22px',
      'text-align:center',
      'opacity:0',
      'transform:translate(-50%,10px)',
      `transition:opacity 400ms ease-out,transform 400ms ease-out`,
      'pointer-events:auto',
      'cursor:pointer',
      JADE_SURFACE
    ].join(';');

    // 细尖角：指向阿寅（视觉「对你说」）
    const tail = document.createElement('span');
    tail.setAttribute('aria-hidden', 'true');
    tail.dataset.ftFlowerBlowTail = '1';
    tail.style.cssText = [
      'position:absolute',
      'left:50%',
      'bottom:-6px',
      'width:12px',
      'height:12px',
      'transform:translateX(-50%) rotate(45deg)',
      'background:rgba(255,255,255,0.90)',
      'border-right:1px solid rgba(255,255,255,0.72)',
      'border-bottom:1px solid rgba(255,255,255,0.72)',
      'box-shadow:2px 2px 5px rgba(0,0,0,0.05)',
      'pointer-events:none'
    ].join(';');
    root.appendChild(tail);

    root.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.hide();
    });

    this.container.appendChild(root);
    this.root = root;
    this._tail = tail;
    this._lineNodes = [];
    this._renderLines(normalized);
    this._visible = true;
    this._onHidden = typeof opts.onHidden === 'function' ? opts.onHidden : null;

    if (copyKey && typeof subscribeLocale === 'function') {
      this._activeLocaleSpec = { copyKey, bilingual, tInLocale: resolveT };
      const unsub = subscribeLocale((nextLocale) => {
        this._handleLocaleChange(nextLocale);
      });
      this._localeUnsub = typeof unsub === 'function' ? unsub : null;
    }

    // force reflow → 自下轻微上飘入位（随花瓣上浮叙事）
    root.getBoundingClientRect();
    root.style.opacity = '1';
    root.style.transform = 'translate(-50%,0)';

    const holdMs =
      Number.isFinite(opts.holdMs) && opts.holdMs > 0
        ? opts.holdMs
        : FLOWER_BLOW_BUBBLE_HOLD_MS;
    this._holdTimer = window.setTimeout(() => this.hide(), holdMs);

    this._outsideHandler = (ev) => {
      const t = ev.target;
      if (!(t instanceof Node)) return;
      if (this.root?.contains(t)) return;
      if (t instanceof Element) {
        if (t.closest('#emotion-debug-ui')) return;
        if (t.closest('#language-preference-panel')) return;
        if (
          t.closest(
            'button, a, input, select, textarea, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="option"], [role="radio"]'
          )
        ) {
          return;
        }
      }
      this.hide();
    };
    this._outsideTimer = window.setTimeout(() => {
      this._outsideTimer = null;
      if (this._outsideHandler) {
        document.addEventListener('pointerdown', this._outsideHandler, true);
      }
    }, 0);

    return true;
  }

  /**
   * @param {{ immediate?: boolean }} [opts]
   */
  hide(opts = {}) {
    window.clearTimeout(this._holdTimer);
    window.clearTimeout(this._fadeTimer);
    window.clearTimeout(this._outsideTimer);
    this._holdTimer = null;
    this._fadeTimer = null;
    this._outsideTimer = null;
    if (this._outsideHandler) {
      document.removeEventListener('pointerdown', this._outsideHandler, true);
      this._outsideHandler = null;
    }
    if (this._localeUnsub) {
      this._localeUnsub();
      this._localeUnsub = null;
    }
    this._activeLocaleSpec = null;

    const root = this.root;
    const finish = () => {
      if (root?.parentNode) root.parentNode.removeChild(root);
      if (this.root === root) {
        this.root = null;
        this._tail = null;
        this._lineNodes = [];
      }
      const was = this._visible;
      this._visible = false;
      const cb = this._onHidden;
      this._onHidden = null;
      if (was && cb) cb();
    };

    if (!root) {
      this._visible = false;
      return;
    }

    if (opts.immediate) {
      finish();
      return;
    }

    root.style.opacity = '0';
    root.style.transform = 'translate(-50%,-8px)';
    this._fadeTimer = window.setTimeout(finish, FLOWER_BLOW_BUBBLE_FADE_MS);
  }

  isVisible() {
    return this._visible;
  }
}
