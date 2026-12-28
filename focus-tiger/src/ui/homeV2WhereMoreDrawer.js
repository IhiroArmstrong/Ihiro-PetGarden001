/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T136-K1b: compact Home v2 left-rail "Where you are".
 * Stage, lotus pond and Your Focus stay visible; Goals, Notebook and Papers
 * (plus the read-only local notes under the paper) live in one drawer that is
 * collapsed by default. Nothing is removed: opening the drawer shows all three.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const HOME_V2_WHERE_MORE_DRAWER_ID = 'ft-home-v2-where-more-drawer';
export const HOME_V2_WHERE_MORE_TOGGLE_TESTID = 'ft-home-v2-where-more-toggle';
export const HOME_V2_WHERE_MORE_STYLE_ID = 'ft-home-v2-where-more-styles';
export const HOME_V2_WHERE_MORE_LABEL_KEY = 'T136_K1B_WHERE_MORE_TOGGLE';
export const HOME_V2_WHERE_MORE_ARIA_KEY = 'T136_K1B_WHERE_MORE_TOGGLE_ARIA';

/** @type {WeakMap<object, boolean>} */
const openByScroll = new WeakMap();
/** @type {WeakSet<object>} */
const boundToggles = new WeakSet();
let localeBound = false;

function drawerCss() {
  return `
    .ft-home-v2-where-more-toggle {
      flex: 0 0 auto;
      align-self: stretch;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
      margin-top: 8px;
      padding: 7px 12px;
      border-radius: 999px;
      border: 1px solid ${SECONDARY_BTN_BORDER};
      background: ${SECONDARY_BTN_BG};
      color: ${SECONDARY_BTN_TEXT};
      font: inherit;
      font-size: 0.82rem;
      font-weight: 600;
      line-height: 1.35;
      text-align: left;
      cursor: pointer;
      box-sizing: border-box;
      transition: background 180ms ease;
    }
    .ft-home-v2-where-more-toggle:hover {
      background: ${SECONDARY_BTN_BG_HOVER};
    }
    .ft-home-v2-where-more-toggle:focus-visible {
      outline: 2px solid rgba(142, 110, 33, 0.55);
      outline-offset: 2px;
    }
    .ft-home-v2-where-more-toggle__chevron {
      flex: 0 0 auto;
      opacity: 0.7;
      transition: transform 200ms ease;
    }
    .ft-home-v2-where-more-toggle[aria-expanded="true"] .ft-home-v2-where-more-toggle__chevron {
      transform: rotate(180deg);
    }
    .ft-home-v2-where-more-drawer {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      flex: 0 0 auto;
      gap: 8px;
      min-width: 0;
    }
    .ft-home-v2-where-more-drawer[hidden] {
      display: none !important;
    }
    .ft-home-v2-where-more-drawer > .growth-journey-detail__goals {
      margin-top: 4px;
    }
    .ft-home-v2-where-more-toggle:lang(ja),
    .ft-home-v2-where-more-toggle :lang(ja) {
      word-break: auto-phrase;
      overflow-wrap: anywhere;
      line-break: strict;
    }
    @media (prefers-reduced-motion: reduce) {
      .ft-home-v2-where-more-toggle,
      .ft-home-v2-where-more-toggle__chevron {
        transition: none;
      }
    }
  `;
}

function injectStyles(doc) {
  if (!doc || typeof doc.createElement !== 'function') return;
  if (doc.getElementById?.(HOME_V2_WHERE_MORE_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = HOME_V2_WHERE_MORE_STYLE_ID;
  style.textContent = drawerCss();
  (doc.head || doc.body || doc.documentElement)?.appendChild?.(style);
}

function paintToggle(toggle, open, translate = t) {
  if (!toggle) return;
  toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  const label = toggle.querySelector?.('.ft-home-v2-where-more-toggle__label');
  if (label) label.textContent = translate(HOME_V2_WHERE_MORE_LABEL_KEY);
  toggle.setAttribute('aria-label', translate(HOME_V2_WHERE_MORE_ARIA_KEY));
}

function applyOpen(scroll, drawer, toggle, open) {
  openByScroll.set(scroll, open);
  drawer.hidden = !open;
  drawer.dataset.open = open ? '1' : '0';
  paintToggle(toggle, open);
}

function bindLocaleRepaint() {
  if (localeBound) return;
  localeBound = true;
  try {
    onLocaleChange(() => {
      const doc = globalThis.document;
      const toggle = doc?.querySelector?.(`[data-testid="${HOME_V2_WHERE_MORE_TOGGLE_TESTID}"]`);
      if (!toggle) return;
      paintToggle(toggle, toggle.getAttribute('aria-expanded') === 'true');
    });
  } catch {
    /* locale subscription is optional */
  }
}

/**
 * Ensure the collapsed-by-default drawer exists inside the Where scroll and
 * holds Goals, Notebook, Papers and local notes, in that order.
 * Idempotent: safe to call on every mount / refresh.
 *
 * @param {HTMLElement} scroll `.ft-home-v2-where-detail-scroll`
 * @param {Array<HTMLElement | null | undefined>} sections
 * @returns {HTMLElement | null}
 */
export function ensureHomeV2WhereMoreDrawer(scroll, sections = []) {
  if (!scroll || typeof scroll.appendChild !== 'function') return null;
  const doc = scroll.ownerDocument || globalThis.document;
  injectStyles(doc);
  bindLocaleRepaint();

  let toggle = scroll.querySelector?.(`[data-testid="${HOME_V2_WHERE_MORE_TOGGLE_TESTID}"]`) || null;
  let drawer = scroll.querySelector?.(`#${HOME_V2_WHERE_MORE_DRAWER_ID}`) || null;

  if (!drawer) {
    drawer = doc.createElement('div');
    drawer.id = HOME_V2_WHERE_MORE_DRAWER_ID;
    drawer.className = 'ft-home-v2-where-more-drawer';
    drawer.dataset.testid = HOME_V2_WHERE_MORE_DRAWER_ID;
  }
  if (!toggle) {
    toggle = doc.createElement('button');
    toggle.type = 'button';
    toggle.className = 'ft-home-v2-where-more-toggle';
    toggle.dataset.testid = HOME_V2_WHERE_MORE_TOGGLE_TESTID;
    toggle.setAttribute('aria-controls', HOME_V2_WHERE_MORE_DRAWER_ID);
    const label = doc.createElement('span');
    label.className = 'ft-home-v2-where-more-toggle__label';
    const chevron = doc.createElement('span');
    chevron.className = 'ft-home-v2-where-more-toggle__chevron';
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = '⌄';
    toggle.appendChild(label);
    toggle.appendChild(chevron);
  }
  if (toggle.parentElement !== scroll) scroll.appendChild(toggle);
  if (drawer.parentElement !== scroll || toggle.nextElementSibling !== drawer) {
    if (typeof scroll.insertBefore === 'function' && toggle.nextSibling) {
      scroll.insertBefore(drawer, toggle.nextSibling);
    } else if (drawer.parentElement !== scroll) {
      scroll.appendChild(drawer);
    }
  }

  for (const section of sections) {
    if (!section) continue;
    if (section.parentElement !== drawer) drawer.appendChild(section);
  }

  if (!boundToggles.has(toggle)) {
    boundToggles.add(toggle);
    toggle.addEventListener('click', (event) => {
      event.stopPropagation?.();
      const next = toggle.getAttribute('aria-expanded') !== 'true';
      applyOpen(scroll, drawer, toggle, next);
    });
  }

  const open = openByScroll.get(scroll) === true;
  applyOpen(scroll, drawer, toggle, open);
  return drawer;
}

/**
 * Open the drawer (used when another entry, e.g. the journey menu's Practice
 * Paper item, wants to reveal a section that now lives inside it).
 * @param {Document | any} [doc]
 * @returns {boolean} true when a drawer is present
 */
export function expandHomeV2WhereMoreDrawer(doc = globalThis.document) {
  const drawer = doc?.getElementById?.(HOME_V2_WHERE_MORE_DRAWER_ID);
  if (!drawer) return false;
  const scroll = drawer.parentElement;
  const toggle = scroll?.querySelector?.(`[data-testid="${HOME_V2_WHERE_MORE_TOGGLE_TESTID}"]`);
  if (!scroll || !toggle) return false;
  applyOpen(scroll, drawer, toggle, true);
  return true;
}

/**
 * Move drawer sections back to the detail root (when leaving the v2 embed)
 * and drop the toggle / drawer.
 * @param {HTMLElement | null} scroll
 * @param {HTMLElement} root
 * @param {HTMLElement | null} anchor
 */
export function releaseHomeV2WhereMoreDrawer(scroll, root, anchor) {
  if (!scroll || !root) return;
  const drawer = scroll.querySelector?.(`#${HOME_V2_WHERE_MORE_DRAWER_ID}`);
  if (drawer) {
    const kids = Array.from(drawer.children || []);
    for (const kid of kids) {
      if (anchor && typeof root.insertBefore === 'function') root.insertBefore(kid, anchor);
      else root.appendChild(kid);
    }
    drawer.remove?.();
  }
  scroll.querySelector?.(`[data-testid="${HOME_V2_WHERE_MORE_TOGGLE_TESTID}"]`)?.remove?.();
  openByScroll.delete(scroll);
}

/** @returns {boolean} */
export function isHomeV2WhereMoreDrawerOpen(doc = globalThis.document) {
  const drawer = doc?.getElementById?.(HOME_V2_WHERE_MORE_DRAWER_ID);
  return Boolean(drawer && drawer.hidden !== true);
}
