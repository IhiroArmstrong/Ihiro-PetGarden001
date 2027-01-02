/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Design-freeze home layout (Brief §2–§5): five zones when `homeLayoutV2` is on.
 * Replaces legacy skeleton labels with production glass cards and default right rail.
 */

import { getHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import { t, getLocale, onLocaleChange } from '../locales/i18n.js';
import { hacpText, hasHacpTextKey } from '../core/hacp/hacpText.js';
import { installCompanionRhythmListener } from '../core/hacp/companionRhythmStore.js';
import { ensureHacpDrawerStyles } from './hacp/HacpDrawerUI.js';
import {
  repaintHomeLayoutV2LocaleLabels,
  watchHomeLayoutV2LocaleLabels
} from './homeLayoutV2LeftLive.js';
import { suppressHomeLayoutV2IdleDockChrome } from './homeLayoutV2IdleDockSuppress.js';
import {
  activateHomeLayoutV2RightEntry,
  isHomeLayoutV2RightRowVisible
} from './homeLayoutV2RightWire.js';
import { syncHomeLayoutV2ThoughtDropOpen } from './homeLayoutV2ThoughtDropOpen.js';
import { syncHomeLayoutV2TopBar } from './homeLayoutV2TopBar.js';
import { Z } from './zIndexLayers.js';
const HOME_V2_REGION_LEFT = 'ft-home-v2-left';
const HOME_V2_REGION_RIGHT = 'ft-home-v2-right';
const HOME_V2_BODY_CLASS = 'ft-home-layout-v2';

export const HOME_V2_SKELETON_STYLE_ID = 'ft-home-v2-design-freeze-styles';
export const HOME_V2_SKELETON_BODY_CLASS = 'ft-home-v2-design-freeze';
export const HOME_V2_SKELETON_TOPBAR_ID = 'ft-home-v2-skeleton-topbar';
export const HOME_V2_SKELETON_JOURNEY_GHOST_ID = 'ft-home-v2-skeleton-journey-ghost';
export const HOME_V2_SKELETON_CENTER_ID = 'ft-home-v2-skeleton-center-markers';

export const HOME_V2_SKELETON_LEFT_CALM_ID = 'ft-home-v2-skeleton-left-calm';
export const HOME_V2_SKELETON_LEFT_TODAY_ID = 'ft-home-v2-skeleton-left-today';
export const HOME_V2_SKELETON_LEFT_WHERE_ID = 'ft-home-v2-skeleton-left-where';
export const HOME_V2_CENTER_STAGE_ID = 'ft-home-v2-center-stage';

/** Warm fill behind Yin on `#sprite-stage` — light horizontal vignette (not vertical). */
export const HOME_V2_CENTER_FACE_BG =
  'linear-gradient(90deg, #D9D0BE 0%, #E7E0CF 50%, #D9D0BE 100%)';

/** Begin Practice pill (Home v5 @1280×800). */
export const HOME_V2_BEGIN_PRACTICE_BG =
  'linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)';

/** Begin Practice label cap height ≈19px; width ≈134px @1280×800. */
export const HOME_V2_BEGIN_PRACTICE_FONT_PX = 19;
export const HOME_V2_BEGIN_PRACTICE_FONT_WEIGHT = 700;

/** Warm soft drop under the pill (baseline ≈#D3C7A9 against #EDE7D9). */
export const HOME_V2_BEGIN_PRACTICE_SHADOW =
  '0 5px 16px rgba(211, 199, 169, 0.58), 0 3px 8px rgba(163, 140, 95, 0.22)';

/** Idle greeting type size (baseline measured cap height ≈19px). */
export const HOME_V2_IDLE_GREETING_FONT_PX = 19;
/** Letter-spacing to match baseline text width ≈224px @1280×800. */
export const HOME_V2_IDLE_GREETING_LETTER_SPACING = '0.38px';
export const HOME_V2_IDLE_GREETING_FONT_WEIGHT = 500;

/** Outer center shell gradient (Home v5 measured @1280×800). */
export const HOME_V2_CENTER_STAGE_BG =
  'linear-gradient(180deg, #FCF9F2 0%, #ECE6D8 100%)';

/** Ratios vs `#ft-home-v2-center-stage` border box (Home v5 @1280×800). */
export const HOME_V2_CENTER_INSET_X_RATIO = 0.032;
export const HOME_V2_CENTER_INNER_BOTTOM_RATIO = 0.794;
export const HOME_V2_CENTER_GREETING_TOP_RATIO = 0.822;
export const HOME_V2_CENTER_BUTTON_TOP_RATIO = 0.873;
export const HOME_V2_CENTER_BUTTON_HEIGHT_RATIO = 0.093;
export const HOME_V2_CENTER_BUTTON_WIDTH_RATIO = 0.359;

/**
 * @param {HTMLElement} parent
 * @param {HTMLElement[]} nodes
 */
function appendEl(parent, ...nodes) {
  if (typeof parent.append === 'function') parent.append(...nodes);
  else for (const n of nodes) parent.appendChild(n);
}

/** @type {(() => void) | null} */
let localeUnsub = null;

/** @type {ReadonlyArray<{ id: string, badgeKey?: string, titleKey: string, subKey: string, proxy: string }>} */
export const HOME_V2_SKELETON_RIGHT_ROWS = Object.freeze([
  {
    // T167-K1: slot 1 is the HACP (Human-AI Co-Practice) entry drawer.
    // The DOM id is preserved so orientation / icon / inventory selectors stay stable.
    // Sit with Yin stays as sub-menu #1 inside the HACP drawer.
    id: 'ft-home-v2-skeleton-right-sit-yin',
    badgeKey: 'HACP_ENTRY_BADGE',
    titleKey: 'HACP_ENTRY_TITLE',
    subKey: 'HACP_ENTRY_SUBTITLE',
    proxy: 'hacp'
  },
  {
    id: 'ft-home-v2-skeleton-right-thought-drop',
    titleKey: 'HOME_V2_RIGHT_THOUGHT_DROP',
    subKey: 'HOME_V2_RIGHT_THOUGHT_DROP_SUB',
    proxy: 'confide'
  },
  {
    id: 'ft-home-v2-skeleton-right-guided',
    titleKey: 'HOME_V2_RIGHT_GUIDED',
    subKey: 'HOME_V2_RIGHT_GUIDED_SUB',
    proxy: 'guided-meditation'
  },
  {
    // T134-K5: slot 4 is My Personal Rituals (opens the rituals library via the
    // existing 'my-practices' menu proxy). The DOM id is kept so orientation /
    // inventory selectors stay stable. "Sit with a question" stays in the ⋯ menu.
    id: 'ft-home-v2-skeleton-right-question',
    titleKey: 'T134_K5_RIGHT_PERSONAL_RITUALS',
    subKey: 'T134_K5_RIGHT_PERSONAL_RITUALS_SUB',
    proxy: 'my-practices'
  },
  {
    id: 'ft-home-v2-skeleton-right-grounding',
    titleKey: 'GROUND_EXERCISE_MENU_LABEL',
    subKey: 'MENU_ROW_HINT_GROUND',
    proxy: 'ground-exercise'
  }
]);

const LEFT_SLOTS = Object.freeze([
  {
    id: HOME_V2_SKELETON_LEFT_CALM_ID,
    labelKey: 'HOME_V2_CARD_CALM',
    nodeIds: Object.freeze(['focus-hud'])
  },
  {
    id: HOME_V2_SKELETON_LEFT_TODAY_ID,
    labelKey: 'HOME_V2_CARD_TODAY',
    nodeIds: Object.freeze(['ft-home-v2-left-aggregate'])
  },
  {
    id: HOME_V2_SKELETON_LEFT_WHERE_ID,
    labelKey: 'HOME_V2_CARD_WHERE',
    nodeIds: Object.freeze(['weekly-practice-heatmap-cluster'])
  }
]);

/**
 * @returns {void}
 */
function injectDesignFreezeStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(HOME_V2_SKELETON_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HOME_V2_SKELETON_STYLE_ID;
  style.textContent = `
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-v2-left-aggregate {
      margin: 0;
    }
  body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-v2-left-heading,
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-v2-honesty-log,
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-zone-memories,
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-v2-skeleton-journey-ghost,
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_CENTER_ID},
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-try-another,
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-wide-home-ctas__row,
    body.${HOME_V2_SKELETON_BODY_CLASS} .session-start-dock__micro-ritual-entry,
    body.${HOME_V2_SKELETON_BODY_CLASS} .session-start-dock__honesty-entry,
    body.${HOME_V2_SKELETON_BODY_CLASS} #quick-start-focus,
    body.${HOME_V2_SKELETON_BODY_CLASS} #yin-coin-panel:not(.is-visible),
    body.${HOME_V2_SKELETON_BODY_CLASS} #yin-coin-panel:not(.is-visible) *,
    body.${HOME_V2_SKELETON_BODY_CLASS} #yin-coin-panel[hidden],
    body.${HOME_V2_SKELETON_BODY_CLASS} #yin-coin-panel[hidden] *,
    body.${HOME_V2_SKELETON_BODY_CLASS} .yin-coin-panel__mark,
    body.${HOME_V2_SKELETON_BODY_CLASS} .yin-coin-panel__ceremonial-mark,
    body.${HOME_V2_SKELETON_BODY_CLASS} #language-preference-fab,
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-sanctuary-nav-compass-fab {
      display: none !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #weekly-practice-heatmap-cluster::before,
    body.${HOME_V2_SKELETON_BODY_CLASS} #weekly-practice-heatmap-cluster [data-zone-label],
    body.${HOME_V2_SKELETON_BODY_CLASS} #weekly-practice-heatmap-cluster .growth-journey-home-line,
    body.${HOME_V2_SKELETON_BODY_CLASS} #weekly-practice-heatmap-cluster .growth-journey-home-line__text {
      display: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-design-card {
      flex: 0 0 auto;
      min-height: 0;
      min-width: 0;
      padding: 14px 16px;
      border-radius: 22px;
      background: rgba(255, 252, 245, 0.56);
      border: 1px solid rgba(139, 115, 85, 0.14);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 8px 24px rgba(44, 31, 20, 0.05);
      box-sizing: border-box;
      overflow: visible;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-design-card__title {
      margin: 0 0 8px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgba(74, 58, 40, 0.62);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} {
      flex: 0 0 auto;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_TODAY_ID} {
      flex: 0 0 auto;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_WHERE_ID} {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_WHERE_ID} .ft-home-v2-design-card__body {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 0;
      gap: 8px;
      padding-top: 28px;
      overflow-x: hidden;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding-bottom: 6px;
    }
    /* TD-03 SC-09: keep the goals "Add" button (追加) fully visible at the
       bottom of the Where scroll viewport when JA copy wraps taller.
       Separate override so the base (narrow/tablet) rule above stays unchanged. */
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_WHERE_ID} .ft-home-v2-design-card__body.ft-home-v2-design-card__body {
      padding-bottom: 14px;
      scroll-padding-bottom: 14px;
    }
    /* Wide 1280x800: the consent line "Save goals on this device only (not uploaded)"
       wrapped to two lines and its second line was clipped by the Where scroll viewport.
       Reclaim the spare gap under the card title (28px -> 8px) so the full consent label
       fits on the first screen, and keep bottom breathing room when scrolled to the end. */
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .ft-home-v2-design-card__body {
      padding-top: 8px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .ft-home-v2-where-detail-scroll {
      padding-bottom: 12px;
      scroll-padding-bottom: 12px;
    }
    /* P1 UI polish: at 1280x800 the Where scroll viewport ended ~6px into the
       "What you want to practice" heading, leaving only the tops of its glyphs.
       Reclaim the spare bottom padding (card 14px -> 6px, body 14px -> 2px) so the
       viewport ends in the gap under that heading: the heading is fully readable and
       the next line is not sliced. Scrolled-to-end breathing room stays on the inner scroll. */
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} {
      padding-bottom: 6px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .ft-home-v2-design-card__body.ft-home-v2-design-card__body {
      padding-bottom: 2px;
    }
    /* R1-S2 & R1-S4(JA) 1280x800: reclaim vertical slack in desktop left-rail cards
       and Where goals spacing so the first line under "What you want to practice" /
       「練習したいこと」("No goals yet." / 「まだ目標はありません。」) fits cleanly
       above the scroll fold with zero horizontal clipping. */
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_CALM_ID},
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_TODAY_ID} {
      padding: 10px 16px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .growth-journey-detail__goals {
      margin-top: 8px;
      padding-top: 8px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .growth-journey-detail__goals-title {
      margin-bottom: 4px;
    }
    /* 1440x900 wide idle: the Where scroll viewport ended ~13px above the bottom of
       the "Add goal" button, so the default empty state showed the button cut in half.
       Tighten the redundant gaps above the button (detail rows gap 8 -> 4, rhythm
       tail 12 -> 6, goals empty-copy tail 10 -> 6, goals form gap 8 -> 6) so the whole
       button plus breathing room fits without scrolling. Longer content still scrolls. */
    @media (min-height: 861px) {
      body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .ft-home-v2-where-detail-scroll {
        gap: 4px;
      }
      body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .growth-journey-detail__rhythm {
        margin-bottom: 6px;
      }
      body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .growth-journey-detail__goals-empty {
        margin-bottom: 6px;
      }
      body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_LEFT_WHERE_ID} .growth-journey-detail__goals-form {
        gap: 6px;
      }
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} .ft-home-v2-design-card__title {
      display: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop,
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet {
      --ft-v2-center-w: calc(
        100vw - 2 * (var(--ft-v2-pad, 16px) + var(--ft-v2-side, 232px) + 12px)
      );
      --ft-v2-center-stage-h: calc(
        100vh - var(--ft-v2-top, 64px) - var(--ft-v2-bottom, 88px)
      );
      --ft-v2-center-edge: calc(
        var(--ft-v2-pad, 16px) + var(--ft-v2-side, 232px) + 12px
      );
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_CENTER_STAGE_ID} {
      position: fixed;
      top: var(--ft-v2-top, 64px);
      bottom: var(--ft-v2-bottom, 88px);
      left: calc(var(--ft-v2-pad, 16px) + var(--ft-v2-side, 232px) + 12px);
      right: calc(var(--ft-v2-pad, 16px) + var(--ft-v2-side, 232px) + 12px);
      z-index: ${Z.LOCAL};
      display: flex;
      flex-direction: column;
      gap: 0;
      padding: 0;
      pointer-events: none;
      border-radius: 28px;
      background: ${HOME_V2_CENTER_STAGE_BG};
      border: 1px solid rgba(139, 115, 85, 0.16);
      box-shadow: 0 10px 32px rgba(44, 31, 20, 0.04);
      overflow: hidden;
      box-sizing: border-box;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-center-stage__face {
      flex: 1 1 auto;
      min-height: 0;
      background: ${HOME_V2_CENTER_FACE_BG};
      border-radius: 20px;
      border: 1px solid rgba(139, 115, 85, 0.22);
      box-shadow:
        inset 0 1px 0 rgba(255, 252, 245, 0.5),
        0 6px 16px rgba(44, 31, 20, 0.05);
      overflow: hidden;
      box-sizing: border-box;
    }
    /* Face frame on .ft-home-v2-center-stage__face (responsive fix #14). */
    body.${HOME_V2_SKELETON_BODY_CLASS} #sprite-stage {
      background: transparent;
      border: none;
      box-shadow: none;
      border-radius: 0;
      box-sizing: border-box;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-center-stage__dock {
      flex: 1 1 auto;
      min-height: 0;
      pointer-events: none;
      background: transparent;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #sprite-stage,
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #sprite-stage {
      top: calc(
        var(--ft-v2-top, 64px) + var(--ft-v2-center-w) * ${HOME_V2_CENTER_INSET_X_RATIO}
      ) !important;
      left: calc(
        var(--ft-v2-center-edge) + var(--ft-v2-center-w) * ${HOME_V2_CENTER_INSET_X_RATIO}
      ) !important;
      right: calc(
        var(--ft-v2-center-edge) + var(--ft-v2-center-w) * ${HOME_V2_CENTER_INSET_X_RATIO}
      ) !important;
      bottom: auto !important;
      height: calc(
        var(--ft-v2-center-stage-h) * ${HOME_V2_CENTER_INNER_BOTTOM_RATIO} -
          var(--ft-v2-center-w) * ${HOME_V2_CENTER_INSET_X_RATIO}
      ) !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-design-card__body {
      min-width: 0;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #weekly-practice-heatmap-cluster {
      position: absolute !important;
      width: 1px !important;
      height: 1px !important;
      overflow: hidden !important;
      clip: rect(0 0 0 0);
      opacity: 0;
      pointer-events: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud {
      position: static !important;
      width: auto !important;
      height: auto !important;
      overflow: visible !important;
      clip: auto !important;
      opacity: 1 !important;
      pointer-events: auto !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud {
      min-width: 0;
      padding: 0;
      border: none;
      background: transparent;
      box-shadow: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-calm-face {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 10px;
      min-height: 56px;
      min-width: 0;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud,
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud,
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud__row {
      display: contents;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud__gauge {
      order: 1;
      position: relative;
      width: 56px;
      height: 56px;
      flex-shrink: 0;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud__streak {
      order: 3;
      flex-shrink: 0;
      margin-left: auto;
      --meter-size: 48px;
      opacity: 1;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud__meta,
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud__bar,
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud__detail {
      display: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_CALM_ID} #focus-hud .ft-hud {
      --ft-hud-fill: var(--ft-hud-fill, 0);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-calm-copy {
      order: 2;
      flex: 1 1 auto;
      min-width: 0;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-calm-copy strong {
      display: block;
      font-size: 1.05rem;
      font-weight: 650;
      color: rgba(74, 58, 40, 0.92);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-calm-copy span {
      display: block;
      margin-top: 2px;
      font-size: 0.92rem;
      color: rgba(74, 58, 40, 0.7);
      font-variant-numeric: tabular-nums;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_TODAY_ID} .ft-home-v2-today-min {
      margin: 0;
      font-size: 1.7rem;
      font-weight: 750;
      letter-spacing: -0.02em;
      color: rgba(40, 32, 24, 0.92);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_LEFT_TODAY_ID} .ft-home-v2-today-days {
      margin: 4px 0 0;
      font-size: 0.92rem;
      color: rgba(74, 58, 40, 0.72);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-where-detail-scroll {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      flex: 1 1 auto;
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
      margin-top: 4px;
      padding-right: 2px;
      gap: 8px;
      -webkit-overflow-scrolling: touch;
      overflow-anchor: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__not-level,
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__here,
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__next,
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__lifetime {
      display: block;
      position: relative;
      width: 100%;
      clear: both;
      float: none;
      margin: 0;
      padding: 0;
    }
    /* K-27: progress track is hidden in v2 Where embed; hide orphan track-hint too. */
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__track-hint {
      display: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__next[hidden] {
      display: none !important;
    }
    /* K-27: clearer section hierarchy for goals / notebook / practice paper. */
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__goals,
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__notebook,
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__paper {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px solid rgba(44, 31, 20, 0.16);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__goals-title,
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__notebook-title,
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__paper-title {
      margin: 0 0 8px;
      font-size: 0.92rem;
      font-weight: 700;
      line-height: 1.35;
      color: rgba(44, 31, 20, 0.9);
      letter-spacing: 0.01em;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__lotus-row {
      position: relative !important;
      display: flex !important;
      flex: 0 0 auto;
      flex-direction: row;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: flex-start;
      align-self: stretch;
      gap: 6px;
      width: 100%;
      min-height: 44px;
      margin: 8px 0 0;
      overflow: hidden;
      isolation: isolate;
      float: none !important;
      inset: auto !important;
      left: auto !important;
      top: auto !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__lotus-row[hidden] {
      display: none !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: hidden !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}
      #ft-home-v2-skeleton-left-where
      .lotus-pond-bloom {
      position: relative !important;
      float: none !important;
      display: block !important;
      flex: 0 0 auto !important;
      inset: auto !important;
      left: auto !important;
      top: auto !important;
      width: 36px !important;
      max-width: 36px !important;
      height: 36px !important;
      object-fit: contain;
      transform: none !important;
      transform-origin: 50% 50%;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}
      .ft-home-v2-where-detail-scroll
      .growth-journey-detail__track {
      display: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}
      .ft-home-v2-where-detail-scroll
      .growth-journey-detail__title,
    body.${HOME_V2_SKELETON_BODY_CLASS}
      .ft-home-v2-where-detail-scroll
      .growth-journey-detail__close {
      display: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-where-copy {
      margin: 0;
      padding: 0;
      flex: 0 0 auto;
      font-size: 12px;
      line-height: 1.35;
      color: rgba(44, 31, 20, 0.72);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-week-dots {
      display: flex;
      flex-direction: row;
      align-items: flex-start;
      justify-content: space-between;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-week-dots li {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      min-width: 14px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-week-dots .ft-home-v2-week-cell {
      width: 12px;
      height: 12px;
      border-radius: 4px;
      box-sizing: border-box;
      background: var(--color-ink-faint, rgba(46, 43, 40, 0.1));
      border: 1px solid transparent;
      display: block;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-week-dots .ft-home-v2-week-cell[data-lit="1"] {
      background: var(--color-accent, #b5623a);
      border-color: transparent;
      opacity: 0.78;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-week-dots .ft-home-v2-week-cell[data-today="1"] {
      box-shadow: 0 0 0 1.5px rgba(181, 98, 58, 0.62);
      outline: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-week-dots .weekly-practice-heatmap__dow {
      font-size: 8px;
      line-height: 1;
      letter-spacing: 0.02em;
      color: rgba(74, 58, 40, 0.42);
      font-weight: 500;
      user-select: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-week-dots .weekly-practice-heatmap__dow--today {
      color: rgba(74, 58, 40, 0.78);
      font-weight: 600;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #ft-home-v2-right,
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #ft-home-v2-right {
      overflow: hidden !important;
      scrollbar-width: none;
      background: transparent;
      border: none;
      border-radius: 0;
      box-shadow: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} img[src*="yin-coin"] {
      display: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #yin-coin-panel.is-visible img[src*="yin-coin"] {
      display: block !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #ft-home-v2-right::-webkit-scrollbar,
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #ft-home-v2-right::-webkit-scrollbar {
      display: none;
      width: 0;
      height: 0;
    }
    @media (max-height: 720px) {
      body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #ft-home-v2-left,
      body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #ft-home-v2-right,
      body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #ft-home-v2-left,
      body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #ft-home-v2-right {
        overflow: hidden !important;
      }
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      flex: 1 1 0;
      min-height: 0;
      width: 100%;
      margin: 0;
      padding: 10px 12px;
      border: 1px solid rgba(139, 115, 85, 0.12);
      border-radius: 18px;
      background: rgba(255, 252, 245, 0.96);
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      overflow: hidden;
      text-align: left;
      cursor: pointer;
      box-sizing: border-box;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row__text {
      flex: 1 1 auto;
      min-width: 0;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row__title {
      margin: 0;
      font-size: 0.88rem;
      font-weight: 650;
      color: rgba(74, 58, 40, 0.94);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row__sub {
      margin: 2px 0 0;
      font-size: 0.72rem;
      color: rgba(74, 58, 40, 0.66);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row__more {
      display: none !important;
    }
    /* T134-K5: Japanese right-rail labels break on phrase boundaries. */
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row:lang(ja) .ft-home-v2-right-row__title,
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row:lang(ja) .ft-home-v2-right-row__sub,
    :lang(ja) body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row__title,
    :lang(ja) body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row__sub {
      word-break: auto-phrase;
      overflow-wrap: anywhere;
      line-break: strict;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-v2-skeleton-right-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: 100%;
      height: 100%;
      min-height: 0;
      flex: 1 1 auto;
      overflow: hidden;
      box-sizing: border-box;
      padding: 0;
      margin: 0;
      background: transparent;
      border: none;
      border-radius: 0;
      /* flex gap 露出页面底色；寅币卡已在 v2 非可见时卸下单卡，不靠外壳填缝 */
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-v2-skeleton-right-list::-webkit-scrollbar {
      display: none;
      width: 0;
      height: 0;
    }
    /* F-17: while Rise reflection is mounted, hide idle greeting + Begin Practice
       so they do not bleed through the semi-transparent reflection card. */
    body.${HOME_V2_SKELETON_BODY_CLASS}:has(#tiger-reflection-moment) #ft-wide-home-ctas,
    body.${HOME_V2_SKELETON_BODY_CLASS}:has(#tiger-reflection-moment) #ft-home-idle-greeting,
    body.${HOME_V2_SKELETON_BODY_CLASS}:has(#tiger-reflection-moment) #ft-home-begin-practice,
    body.${HOME_V2_BODY_CLASS}:has(#tiger-reflection-moment) #ft-wide-home-ctas,
    body.${HOME_V2_BODY_CLASS}:has(#tiger-reflection-moment) #ft-home-idle-greeting,
    body.${HOME_V2_BODY_CLASS}:has(#tiger-reflection-moment) #ft-home-begin-practice {
      display: none !important;
      visibility: hidden !important;
      pointer-events: none !important;
      opacity: 0 !important;
    }
    /* Beat class display:flex so HTML hidden is real (not painted). */
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-right-row[hidden] {
      display: none !important;
    }
    /* Centering restored in homeLayoutV2ResponsiveZIndexFix (#15). */
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #session-start-dock,
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #session-start-dock {
      /* keep translateX(-50%) — do not force transform:none */
    }
    /* v2 id rules use display:!important; [hidden] on dock must still unpaint Begin Practice. */
    body.${HOME_V2_SKELETON_BODY_CLASS} #session-start-dock[hidden],
    body.${HOME_V2_SKELETON_BODY_CLASS} #session-start-dock[hidden] #ft-wide-home-ctas,
    body.${HOME_V2_SKELETON_BODY_CLASS} #session-start-dock[hidden] #ft-home-begin-practice,
    body.${HOME_V2_SKELETON_BODY_CLASS} #session-start-dock[hidden] #ft-home-idle-greeting {
      display: none !important;
      pointer-events: none !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #ft-wide-home-ctas,
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #ft-wide-home-ctas {
      display: block !important;
      position: fixed !important;
      top: var(--ft-v2-top, 64px) !important;
      left: var(--ft-v2-center-edge) !important;
      right: var(--ft-v2-center-edge) !important;
      bottom: auto !important;
      width: auto !important;
      height: var(--ft-v2-center-stage-h) !important;
      max-width: none !important;
      margin: 0 !important;
      padding: 0 !important;
      transform: none !important;
      pointer-events: none;
      background: transparent;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-begin-practice {
      display: inline-flex !important;
      position: absolute !important;
      align-items: center;
      justify-content: center;
      top: calc(100% * ${HOME_V2_CENTER_BUTTON_TOP_RATIO}) !important;
      left: 50% !important;
      right: auto !important;
      bottom: auto !important;
      transform: translateX(-50%) !important;
      width: calc(var(--ft-v2-center-w) * ${HOME_V2_CENTER_BUTTON_WIDTH_RATIO}) !important;
      height: calc(
        var(--ft-v2-center-stage-h) * ${HOME_V2_CENTER_BUTTON_HEIGHT_RATIO}
      ) !important;
      min-width: 0 !important;
      max-width: none !important;
      padding: 0 16px !important;
      box-sizing: border-box;
      pointer-events: auto;
      background: ${HOME_V2_BEGIN_PRACTICE_BG};
      font-size: ${HOME_V2_BEGIN_PRACTICE_FONT_PX}px !important;
      font-weight: ${HOME_V2_BEGIN_PRACTICE_FONT_WEIGHT} !important;
      line-height: ${HOME_V2_BEGIN_PRACTICE_FONT_PX}px !important;
      letter-spacing: 0.01em !important;
      box-shadow: ${HOME_V2_BEGIN_PRACTICE_SHADOW};
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-begin-practice:active:not(:disabled) {
      transform: translateX(-50%) scale(0.98) !important;
    }
    /* I-23 regression: overlay-suppress / growth cards set [hidden] on
       #ft-wide-home-ctas, but the v2 desktop/tablet rule above forces
       display:block !important and beats .ft-wide-home-ctas[hidden].
       Before I-23 the opaque Sit-with-a-question card + backdrop covered
       Begin Practice; the transparent sitting picture exposes it over
       End early. Make [hidden] on the home CTA nav real again. */
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #ft-wide-home-ctas[hidden],
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #ft-wide-home-ctas[hidden],
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-wide-home-ctas[hidden] #ft-home-begin-practice,
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-wide-home-ctas[hidden] #ft-home-idle-greeting {
      display: none !important;
      pointer-events: none !important;
    }
    /* Wave 7-C: 768x1024 tablet home clearance. Scoped to the tablet band only
       (body.ft-home-v2-tablet = 480-899px); phone (<480) and desktop (>=900) untouched. */
    /* Begin Practice: width/height were ratios of center width / stage height, so the
       tall narrow tablet stage made a 148x82 fat ellipse. Use a compact content-sized pill. */
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #ft-home-begin-practice {
      width: auto !important;
      height: auto !important;
      min-width: 0 !important;
      min-height: 56px !important;
      padding: 0 30px !important;
      white-space: nowrap !important;
      border-radius: 999px !important;
      top: calc(
        100% * ${HOME_V2_CENTER_BUTTON_TOP_RATIO} +
          (var(--ft-v2-center-stage-h) * ${HOME_V2_CENTER_BUTTON_HEIGHT_RATIO} - 56px) / 2
      ) !important;
    }
    /* Where card: reclaim the 28px gap under the card title (same as desktop) and
       tighten section spacing so the Practice Paper section is reached sooner; keep
       the section scrollable with bottom breathing room. */
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #${HOME_V2_SKELETON_LEFT_WHERE_ID} {
      padding: 12px 12px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #${HOME_V2_SKELETON_LEFT_WHERE_ID} .ft-home-v2-design-card__body {
      padding-top: 8px;
      gap: 6px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__goals,
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__notebook,
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__paper {
      margin-top: 8px;
      padding-top: 8px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #${HOME_V2_SKELETON_LEFT_WHERE_ID} .ft-home-v2-where-detail-scroll {
      padding-bottom: 12px;
      scroll-padding-bottom: 12px;
    }
    /* Goal input placeholder: slightly smaller type + tighter padding on tablet. */
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet
      #ft-home-v2-skeleton-left-where
      .growth-journey-detail__goals
      input.growth-journey-detail__goals-input {
      font-size: 13px !important;
      padding-left: 8px !important;
      padding-right: 8px !important;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #ft-home-idle-greeting {
      display: block !important;
      position: fixed !important;
      top: calc(
        var(--ft-v2-top, 64px) +
          var(--ft-v2-center-stage-h) * ${HOME_V2_CENTER_GREETING_TOP_RATIO}
      ) !important;
      left: var(--ft-v2-center-edge) !important;
      right: var(--ft-v2-center-edge) !important;
      width: auto !important;
      max-width: none !important;
      margin: 0 !important;
      padding: 0 !important;
      text-align: center !important;
      font-size: ${HOME_V2_IDLE_GREETING_FONT_PX}px !important;
      line-height: ${HOME_V2_IDLE_GREETING_FONT_PX}px !important;
      font-weight: ${HOME_V2_IDLE_GREETING_FONT_WEIGHT} !important;
      letter-spacing: ${HOME_V2_IDLE_GREETING_LETTER_SPACING} !important;
      color: rgba(44, 31, 20, 0.88);
      pointer-events: none;
    }
  `;
  document.head.appendChild(style);
}

/**
 * @param {string} id
 * @param {string} labelKey
 * @returns {{ slot: HTMLElement, body: HTMLElement }}
 */
function ensureNamedCard(id, labelKey) {
  let slot = document.getElementById(id);
  if (!slot) {
    slot = document.createElement('section');
    slot.id = id;
    slot.className = 'ft-home-v2-design-card';
    slot.dataset.testid = id;
    const cap = document.createElement('h2');
    cap.className = 'ft-home-v2-design-card__title';
    cap.dataset.labelKey = labelKey;
    cap.textContent = t(labelKey);
    const body = document.createElement('div');
    body.className = 'ft-home-v2-design-card__body';
    body.dataset.testid = `${id}-body`;
    appendEl(slot, cap, body);
  }
  let title = null;
  let body = null;
  if (typeof slot.querySelector === 'function') {
    title = slot.querySelector('.ft-home-v2-design-card__title');
    body = slot.querySelector('.ft-home-v2-design-card__body');
  }
  if (title?.dataset?.labelKey) title.textContent = t(title.dataset.labelKey);
  if (!body) {
    body = document.createElement('div');
    body.className = 'ft-home-v2-design-card__body';
    slot.appendChild(body);
  }
  return { slot, body };
}

/**
 * @param {HTMLElement} body
 * @param {string[]} nodeIds
 */
function tuckNodesInto(body, nodeIds) {
  for (const nodeId of nodeIds) {
    const node = document.getElementById(nodeId);
    if (!node || node.parentElement === body) continue;
    body.appendChild(node);
  }
}

/**
 * @param {HTMLElement} left
 */
function ensureCalmFace(body) {
  const query = typeof body.querySelector === 'function' ? body.querySelector.bind(body) : null;
  let face = query?.('.ft-home-v2-calm-face') ?? null;
  if (!face) {
    face = document.createElement('div');
    face.className = 'ft-home-v2-calm-face';
    body.appendChild(face);
  }
  face.querySelector?.('.ft-home-v2-calm-ring')?.remove();
  face.querySelector?.('.ft-home-v2-calm-dots')?.remove();

  let copy = query?.('.ft-home-v2-calm-copy') ?? null;
  if (!copy) {
    copy = document.createElement('div');
    copy.className = 'ft-home-v2-calm-copy';
    const name = document.createElement('strong');
    name.textContent = t('STATE_IDLE');
    const time = document.createElement('span');
    time.textContent = '00:00';
    appendEl(copy, name, time);
    face.appendChild(copy);
  }

  const hud = document.getElementById('focus-hud');
  if (hud && hud.parentElement !== face) {
    face.insertBefore(hud, copy);
  }
}

function ensureWhereFace(body) {
  if (typeof body.querySelector === 'function' && body.querySelector('.ft-home-v2-where-copy')) {
    const copy = body.querySelector('.ft-home-v2-where-copy');
    if (copy && copy.dataset?.journeyBound !== '1') {
      copy.textContent = t('HOME_V2_WHERE_COPY');
    }
    body.querySelector?.('.ft-home-v2-where-head')?.remove?.();
    body.querySelector?.('.ft-home-v2-where-help')?.remove?.();
    body.querySelector?.('.ft-home-v2-where-compass')?.remove?.();
    const weekDots = body.querySelector('.ft-home-v2-week-dots');
    weekDots?.querySelectorAll?.('li')?.forEach((li) => {
      if (li.querySelector('.ft-home-v2-week-cell')) return;
      const legacy = li.querySelector('i');
      if (!legacy) return;
      const cell = document.createElement('span');
      cell.className = 'ft-home-v2-week-cell weekly-practice-heatmap__cell';
      cell.dataset.lit = '0';
      cell.dataset.today = '0';
      legacy.replaceWith(cell);
      const cap = li.querySelector('span:not(.ft-home-v2-week-cell)');
      if (cap && !cap.classList.contains('weekly-practice-heatmap__dow')) {
        cap.classList.add('weekly-practice-heatmap__dow');
      }
    });
    return;
  }
  const copy = document.createElement('p');
  copy.className = 'ft-home-v2-where-copy';
  copy.textContent = t('HOME_V2_WHERE_COPY');
  const dots = document.createElement('ul');
  dots.className = 'ft-home-v2-week-dots';
  dots.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 7; i += 1) {
    const li = document.createElement('li');
    const cell = document.createElement('span');
    cell.className = 'ft-home-v2-week-cell weekly-practice-heatmap__cell';
    cell.dataset.lit = '0';
    cell.dataset.today = '0';
    const cap = document.createElement('span');
    cap.className = 'weekly-practice-heatmap__dow';
    cap.setAttribute('aria-hidden', 'true');
    appendEl(li, cell, cap);
    dots.appendChild(li);
  }
  appendEl(body, copy, dots);
}

function syncLeftSlots(left) {
  for (const spec of LEFT_SLOTS) {
    const { slot, body } = ensureNamedCard(spec.id, spec.labelKey);
    tuckNodesInto(body, [...spec.nodeIds]);
    if (spec.id === HOME_V2_SKELETON_LEFT_CALM_ID) ensureCalmFace(body);
    if (spec.id === HOME_V2_SKELETON_LEFT_WHERE_ID) ensureWhereFace(body);
    if (slot.parentElement !== left) left.appendChild(slot);
  }
}

/**
 * @param {string} proxy
 */
function proxyRightRow(proxy) {
  activateHomeLayoutV2RightEntry(proxy);
}

/**
 * @param {HTMLElement} right
 */
/**
 * @param {string} key
 * @returns {string}
 */
function resolveRightRowLabel(key) {
  if (hasHacpTextKey(key)) return hacpText(key, getLocale());
  return t(key);
}

function syncRightRail(right) {
  ensureHacpDrawerStyles(document);
  installCompanionRhythmListener();
  let host = document.getElementById('ft-home-v2-skeleton-right-list');
  if (!host) {
    host = document.createElement('div');
    host.id = 'ft-home-v2-skeleton-right-list';
    host.dataset.testid = 'ft-home-v2-skeleton-right-list';
    if (typeof right.replaceChildren === 'function') right.replaceChildren(host);
    else {
      while (right.firstChild) right.removeChild(right.firstChild);
      right.appendChild(host);
    }
  }

  for (const row of HOME_V2_SKELETON_RIGHT_ROWS) {
    let el = document.getElementById(row.id);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.id = row.id;
      el.className = 'ft-home-v2-right-row';
      el.dataset.testid = row.id;
      el.dataset.proxy = row.proxy;
      const text = document.createElement('div');
      text.className = 'ft-home-v2-right-row__text';
      const title = document.createElement('p');
      title.className = 'ft-home-v2-right-row__title';
      title.dataset.labelKey = row.titleKey;
      const sub = document.createElement('p');
      sub.className = 'ft-home-v2-right-row__sub';
      sub.dataset.labelKey = row.subKey;
      const more = document.createElement('span');
      more.className = 'ft-home-v2-right-row__more';
      more.setAttribute('aria-hidden', 'true');
      more.textContent = '⋯';
      appendEl(text, title, sub);
      appendEl(el, text, more);
      el.addEventListener?.('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        proxyRightRow(row.proxy);
      });
    }
    if (el.dataset) el.dataset.proxy = row.proxy;
    if (typeof el.querySelector === 'function') {
      const title = el.querySelector('.ft-home-v2-right-row__title');
      const sub = el.querySelector('.ft-home-v2-right-row__sub');
      if (title?.dataset) title.dataset.labelKey = row.titleKey;
      if (sub?.dataset) sub.dataset.labelKey = row.subKey;
      if (title?.dataset?.labelKey) {
        const label = resolveRightRowLabel(title.dataset.labelKey);
        if (row.badgeKey && typeof title.replaceChildren === 'function') {
          const badge = document.createElement('span');
          badge.className = 'ft-home-v2-right-row__badge';
          badge.dataset.testid = 'ft-home-v2-right-row-hacp-badge';
          badge.textContent = resolveRightRowLabel(row.badgeKey);
          const labelSpan = document.createElement('span');
          labelSpan.className = 'ft-home-v2-right-row__title-text';
          labelSpan.textContent = label;
          title.replaceChildren(badge, labelSpan);
        } else {
          title.textContent = label;
        }
      }
      if (sub?.dataset?.labelKey) sub.textContent = resolveRightRowLabel(sub.dataset.labelKey);
    }

    el.hidden = !isHomeLayoutV2RightRowVisible(row.proxy);
    host.appendChild(el);
  }
  syncHomeLayoutV2ThoughtDropOpen();
}

/**
 * @returns {void}
 */
/**
 * Paper must live in `#app` with `#sprite-overlay`. Idle chrome dim applies
 * `filter` on `#app`, which traps the sprite stacking context; a `body`
 * child at `Z.LOCAL` then paints the empty beige card over Yin.
 * @param {HTMLElement} stage
 * @returns {void}
 */
function mountCenterStage(stage) {
  const app = document.getElementById('app');
  const overlay = document.getElementById('sprite-overlay');
  const host = app || document.body;
  if (!host || !stage) return;
  if (stage.parentElement === host) return;
  if (overlay && overlay.parentElement === host && typeof host.insertBefore === 'function') {
    host.insertBefore(stage, overlay);
    return;
  }
  host.appendChild(stage);
}

function ensureCenterStage() {
  if (typeof document === 'undefined') return;
  let stage = document.getElementById(HOME_V2_CENTER_STAGE_ID);
  if (!stage) {
    stage = document.createElement('div');
    stage.id = HOME_V2_CENTER_STAGE_ID;
    stage.className = 'ft-home-v2-center-stage';
    stage.dataset.testid = HOME_V2_CENTER_STAGE_ID;
    const face = document.createElement('div');
    face.className = 'ft-home-v2-center-stage__face';
    const dock = document.createElement('div');
    dock.className = 'ft-home-v2-center-stage__dock';
    appendEl(stage, face, dock);
  }
  mountCenterStage(stage);
}

/**
 * @returns {void}
 */
/**
 * Wide desktop: clicking "Add goal" without ticking the local-save consent shows
 * the consent hint at the bottom of the Where scroll viewport, where it was cut
 * in half by the viewport's bottom edge. Reveal it inside that scroll container.
 */
let goalsHintRevealBound = false;
function bindGoalsConsentHintReveal() {
  if (goalsHintRevealBound || typeof document === 'undefined') return;
  if (typeof document.addEventListener !== 'function') return;
  goalsHintRevealBound = true;
  document.addEventListener(
    'click',
    (event) => {
      const target = /** @type {Element | null} */ (event.target);
      const btn =
        target && typeof target.closest === 'function'
          ? target.closest('[data-testid="growth-state-goals-add"]')
          : null;
      if (!btn) return;
      if (!document.body?.classList?.contains?.('ft-home-v2-desktop')) return;
      const reveal = () => {
        const hint = document.querySelector(
          '[data-testid="growth-state-goals-consent-hint"]'
        );
        if (!hint || hint.hidden) return;
        const scroller =
          typeof hint.closest === 'function'
            ? hint.closest('.ft-home-v2-where-detail-scroll')
            : null;
        if (!scroller) return;
        const hr = hint.getBoundingClientRect();
        const sr = scroller.getBoundingClientRect();
        const overflow = hr.bottom + 8 - sr.bottom;
        if (overflow > 0) scroller.scrollTop += overflow;
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(reveal);
      else setTimeout(reveal, 0);
    },
    true
  );
}

function teardownDesignFreeze() {
  if (typeof document === 'undefined') return;
  document.body?.classList?.remove?.(HOME_V2_SKELETON_BODY_CLASS);

  const left = document.getElementById(HOME_V2_REGION_LEFT);
  if (left) {
    for (const spec of LEFT_SLOTS) {
      const slot = document.getElementById(spec.id);
      const body = typeof slot?.querySelector === 'function' ? slot.querySelector('.ft-home-v2-design-card__body') : null;
      if (!body) continue;
      for (const nodeId of spec.nodeIds) {
        const node = document.getElementById(nodeId);
        if (node && node.parentElement === body) left.appendChild(node);
      }
      slot.remove();
    }
  }
  document.getElementById('ft-home-v2-skeleton-right-list')?.remove();
  document.getElementById(HOME_V2_CENTER_STAGE_ID)?.remove();
  syncHomeLayoutV2TopBar(false);
}

/**
 * @param {boolean} [enabled]
 * @returns {void}
 */
export function syncHomeLayoutV2DesignFreezeSkeleton(enabled) {
  if (typeof document === 'undefined') return;
  let on = enabled;
  if (on === undefined) {
    on = Boolean(document.body?.classList?.contains?.(HOME_V2_BODY_CLASS));
  }
  if (!on) {
    teardownDesignFreeze();
    return;
  }

  injectDesignFreezeStyles();
  bindGoalsConsentHintReveal();
  document.body?.classList?.add?.(HOME_V2_SKELETON_BODY_CLASS);

  syncHomeLayoutV2TopBar(true);
  if (!localeUnsub) {
    localeUnsub = onLocaleChange(() => {
      if (!document.body?.classList.contains(HOME_V2_SKELETON_BODY_CLASS)) return;
      const left = document.getElementById(HOME_V2_REGION_LEFT);
      if (left) syncLeftSlots(left);
      const right = document.getElementById(HOME_V2_REGION_RIGHT);
      if (right) syncRightRail(right);
      // TD-03 SC-09: Calm face, Today aggregate, Where sentence and journey
      // stage labels are painted by live modules; repaint them in the new locale.
      repaintHomeLayoutV2LocaleLabels(document, t);
    });
    watchHomeLayoutV2LocaleLabels();
  }

  const left = document.getElementById(HOME_V2_REGION_LEFT);
  if (left) syncLeftSlots(left);
  const right = document.getElementById(HOME_V2_REGION_RIGHT);
  if (right) syncRightRail(right);
  ensureCenterStage();
  suppressHomeLayoutV2IdleDockChrome();

  const journey = document.getElementById('ft-home-v2-journey');
  if (journey) {
    journey.hidden = false;
    if (
      typeof journey.querySelector !== 'function' ||
      !journey.querySelector('.ft-home-v2-journey-strip')
    ) {
      const strip = document.createElement('div');
      strip.className = 'ft-home-v2-journey-strip';
      strip.dataset.testid = 'ft-home-v2-journey-strip';
      const stages = document.createElement('ol');
      stages.className = 'ft-home-v2-journey-stages';
      for (const key of [
        'COMPANION_RHYTHM_LABEL_FIRST_STEPS',
        'COMPANION_RHYTHM_LABEL_SETTLING_IN',
        'COMPANION_RHYTHM_LABEL_REGULAR_PACE',
        'COMPANION_RHYTHM_LABEL_LONG_COMPANION'
      ]) {
        const li = document.createElement('li');
        li.textContent = t(key);
        stages.appendChild(li);
      }
      const track = document.createElement('span');
      track.className = 'ft-home-v2-journey-track';
      const fill = document.createElement('span');
      fill.className = 'ft-home-v2-journey-track__fill';
      track.appendChild(fill);
      appendEl(strip, stages, track);
      if (typeof journey.replaceChildren === 'function') journey.replaceChildren(strip);
      else {
        while (journey.firstChild) journey.removeChild(journey.firstChild);
        journey.appendChild(strip);
      }
    }
  }
}