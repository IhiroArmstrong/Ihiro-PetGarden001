/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T136-K1b: mount the merged A Quiet Reflection card (K1a + K2: 30-day compare,
 * explicit local AI polish) in the lower Home v2 left rail, below "Where you are".
 * Idempotent: repeated syncs, language switches and re-renders reuse one card.
 */

import {
  mountQuietReflectionCardUI,
  QUIET_REFLECTION_ROOT_CLASS
} from './QuietReflectionCardUI.js';

export const HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID = 'ft-home-v2-left-quiet-reflection';
export const HOME_V2_LEFT_QUIET_REFLECTION_STYLE_ID = 'ft-home-v2-left-quiet-reflection-styles';

/** @type {ReturnType<typeof mountQuietReflectionCardUI> | null} */
let mountedCard = null;

function hostCss() {
  const c = QUIET_REFLECTION_ROOT_CLASS;
  return `
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} {
      /* P2 (#2854 follow-up): never shrink below the card's own height. The host
         scrolls (overflow-y: auto), so its automatic flex minimum is 0; with
         flex-shrink 1 the expanded Goals / notebook / papers drawer squashed the
         collapsed card to ~48px and clipped its subtitle. The upper Where card
         (flex: 1 1 auto; min-height: 0) absorbs the drawer and scrolls instead. */
      flex: 0 0 auto;
      min-height: 0;
      min-width: 0;
      /* 46% rail share, less 4px: in JA with both the drawer and the card expanded the
         rail overflowed by ~3px once the host stopped shrinking. Collapsed card is
         well below this cap, so the default state is unchanged. */
      max-height: calc(100vh - var(--ft-v2-top, 64px) - var(--ft-v2-bottom, 88px) - 410px);
      overflow-x: hidden;
      overflow-y: auto;
      box-sizing: border-box;
      pointer-events: auto;
      margin-bottom: 12px;
      -webkit-overflow-scrolling: touch;
    }
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} > .${c} {
      max-width: none;
      width: 100%;
      padding: 12px 14px;
      border-radius: 22px;
      background: rgba(255, 252, 245, 0.56);
      border: 1px solid rgba(139, 115, 85, 0.14);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 8px 24px rgba(44, 31, 20, 0.05);
    }
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} .${c}__title {
      font-size: 0.95rem;
    }
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} .${c}__panel {
      margin-top: 12px;
      gap: 14px;
    }

    /* T73 P2: expanded left-rail optional line input. Keep it within the card
       and replace the UA focus outline, which paints the left rounded border
       as a flat cut once the card has been scrolled. */
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} .${c}__field,
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} .${c}__input {
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
    }
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} .${c}__input {
      width: 100%;
      overflow: visible;
    }
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} .${c}__input:focus,
    #${HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID} .${c}__input:focus-visible {
      outline: none;
      box-shadow: inset 0 0 0 1.5px rgba(142, 110, 33, 0.55);
    }

    body.ft-home-v2-desktop #ft-home-v2-skeleton-left-where {
      min-height: 180px;
    }
  `;
}

function injectStyles(doc) {
  if (!doc || typeof doc.createElement !== 'function') return;
  if (doc.getElementById?.(HOME_V2_LEFT_QUIET_REFLECTION_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = HOME_V2_LEFT_QUIET_REFLECTION_STYLE_ID;
  style.textContent = hostCss();
  (doc.head || doc.body || doc.documentElement)?.appendChild?.(style);
}

/**
 * Ensure exactly one Quiet Reflection card sits directly below the Where card.
 * @param {Document | any} [doc]
 * @param {{ storage?: Storage | null, now?: () => Date, polishWithLocalAi?: Function }} [opts]
 */
export function syncHomeV2LeftQuietReflection(doc = globalThis.document, opts = {}) {
  if (!doc || typeof doc.getElementById !== 'function') return null;
  const left = doc.getElementById('ft-home-v2-left');
  const where = doc.getElementById('ft-home-v2-skeleton-left-where');
  if (!left || !where || where.parentElement !== left) {
    unmountHomeV2LeftQuietReflection(doc);
    return null;
  }
  injectStyles(doc);

  let host = doc.getElementById(HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID);
  if (!host) {
    host = doc.createElement('section');
    host.id = HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID;
    host.className = 'ft-home-v2-left-quiet-reflection';
    host.dataset.testid = HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID;
    host.setAttribute('data-quiet-reflection-host', 'left-rail');
  }
  if (where.nextElementSibling !== host) {
    if (typeof left.insertBefore === 'function') left.insertBefore(host, where.nextSibling);
    else left.appendChild(host);
  }

  const cards = Array.from(host.querySelectorAll?.(`.${QUIET_REFLECTION_ROOT_CLASS}`) || []);
  if (mountedCard && mountedCard.root && mountedCard.root.parentNode === host) {
    for (const extra of cards) {
      if (extra !== mountedCard.root) extra.parentNode?.removeChild?.(extra);
    }
    return mountedCard;
  }
  if (mountedCard) {
    try {
      mountedCard.destroy();
    } catch {
      /* ignore */
    }
    mountedCard = null;
  }
  for (const stale of cards) stale.parentNode?.removeChild?.(stale);

  const cardOpts = {};
  if ('storage' in opts) cardOpts.storage = opts.storage;
  if (typeof opts.now === 'function') cardOpts.now = opts.now;
  if (typeof opts.polishWithLocalAi === 'function') cardOpts.polishWithLocalAi = opts.polishWithLocalAi;
  cardOpts.document = doc;
  mountedCard = mountQuietReflectionCardUI(host, cardOpts);
  return mountedCard;
}

/**
 * Remove the left-rail Quiet Reflection host and release its locale listener.
 * @param {Document | any} [doc]
 */
export function unmountHomeV2LeftQuietReflection(doc = globalThis.document) {
  if (mountedCard) {
    try {
      mountedCard.destroy();
    } catch {
      /* ignore */
    }
    mountedCard = null;
  }
  doc?.getElementById?.(HOME_V2_LEFT_QUIET_REFLECTION_HOST_ID)?.remove?.();
}

/** @returns {ReturnType<typeof mountQuietReflectionCardUI> | null} */
export function getHomeV2LeftQuietReflectionCard() {
  return mountedCard;
}
