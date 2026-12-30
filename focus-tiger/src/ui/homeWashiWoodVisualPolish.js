/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T161-K1 · Home zen UI washi + wood visual polish.
 * Consumes shared tokens from styles/washi-wood-theme.css.
 * Injected after T156 polish so existing T156 contracts stay intact.
 */

import { Z } from './zIndexLayers.js';
import { syncHomeZenWashiIcons, syncHomeZenWashiTopBarIcons } from './homeZenWashiIcons.js';

export const HOME_WASHI_WOOD_STYLE_ID = 'ft-home-washi-wood-visual-polish-styles';

const WASHI_FILL = `
      background-color: var(--washi-surface);
      background-image: var(--washi-fiber-image);
      background-repeat: repeat;
      background-size: 180px 180px;
      backdrop-filter: var(--washi-backdrop-blur);
      -webkit-backdrop-filter: var(--washi-backdrop-blur);
`;

export function homeWashiWoodVisualPolishCss() {
  return `
    /* Day / night washi surfaces on the home rails, top bar, and Yin bubble. */
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left {
      box-sizing: border-box;
      padding: 12px 6px 14px;
      gap: 0;
      border-radius: 22px;
      border: 1.5px solid var(--wood-frame-border);
      ${WASHI_FILL}
      box-shadow:
        var(--washi-inner-highlight),
        inset 0 0 0 1px rgba(255, 248, 236, 0.26),
        var(--washi-shadow-float);
      overflow: visible;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left > .ft-home-v2-design-card,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-reflection .quiet-reflection-card,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-circle > .qc-shared-home {
      background: transparent;
      background-image: none;
      border: none;
      border-radius: 0;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      border-bottom: 1px solid var(--shoji-divider);
      padding-top: 12px;
      padding-bottom: 12px;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-reflection,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-circle {
      border-bottom: 1px solid var(--shoji-divider);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left > :last-child,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-circle > .qc-shared-home {
      border-bottom: none;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left .ft-home-v2-design-card__title,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left .ft-home-v2-right-row__title {
      color: var(--washi-ink);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-right-list {
      position: relative;
      height: auto;
      flex: 0 0 auto;
      gap: 8px;
      padding: 16px 12px 16px;
      margin-top: 6px;
      border-radius: 18px;
      border: 1.5px solid var(--wood-frame-border);
      ${WASHI_FILL}
      box-shadow:
        var(--washi-inner-highlight),
        inset 0 0 0 1px rgba(255, 248, 236, 0.24),
        var(--washi-shadow-float);
      overflow: visible;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-right-list::before,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-right-list::after {
      content: '';
      position: absolute;
      left: -7px;
      right: -7px;
      height: 8px;
      border-radius: 999px;
      background: var(--wood-bar-gradient);
      box-shadow:
        inset 0 1px 0 rgba(255, 236, 206, 0.45),
        0 1px 2px rgba(62, 40, 20, 0.22);
      pointer-events: none;
      z-index: ${Z.LOCAL};
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-right-list::before {
      top: -5px;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-skeleton-right-list::after {
      bottom: -5px;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-right {
      overflow: visible;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row {
      position: relative;
      align-items: center;
      min-height: 78px;
      padding: 10px 22px 10px 12px;
      border-radius: 14px;
      border: 1px solid var(--shoji-divider);
      background-color: var(--washi-surface-strong);
      background-image: var(--washi-fiber-image);
      background-repeat: repeat;
      background-size: 180px 180px;
      box-shadow: var(--washi-inner-highlight), var(--washi-shadow-card);
      color: var(--washi-ink);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row:hover {
      border-color: var(--wood-frame-border);
      background-color: var(--washi-surface-strong);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row::after {
      content: '›';
      position: absolute;
      right: 10px;
      top: 50%;
      transform: translateY(-52%);
      color: var(--washi-ink-muted);
      font-size: 1.15rem;
      font-weight: 400;
      line-height: 1;
      pointer-events: none;
    }

    body.ft-home-v2-design-freeze .ft-home-v2-right-row__icon {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--washi-badge-bg);
      color: var(--washi-icon-ink);
      box-shadow:
        inset 0 0 0 1px var(--washi-badge-ring),
        inset 0 1px 0 rgba(255, 252, 245, 0.7);
    }

    body.ft-home-v2-design-freeze .ft-home-v2-right-row__icon svg {
      width: 22px;
      height: 22px;
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row__title {
      color: var(--washi-ink);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row__sub {
      color: var(--washi-ink-muted);
    }

    /* Top bar strip + pills */
    body.ft-home-layout-v2 #ft-home-v2-skeleton-topbar {
      background-color: var(--washi-surface);
      background-image: var(--washi-fiber-image);
      background-repeat: repeat;
      background-size: 180px 180px;
      backdrop-filter: var(--washi-backdrop-blur);
      -webkit-backdrop-filter: var(--washi-backdrop-blur);
      border-bottom: 1px solid var(--wood-frame-border);
      box-shadow: var(--washi-inner-highlight), 0 6px 16px rgba(78, 56, 32, 0.06);
      color: var(--washi-ink);
    }

    body.ft-home-layout-v2 .ft-home-v2-topbar__chip,
    body.ft-home-layout-v2 .ft-home-v2-topbar__note,
    body.ft-home-layout-v2 .ft-home-v2-topbar__toggle,
    body.ft-home-layout-v2 #ft-wide-more-btn,
    body.ft-home-layout-v2 #ft-home-v2-topbar-notif-slot .ft-in-app-notifications-btn {
      background-color: var(--washi-surface-strong);
      background-image: var(--washi-fiber-image);
      background-repeat: repeat;
      background-size: 140px 140px;
      border: 1px solid var(--wood-frame-border);
      color: var(--washi-ink);
      backdrop-filter: var(--washi-backdrop-blur);
      -webkit-backdrop-filter: var(--washi-backdrop-blur);
      box-shadow: var(--washi-inner-highlight), 0 2px 6px rgba(78, 56, 32, 0.06);
    }

    body.ft-home-layout-v2 #ft-home-v2-topbar-notifications svg,
    body.ft-home-layout-v2 #ft-home-v2-topbar-notif-slot svg {
      width: 16px;
      height: 16px;
      display: block;
      color: var(--washi-icon-ink);
    }

    body.ft-home-layout-v2 .ft-home-v2-topbar__globe,
    body.ft-home-layout-v2 .ft-home-v2-topbar__gear {
      color: var(--washi-icon-ink);
    }

    /* Expanded top-bar dropdowns: Language, More, Favorites (favorites opens the more sheet). */
    body.ft-home-layout-v2 #language-preference-panel,
    body.ft-home-layout-v2 #ft-wide-more-menu {
      background-color: var(--washi-surface-strong);
      background-image: var(--washi-fiber-image);
      background-repeat: repeat;
      background-size: 180px 180px;
      backdrop-filter: var(--washi-backdrop-blur);
      -webkit-backdrop-filter: var(--washi-backdrop-blur);
      border: 1.5px solid var(--wood-frame-border);
      border-radius: 18px;
      box-shadow: var(--washi-inner-highlight), var(--washi-shadow-float);
      color: var(--washi-ink);
    }

    /* Yin speech bubble (inline-styled flower welcome) */
    body.ft-home-layout-v2 #flower-blow-welcome-bubble {
      background: var(--washi-surface-strong) !important;
      background-color: var(--washi-surface-strong) !important;
      background-image: var(--washi-fiber-image) !important;
      background-repeat: repeat !important;
      border: 1px solid var(--wood-frame-border) !important;
      color: var(--washi-ink) !important;
      backdrop-filter: var(--washi-backdrop-blur);
      -webkit-backdrop-filter: var(--washi-backdrop-blur);
      box-shadow: var(--washi-inner-highlight), var(--washi-shadow-card) !important;
    }

    body.ft-home-layout-v2 #flower-blow-welcome-bubble [data-ft-flower-blow-tail] {
      background: var(--washi-surface-strong) !important;
      border-right-color: var(--wood-frame-border) !important;
      border-bottom-color: var(--wood-frame-border) !important;
    }

    body.ft-home-layout-v2 ft-onboarding-hint-bubble.onboarding-hint-bubble {
      background: var(--washi-surface-strong);
      background-image: var(--washi-fiber-image);
      border: 1px solid var(--wood-frame-border);
      color: var(--washi-ink);
      backdrop-filter: var(--washi-backdrop-blur);
      -webkit-backdrop-filter: var(--washi-backdrop-blur);
      box-shadow: var(--washi-inner-highlight), var(--washi-shadow-card);
    }


    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left p,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left span,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left .ft-home-v2-design-card__title {
      color: var(--washi-ink);
    }

    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left .ft-home-v2-today-days,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left .quiet-reflection-card__subtitle,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left .ft-your-focus-current-blurb {
      color: var(--washi-ink-muted);
    }

    html:lang(ja) body.ft-home-layout-v2 .ft-your-focus-root .ft-your-focus-current-blurb,
    body.ft-home-layout-v2 .ft-your-focus-root .ft-your-focus-current-blurb:lang(ja),
    html:lang(ja) body.ft-home-layout-v2 .ft-your-focus-root .ft-your-focus-prompt,
    body.ft-home-layout-v2 .ft-your-focus-root .ft-your-focus-prompt:lang(ja) {
      overflow-wrap: normal;
      word-break: auto-phrase;
      line-break: strict;
      text-wrap: pretty;
    }

    /* Bottom primary CTA keeps the site-wide ochre-gold gradient. */
    body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-begin-practice {
      background: linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%);
      color: #fffaf2;
      border-radius: 999px;
      box-shadow:
        inset 0 1px 0 rgba(255, 236, 196, 0.38),
        0 8px 20px rgba(142, 110, 33, 0.26),
        0 2px 6px rgba(92, 68, 40, 0.10);
    }

    body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-journey:not([hidden]) {
      background-color: var(--washi-surface);
      background-image: var(--washi-fiber-image);
      border: 1px solid var(--wood-frame-border);
      box-shadow: var(--washi-inner-highlight), var(--washi-shadow-card);
    }

    :root:has(#ft-zen-space-backdrop[data-night-backdrop='true']) body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-idle-greeting,
    body.ft-home-v2-design-freeze.ft-home-v2-desktop:has(#ft-zen-space-backdrop[data-night-backdrop='true']) #ft-home-idle-greeting {
      color: rgba(255, 244, 226, 0.94);
      text-shadow:
        0 1px 10px rgba(28, 18, 10, 0.55),
        0 0 18px rgba(40, 24, 12, 0.35);
    }
  `;
}

function markSharedClasses(doc) {
  const left = doc.getElementById('ft-home-v2-left');
  if (left?.classList) {
    left.classList.add('samatia-washi-panel', 'samatia-wood-frame');
  }
  const right = doc.getElementById('ft-home-v2-skeleton-right-list');
  if (right?.classList) {
    right.classList.add('samatia-washi-panel', 'samatia-wood-frame');
  }
  const rows = doc.querySelectorAll?.('.ft-home-v2-right-row') || [];
  for (const row of rows) row.classList?.add('samatia-washi-card');
  const pills = doc.querySelectorAll?.(
    '.ft-home-v2-topbar__chip, .ft-home-v2-topbar__note, .ft-home-v2-topbar__toggle'
  ) || [];
  for (const pill of pills) pill.classList?.add('samatia-washi-pill');
  const lang = doc.getElementById('language-preference-panel');
  if (lang?.classList) lang.classList.add('samatia-washi-dropdown', 'samatia-wood-frame');
  const more = doc.getElementById('ft-wide-more-menu');
  if (more?.classList) more.classList.add('samatia-washi-dropdown', 'samatia-wood-frame');
}

export function injectHomeWashiWoodVisualPolish(doc = globalThis.document) {
  try {
    injectHomeWashiWoodVisualPolishUnsafe(doc);
  } catch {
    // Decorative polish must never break home layout.
  }
}

function injectHomeWashiWoodVisualPolishUnsafe(doc) {
  if (!doc || !doc.head || typeof doc.createElement !== 'function') return;
  let style = typeof doc.getElementById === 'function'
    ? doc.getElementById(HOME_WASHI_WOOD_STYLE_ID)
    : null;
  const host = typeof doc.getElementById === 'function'
    ? doc.getElementById('ft-home-v2-zen-space-polish-styles')
    : null;
  if (!style && host) {
    style = host;
  }
  if (!style) {
    style = doc.createElement('style');
    style.id = HOME_WASHI_WOOD_STYLE_ID;
    doc.head.appendChild(style);
  }
  const css = homeWashiWoodVisualPolishCss();
  if (style === host) {
    const marker = '/* t160-washi-wood */';
    const base = String(style.textContent || '');
    const cut = base.indexOf(marker);
    style.textContent = (cut >= 0 ? base.slice(0, cut) : base) + marker + css;
    style.setAttribute?.('data-washi-wood', '1');
  } else {
    style.textContent = css;
  }
  syncHomeZenWashiIcons(doc);
  syncHomeZenWashiTopBarIcons(doc);
  markSharedClasses(doc);
}

export function removeHomeWashiWoodVisualPolish(doc = globalThis.document) {
  if (!doc || typeof doc.getElementById !== 'function') return;
  doc.getElementById(HOME_WASHI_WOOD_STYLE_ID)?.remove?.();
}
