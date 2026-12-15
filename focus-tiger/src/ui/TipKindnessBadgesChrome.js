/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle chrome: practice / kindness / Sanctuary badges beside Yin.
 * Display-only; Ambient / emotion must not read tip for unlocks.
 * Priority: B-track prestige (lifetime ∪ subscription) → else tip/free yin badges.
 * Click a badge → download the full-res PNG.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { onEntitlementChange } from '../core/entitlement/entitlementGate.js';
import { syncAndReadIdleBadgePack } from '../core/idlePracticeBadges.js';
import {
  getTipKindnessBadgeById,
  tipKindnessBadgeSrc
} from '../core/tipKindnessBadges.js';
import {
  getSanctuaryBadgeById,
  sanctuaryBadgeSrc
} from '../core/sanctuaryBadges.js';
import { GLASS_BLUR_CSS, GLASS_FILL, GLASS_RADIUS } from './glassPanelStyles.js';
import { pickNewestAwardedId } from '../core/badgeAwardMoment.js';
import { Z } from './zIndexLayers.js';
import { isHomeLayoutV2Enabled } from './homeLayoutV2.js';

const STYLE_ID = 'yin-tip-kindness-badges-chrome-v6';

export class TipKindnessBadgesChrome {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {Storage | null} [handlers.storage]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
    this._visibleAllowed = true;
    this._awardHoldArmed = false;
    /** @type {Set<string>} */
    this._settledIds = new Set();
    /** @type {string[]} */
    this._pendingNewIds = [];
    /** @type {string[]} */
    this._lastRenderedIds = [];
    /** @type {HTMLButtonElement | null} */
    this._heldButton = null;

    this.root = document.createElement('div');
    this.root.id = 'yin-tip-kindness-badges';
    this.root.className = 'yin-tip-kindness-badges';
    this.root.hidden = true;
    this.root.dataset.testid = 'yin-tip-kindness-badges';
    this.root.setAttribute('role', 'group');

    this.row = document.createElement('div');
    this.row.className = 'yin-tip-kindness-badges__row';

    this.root.append(this.row);
    mountRoot.appendChild(this.root);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this.refresh());
    this._unsubEntitlement = onEntitlementChange(() => this.refresh());
    this.refresh();
  }

  /**
   * Idle chrome may hide during Focusing / overlays.
   * @param {boolean} visible
   */
  setVisible(visible) {
    let next = Boolean(visible);
    if (isHomeLayoutV2Enabled()) next = false;
    this._visibleAllowed = next;
    this.refresh();
  }

  /** Hold the next newly rendered badge until the award moment decides. */
  armAwardHold() {
    this._awardHoldArmed = true;
  }

  /**
   * @param {{ fade?: boolean }} [opts]
   */
  releaseAwardHold({ fade = false, settle = false } = {}) {
    this._awardHoldArmed = false;
    const btn = this._heldButton;
    this._heldButton = null;
    this._pendingNewIds = [];
    if (btn?.isConnected) {
      btn.style.opacity = '';
      btn.classList.remove(
        'yin-tip-kindness-badges__btn--award-fade',
        'yin-tip-kindness-badges__btn--award-settle'
      );
      if (fade) btn.classList.add('yin-tip-kindness-badges__btn--award-fade');
      if (settle) btn.classList.add('yin-tip-kindness-badges__btn--award-settle');
    }
    this._settledIds = new Set(this._lastRenderedIds);
  }

  /**
   * Facts for resolveBadgeAwardPresentation. Call after the practice sync refresh.
   */
  readAwardHoldFacts() {
    const btn = this._heldButton;
    const rect = btn?.isConnected ? btn.getBoundingClientRect() : null;
    const img = btn?.querySelector('img');
    return {
      newlyAddedIds: [...this._pendingNewIds],
      orderedIds: [...this._lastRenderedIds],
      stripVisible: this._visibleAllowed === true && this.root.hidden === false,
      landingMeasurable: Boolean(rect && rect.width > 0 && rect.height > 0),
      landingEl: btn,
      src: img?.currentSrc || img?.src || ''
    };
  }

  refresh() {
    const pack = syncAndReadIdleBadgePack(this._storage);
    if (pack.kind === 'sanctuary') {
      this.root.setAttribute('aria-label', t('SANCTUARY_BADGES_BESIDE_LABEL'));
      this.root.dataset.badgeKind = 'sanctuary';
    } else if (pack.kind === 'tip') {
      this.root.setAttribute('aria-label', t('TIP_BADGES_BESIDE_LABEL'));
      this.root.dataset.badgeKind = 'tip';
    } else {
      this.root.setAttribute('aria-label', t('PRACTICE_BADGES_BESIDE_LABEL'));
      this.root.dataset.badgeKind = 'practice';
    }

    this.row.replaceChildren();
    const renderedIds = [];
    const buttons = new Map();
    for (const id of pack.ids) {
      const meta =
        pack.kind === 'sanctuary'
          ? getSanctuaryBadgeById(id)
          : getTipKindnessBadgeById(id);
      if (!meta) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'yin-tip-kindness-badges__btn';
      btn.dataset.badgeId = id;
      btn.dataset.testid = `yin-tip-badge-${id}`;
      btn.title =
        pack.kind === 'sanctuary'
          ? t('SANCTUARY_BADGES_DOWNLOAD_ONE')
          : t('TIP_BADGES_DOWNLOAD_ONE');
      btn.setAttribute('aria-label', btn.title);

      const img = document.createElement('img');
      img.className = 'yin-tip-kindness-badges__img';
      img.src =
        pack.kind === 'sanctuary'
          ? sanctuaryBadgeSrc(meta.file)
          : tipKindnessBadgeSrc(meta.file);
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;

      btn.appendChild(img);
      const file = meta.file;
      const kind = pack.kind;
      btn.addEventListener('click', () => {
        this._download(file, kind);
      });
      this.row.appendChild(btn);
      renderedIds.push(id);
      buttons.set(id, btn);
    }

    const show =
      this._visibleAllowed && pack.ids.length > 0 && !isHomeLayoutV2Enabled();
    this.root.hidden = !show;
    this._lastRenderedIds = renderedIds;

    const newcomers = renderedIds.filter((id) => !this._settledIds.has(id));
    const holdId =
      this._awardHoldArmed && show
        ? pickNewestAwardedId(newcomers, renderedIds)
        : null;
    this._heldButton = null;
    this._pendingNewIds = holdId ? newcomers : [];
    if (holdId) {
      const held = buttons.get(holdId);
      if (held) {
        held.style.opacity = '0';
        this._heldButton = held;
      }
      this._settledIds = new Set(renderedIds.filter((id) => id !== holdId));
    } else if (!this._awardHoldArmed || !show) {
      this._settledIds = new Set(renderedIds);
      this._pendingNewIds = [];
    }
  }

  /**
   * @param {string} file
   * @param {'sanctuary' | 'tip' | 'practice'} kind
   */
  _download(file, kind) {
    const a = document.createElement('a');
    a.href =
      kind === 'sanctuary'
        ? sanctuaryBadgeSrc(file)
        : tipKindnessBadgeSrc(file);
    a.download = file;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  destroy() {
    this._unsubLocale?.();
    this._unsubEntitlement?.();
    this.root.remove();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    document.getElementById('yin-tip-kindness-badges-chrome-v1')?.remove();
    document.getElementById('yin-tip-kindness-badges-chrome-v2')?.remove();
    document.getElementById('yin-tip-kindness-badges-chrome-v3')?.remove();
    document.getElementById('yin-tip-kindness-badges-chrome-v4')?.remove();
    document.getElementById('yin-tip-kindness-badges-chrome-v5')?.remove();
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .yin-tip-kindness-badges {
        position: fixed;
        /* Beside Yin (mid-right), clear of top-right Support / mute */
        z-index: ${Z.KINDNESS};
        right: max(12px, env(safe-area-inset-right, 0px));
        left: auto;
        top: max(120px, 28vh);
        bottom: auto;
        max-width: min(200px, 38vw);
        padding: 4px;
        border-radius: ${GLASS_RADIUS};
        border: none;
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        box-shadow: none;
        pointer-events: auto;
        color: #4a3426;
      }
      .yin-tip-kindness-badges__row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .yin-tip-kindness-badges__btn {
        appearance: none;
        margin: 0;
        padding: 0;
        border: none;
        background: transparent;
        cursor: pointer;
        border-radius: 50%;
        line-height: 0;
      }
      .yin-tip-kindness-badges__btn:hover {
        transform: scale(1.06);
      }
      .yin-tip-kindness-badges__btn--award-fade {
        animation: yin-badge-award-fade 280ms ease;
      }
      .yin-tip-kindness-badges__btn--award-settle {
        animation: yin-badge-award-settle 450ms cubic-bezier(.3,1.6,.5,1);
      }
      @keyframes yin-badge-award-fade {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes yin-badge-award-settle {
        from { transform: scale(1.18); }
        to { transform: none; }
      }
      .yin-tip-kindness-badges__img {
        width: 40px;
        height: 40px;
        object-fit: contain;
        border-radius: 50%;
        display: block;
        background: rgba(255, 252, 245, 0.55);
        box-shadow: 0 1px 0 rgba(255,255,255,.5) inset;
      }
      @media (max-width: 479px) {
        .yin-tip-kindness-badges {
          max-width: min(120px, 36vw);
          top: auto;
          bottom: 38vh;
          right: max(8px, env(safe-area-inset-right, 0px));
          padding: 0;
          border-radius: 0;
          background: transparent;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }
        .yin-tip-kindness-badges__row {
          gap: 4px;
          justify-content: flex-end;
        }
        .yin-tip-kindness-badges__img {
          width: 28px;
          height: 28px;
          background: rgba(255, 252, 245, 0.35);
          box-shadow: 0 1px 4px rgba(44, 31, 20, 0.12);
        }
      }
    `;
    document.head.appendChild(style);
  }
}
