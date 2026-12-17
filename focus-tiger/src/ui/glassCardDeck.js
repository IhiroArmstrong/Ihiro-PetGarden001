/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

import { Z } from './zIndexLayers.js';

/**
 * Centered glass cards: at most two stay open, and a press on a non-control
 * area drags the card. Backdrops stay below the cards, so the other card
 * still receives clicks.
 */

export const GLASS_CARD_MAX_OPEN = 2;

/** Handle id → element id. Drag only these centered cards, not menus or toasts. */
export const GLASS_CARD_ELEMENT_IDS = Object.freeze({
  support: 'yin-support-modal',
  quote: 'daily-zen-quote-card',
  'contemplative-inquiry': 'contemplative-inquiry-card',
  'mustard-seed': 'mustard-seed-seal-card',
  'practice-imprint': 'practice-imprint-card',
  wallpapers: 'digital-wallpapers-card',
  'art-collection': 'art-collection-panel',
  sanctuary: 'yin-sanctuary-card',
  membership: 'yin-membership-card',
  tip: 'yin-tip-jar-card',
  newsletter: 'newsletter-capture-card',
  confide: 'confide-to-yin-card',
  'daily-noticing': 'daily-noticing-card',
  cinema: 'zen-cinema-card',
  'ground-exercise': 'ground-exercise-choice',
  'guided-meditation': 'guided-meditation',
  moments: 'five-moments-compass',
  'why-samatia-deck': 'why-samatia-deck-card',
  'cold-start-goal': 'cold-start-goal-card',
  journey: 'journey-log',
  'help-center': 'help-center',
  'growth-journey': 'growth-journey-detail',
  presence: 'presence-signals-panel',
  'practice-marks': 'practice-marks-panel',
  'my-practices': 'custom-rituals-library-panel',
  'yin-coin': 'yin-coin-panel',
  'local-backup': 'local-practice-data-panel',
  'co-practice-contract': 'co-practice-contract-panel',
  'email-journey-restore': 'email-journey-restore-panel',
  'practice-study': 'practice-study-consent-panel',
  'quiet-together': 'quiet-together-panel',
  'focus-circle': 'focus-circle-panel',
  'reminder-preference': 'reminder-preference-panel',
  'work-end-preference': 'work-end-preference-panel'
});

/** Above onboarding tips (z34); still in the drag deck. */
export const GLASS_CARD_ELEVATED_Z = Object.freeze(
  new Set(['reminder-preference-panel', 'work-end-preference-panel'])
);

export const GLASS_CARD_INTERACTIVE =
  'button, a, input, textarea, select, label, summary, [role="button"], [role="checkbox"], [role="radio"], [contenteditable="true"]';

/**
 * Clickable chrome that must stay pointer across the whole control (incl. children).
 * Text fields are listed separately so they keep the I-beam.
 */
export const GLASS_CARD_POINTER_CONTROLS =
  'button, a, label, summary, select, [role="button"], [role="menuitem"], [role="option"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"]';

/** Copyable lines keep the I-beam; empty chrome stays grab-to-drag. */
export const GLASS_CARD_TEXT_SELECT =
  'p, h1, h2, h3, h4, h5, h6, li, dt, dd, blockquote, pre, code, small, time, figcaption, caption, th, td, legend, address, span';

/** Title rows are drag handles even when they use copyable tags (`p` / `h2`). */
export const GLASS_CARD_DRAG_TITLE =
  '[data-ft-glass-drag-chrome], [class*="__title"], [class*="__heading"]';

/** Floating panels in the drag deck but outside max-open / handle registry. */
export const GLASS_CARD_EXTRA_ELEMENT_IDS = Object.freeze([
  'ft-home-zone-memories',
  'ft-wide-more-menu',
  'ft-wide-more-radial',
  'ambient-soundscape-panel'
]);

/** Wide ⋯ navigation + group sheets — keep menu z above Support dim while dragging. */
export const GLASS_CARD_IDLE_MENU_IDS = Object.freeze(
  new Set(['ft-wide-more-menu', 'ft-wide-more-radial'])
);

export const GLASS_CARD_DECK_STYLE = `
    [data-ft-glass-card="1"] { cursor: grab; }
    [data-ft-glass-card="1"]:active { cursor: grabbing; }
    /* Copyable prose only outside controls — never override button/menu/label hit areas. */
    [data-ft-glass-card="1"] :is(${GLASS_CARD_TEXT_SELECT}):not(${GLASS_CARD_DRAG_TITLE}):not(:is(${GLASS_CARD_POINTER_CONTROLS})):not(:is(${GLASS_CARD_POINTER_CONTROLS}) *) {
      cursor: text;
      user-select: text;
      -webkit-user-select: text;
    }
    [data-ft-glass-card="1"] :is(${GLASS_CARD_TEXT_SELECT}):not(${GLASS_CARD_DRAG_TITLE}):not(:is(${GLASS_CARD_POINTER_CONTROLS})):not(:is(${GLASS_CARD_POINTER_CONTROLS}) *):active {
      cursor: text;
    }
    /* Title grab only when the title is not inside a clickable control. */
    [data-ft-glass-card="1"] :is(${GLASS_CARD_DRAG_TITLE}):not(:is(${GLASS_CARD_POINTER_CONTROLS})):not(:is(${GLASS_CARD_POINTER_CONTROLS}) *) {
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
    }
    [data-ft-glass-card="1"] :is(${GLASS_CARD_POINTER_CONTROLS}),
    [data-ft-glass-card="1"] :is(${GLASS_CARD_POINTER_CONTROLS}) * {
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
    }
    /* Checkbox / radio inside labels stay pointer (not the text-field I-beam). */
    [data-ft-glass-card="1"] :is(input[type="checkbox"], input[type="radio"]) {
      cursor: pointer;
    }
    /* Real text fields keep the I-beam. */
    [data-ft-glass-card="1"] :is(input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea),
    [data-ft-glass-card="1"] :is(input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea) * {
      cursor: text;
      user-select: text;
      -webkit-user-select: text;
    }
    [data-ft-glass-card="1"] :is(${GLASS_CARD_POINTER_CONTROLS}):disabled,
    [data-ft-glass-card="1"] :is(${GLASS_CARD_POINTER_CONTROLS})[aria-disabled="true"],
    [data-ft-glass-card="1"] :is(${GLASS_CARD_POINTER_CONTROLS}):disabled *,
    [data-ft-glass-card="1"] :is(${GLASS_CARD_POINTER_CONTROLS})[aria-disabled="true"] * {
      cursor: not-allowed;
    }
  `;

/**
 * Text (not controls) should stay selectable, including during QA copy.
 * @param {Element | null | undefined} target
 */
export function glassCardAllowsTextSelect(target) {
  if (!(target && typeof target.closest === 'function')) return false;
  if (target.closest(GLASS_CARD_INTERACTIVE)) return false;
  return Boolean(target.closest(GLASS_CARD_TEXT_SELECT));
}

/**
 * @param {Element | null | undefined} target
 * @param {{ id?: string } | null | undefined} card
 */
export function glassCardAllowsDrag(target, card) {
  if (!card?.id || GLASS_CARD_KEEP_STYLESHEET_Z.has(card.id)) return false;
  if (GLASS_CARD_NO_DRAG.has(card.id)) return false;
  if (!(target && typeof target.closest === 'function')) return false;
  // Buttons win over `[class*="__title"]` so Preference rows (`ft-pref-row__title`)
  // still click. Sheet head uses `data-ft-glass-drag-chrome` outside controls.
  if (target.closest(GLASS_CARD_INTERACTIVE)) return false;
  if (target.closest(GLASS_CARD_DRAG_TITLE)) return true;
  if (glassCardAllowsTextSelect(target)) return false;
  return true;
}


/**
 * True when `el` can scroll and the pointer sits on its scrollbar gutter.
 * Duck-typed so unit tests can run without a DOM global.
 * @param {PointerEvent | MouseEvent} event
 * @param {{ getBoundingClientRect?: Function, clientWidth?: number, clientHeight?: number, scrollWidth?: number, scrollHeight?: number }} el
 */
function glassCardPointerInScrollGutter(event, el) {
  if (!el || typeof el.getBoundingClientRect !== 'function') return false;
  if (typeof el.clientWidth !== 'number' || typeof el.clientHeight !== 'number') return false;
  const rect = el.getBoundingClientRect();
  let borderLeft = 0;
  let borderTop = 0;
  if (typeof getComputedStyle === 'function' && typeof Element === 'function' && el instanceof Element) {
    const style = getComputedStyle(el);
    borderLeft = Number.parseFloat(style.borderLeftWidth) || 0;
    borderTop = Number.parseFloat(style.borderTopWidth) || 0;
  }
  const scrollHeight = Number(el.scrollHeight) || 0;
  const scrollWidth = Number(el.scrollWidth) || 0;
  if (
    scrollHeight > el.clientHeight &&
    event.clientX >= rect.left + borderLeft + el.clientWidth
  ) {
    return true;
  }
  if (
    scrollWidth > el.clientWidth &&
    event.clientY >= rect.top + borderTop + el.clientHeight
  ) {
    return true;
  }
  return false;
}

/**
 * Scrollbar presses must not start a card drag (and must not steal the scroll).
 * Walks from the event target up through the card, including nested scrollers.
 * @param {PointerEvent | MouseEvent | null | undefined} event
 * @param {{ parentElement?: object | null } | null | undefined} card
 */
export function glassCardPointerOnScrollbar(event, card) {
  if (!event || !card) return false;
  let el =
    event.target && typeof event.target === 'object' ? event.target : null;
  while (el) {
    if (glassCardPointerInScrollGutter(event, el)) return true;
    if (el === card) break;
    el = el.parentElement || null;
  }
  return false;
}

/** Inset kept between the Sound panel and each viewport edge while dragging. */
export const GLASS_CARD_SOUND_PANEL_DRAG_INSET = 8;

/**
 * Shared deck clamp. Left may slide partly off-screen (keeps 48px reachable);
 * top never goes above 0.
 * @param {number} left
 * @param {number} top
 * @param {number} cardWidth
 * @param {number} viewportWidth
 * @param {number} viewportHeight
 */
export function clampGlassCardDragPosition(
  left,
  top,
  cardWidth,
  viewportWidth,
  viewportHeight
) {
  const maxLeft = Math.max(0, viewportWidth - 48);
  const maxTop = Math.max(0, viewportHeight - 48);
  return {
    left: Math.min(maxLeft, Math.max(-cardWidth + 48, left)),
    top: Math.min(maxTop, Math.max(0, top))
  };
}

/**
 * 5173 E-12: the Sound panel must stay fully inside the viewport on every edge.
 * @param {number} left
 * @param {number} top
 * @param {number} cardWidth
 * @param {number} cardHeight
 * @param {number} viewportWidth
 * @param {number} viewportHeight
 * @param {number} [inset]
 */
export function clampSoundPanelDragPosition(
  left,
  top,
  cardWidth,
  cardHeight,
  viewportWidth,
  viewportHeight,
  inset = GLASS_CARD_SOUND_PANEL_DRAG_INSET
) {
  const maxLeft = Math.max(inset, viewportWidth - cardWidth - inset);
  const maxTop = Math.max(inset, viewportHeight - cardHeight - inset);
  return {
    left: Math.min(maxLeft, Math.max(inset, left)),
    top: Math.min(maxTop, Math.max(inset, top))
  };
}

/**
 * Drop centering `transform` without playing the open/close transition.
 * Leaves stylesheet transitions intact after the snap (open/close still fade).
 * @param {HTMLElement} card
 * @param {() => void} apply
 */
export function glassCardSnapDragOrigin(card, apply) {
  const prev = card.style.transition;
  card.style.transition = 'none';
  apply();
  // Flush so restoring transition does not animate the snap.
  void card.offsetWidth;
  if (prev) {
    card.style.transition = prev;
  } else {
    card.style.removeProperty('transition');
  }
}

/** Support modal is z 26 above its dim (z 25). The 18/19 deck must not pull it under. */
export const GLASS_CARD_KEEP_STYLESHEET_Z = Object.freeze(
  new Set(['yin-support-modal'])
);

/**
 * Journey Log stylesheet is dim 31 / card 32 so it sits above wide ⋯ (25–27).
 * The 18/19 deck must not inline the card under its own frosted dim.
 */
export const GLASS_CARD_STAGE_Z = Object.freeze(new Set(['journey-log']));

/** Fixed layout cards — still in deck stack / max-open, but not pointer-dragged. */
export const GLASS_CARD_NO_DRAG = Object.freeze(new Set(['confide-to-yin-card']));

/**
 * @param {string} elementId
 * @param {{ isFront?: boolean }} [opts]
 * @returns {string | null} null = leave stylesheet z-index
 */
export function glassCardInlineZIndex(elementId, { isFront = false } = {}) {
  if (GLASS_CARD_KEEP_STYLESHEET_Z.has(elementId)) return null;
  if (GLASS_CARD_STAGE_Z.has(elementId)) {
    return String(Z.NARROW_STAGE);
  }
  if (GLASS_CARD_ELEVATED_Z.has(elementId)) {
    return String(Z.REMINDER_PANEL);
  }
  return isFront ? String(Z.GLASS_CARD_FRONT) : String(Z.GLASS_CARD);
}

/**
 * @param {object} opts
 * @param {string[]} opts.order Newest at the end.
 * @param {string[]} opts.openIds
 * @param {string | null} opts.exceptId Card about to stay open.
 * @param {number} [opts.maxOpen]
 * @returns {{ keepIds: string[], closeIds: string[] }}
 */
export function glassCardIdsToClose({
  order,
  openIds,
  exceptId,
  maxOpen = GLASS_CARD_MAX_OPEN
}) {
  const openOthers = openIds.filter((id) => id && id !== exceptId);
  if (!exceptId) {
    return { keepIds: [], closeIds: openOthers };
  }
  const slots = Math.max(0, maxOpen - 1);
  /** @type {string[]} */
  const newestFirst = [];
  for (let i = order.length - 1; i >= 0; i -= 1) {
    const id = order[i];
    if (id !== exceptId && openOthers.includes(id) && !newestFirst.includes(id)) {
      newestFirst.push(id);
    }
  }
  for (const id of openOthers) {
    if (!newestFirst.includes(id)) newestFirst.push(id);
  }
  const keepIds = newestFirst.slice(0, slots);
  const keep = new Set(keepIds);
  return {
    keepIds,
    closeIds: openOthers.filter((id) => !keep.has(id))
  };
}

/**
 * @param {string | null | undefined} handleId
 * @param {Document} [doc]
 */
export function bringGlassCardToFront(handleId, doc = document) {
  const frontId = handleId ? GLASS_CARD_ELEMENT_IDS[handleId] : '';
  for (const elementId of Object.values(GLASS_CARD_ELEMENT_IDS)) {
    const el = doc.getElementById(elementId);
    if (!el) continue;
    const next = glassCardInlineZIndex(elementId, {
      isFront: elementId === frontId
    });
    if (next == null) {
      el.style.removeProperty('z-index');
      continue;
    }
    el.style.zIndex = next;
  }
}

/**
 * @param {Document} [doc]
 */
export function installGlassCardDeck(doc = document) {
  if (!doc?.body) return;
  const deckIds = [
    ...Object.values(GLASS_CARD_ELEMENT_IDS),
    ...GLASS_CARD_EXTRA_ELEMENT_IDS
  ];
  for (const elementId of deckIds) {
    const el = doc.getElementById(elementId);
    if (!el) continue;
    if (GLASS_CARD_NO_DRAG.has(elementId)) continue;
    el.dataset.ftGlassCard = '1';
  }
  if (doc.body.dataset.ftGlassDeck === '1') return;
  doc.body.dataset.ftGlassDeck = '1';
  const style = doc.createElement('style');
  style.id = 'ft-glass-card-deck';
  style.textContent = GLASS_CARD_DECK_STYLE;
  doc.head.append(style);

  /** @type {{ card: HTMLElement, dx: number, dy: number, pointerId: number } | null} */
  let drag = null;

  doc.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const target = /** @type {Element | null} */ (event.target);
    const card = target?.closest?.('[data-ft-glass-card="1"]');
    if (!(card instanceof HTMLElement)) return;
    if (!glassCardAllowsDrag(target, card)) return;
    // Scrollbar gutter is chrome of a scroller, not empty drag chrome.
    if (glassCardPointerOnScrollbar(event, card)) return;
    const rect = card.getBoundingClientRect();
    glassCardSnapDragOrigin(card, () => {
      card.style.left = `${rect.left}px`;
      card.style.top = `${rect.top}px`;
      card.style.right = 'auto';
      card.style.bottom = 'auto';
      card.style.transform = 'none';
      card.style.margin = '0';
    });
    if (GLASS_CARD_IDLE_MENU_IDS.has(card.id)) {
      card.dataset.ftUserDragged = '1';
      card.style.zIndex = String(Z.SUPPORT_MODAL + 1);
    } else {
      card.style.zIndex = String(
        GLASS_CARD_ELEVATED_Z.has(card.id)
          ? Z.REMINDER_PANEL
          : GLASS_CARD_STAGE_Z.has(card.id)
            ? Z.NARROW_STAGE
            : Z.GLASS_CARD_FRONT
      );
    }
    drag = {
      card,
      dx: event.clientX - rect.left,
      dy: event.clientY - rect.top,
      pointerId: event.pointerId
    };
    card.setPointerCapture?.(event.pointerId);
  });

  const move = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const nextLeft = event.clientX - drag.dx;
    const nextTop = event.clientY - drag.dy;
    const clamped =
      drag.card.id === 'ambient-soundscape-panel'
        ? clampSoundPanelDragPosition(
            nextLeft,
            nextTop,
            drag.card.offsetWidth,
            drag.card.offsetHeight,
            window.innerWidth,
            window.innerHeight
          )
        : clampGlassCardDragPosition(
            nextLeft,
            nextTop,
            drag.card.offsetWidth,
            window.innerWidth,
            window.innerHeight
          );
    const { left, top } = clamped;
    drag.card.style.left = `${left}px`;
    drag.card.style.top = `${top}px`;
  };
  doc.addEventListener('pointermove', move);
  const end = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag = null;
  };
  doc.addEventListener('pointerup', end);
  doc.addEventListener('pointercancel', end);
}
