/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T145-K2d + T148-K2b — mount the Clarity Moments seven-day review card and the
 * read-only Inner Capability timeline card inside the Growth Portfolio preview.
 *
 * Each card is created inside its own try/catch, so one failing card never
 * blocks the other or the portfolio itself. Data comes from the panel's
 * storage (read-only) or optional injected readers; with no data both cards
 * show their own gentle empty state. Pure DOM APIs, textContent only, no
 * storage writes, no network, no fixed positioning.
 */

import { createClarityMomentsWeeklySummaryCardUI } from './ClarityMomentsWeeklySummaryCardUI.js';
import { createInnerCapabilityTimelineCardUI } from './InnerCapabilityTimelineCardUI.js';

export const PORTFOLIO_REVIEW_CARDS_CLASS = 'growth-portfolio__review-cards';
export const PORTFOLIO_REVIEW_CARDS_TESTID = 'growth-portfolio-review-cards';

export const PORTFOLIO_REVIEW_CARDS_STYLE_TEXT = `
.${PORTFOLIO_REVIEW_CARDS_CLASS} {
  flex: 0 1 auto;
  min-height: 0;
  max-height: 46%;
  overflow-y: auto;
  margin-top: 10px;
  padding-right: 4px;
}
.${PORTFOLIO_REVIEW_CARDS_CLASS}[hidden] { display: none; }
.${PORTFOLIO_REVIEW_CARDS_CLASS} > section { margin: 10px 0; }
`;

/**
 * Some lightweight DOM doubles (used by existing unit tests) lack
 * removeChild / parentNode, which the cards use to re-render and clean up.
 * Fill only the missing pieces on nodes the cards create; real DOM nodes
 * already have them and are left untouched.
 * @param {any} doc
 */
function cardDocument(doc) {
  if (!doc || typeof doc.createElement !== 'function') return doc;
  const create = doc.createElement.bind(doc);
  const patch = (node) => {
    if (!node || typeof node !== 'object') return node;
    if (typeof node.removeChild !== 'function') {
      node.removeChild = (child) => {
        const kids = Array.isArray(node.children) ? node.children : [];
        const index = kids.indexOf(child);
        if (index >= 0) kids.splice(index, 1);
        if (child && typeof child === 'object') {
          child.parentNode = null;
          if (child.parent === node) child.parent = null;
        }
        return child;
      };
    }
    if (typeof node.appendChild === 'function' && !node.__ftReviewPatchedAppend) {
      const append = node.appendChild.bind(node);
      node.appendChild = (child) => {
        const result = append(child);
        if (child && typeof child === 'object' && child.parentNode == null) child.parentNode = node;
        return result;
      };
      try { node.__ftReviewPatchedAppend = true; } catch { /* frozen node */ }
    }
    return node;
  };
  return new Proxy(doc, {
    get(target, prop) {
      if (prop === 'createElement') return (tag, ...rest) => patch(create(tag, ...rest));
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
}

function safeCall(fn) {
  try { return fn(); } catch { return undefined; }
}

/**
 * @param {{
 *   doc: any,
 *   container: any,
 *   locale?: string,
 *   storage?: any,
 *   now?: Function | number | Date,
 *   readClarityWeeklyRecords?: Function,
 *   readInnerCapabilityTimeline?: Function,
 *   clarityCardFactory?: Function,
 *   capabilityCardFactory?: Function
 * }} options
 */
export function mountPortfolioClarityAndCapabilityCards(options = {}) {
  const container = options.container;
  const doc = options.doc ?? container?.ownerDocument ?? null;
  let clarity = null;
  let capability = null;
  let destroyed = false;

  if (!container || typeof container.appendChild !== 'function' || !doc) {
    return {
      clarity: null,
      capability: null,
      setLocale() {},
      refresh() {},
      destroy() {},
      mountedCount: () => 0
    };
  }

  const targetDocument = cardDocument(doc);
  const storageOpt = options.storage !== undefined ? { storage: options.storage } : {};

  try {
    const factory = typeof options.clarityCardFactory === 'function'
      ? options.clarityCardFactory
      : createClarityMomentsWeeklySummaryCardUI;
    clarity = factory({
      container,
      targetDocument,
      locale: options.locale,
      ...(options.now !== undefined ? { now: options.now } : {}),
      ...(typeof options.readClarityWeeklyRecords === 'function'
        ? { readRecords: options.readClarityWeeklyRecords }
        : {}),
      ...storageOpt
    }) || null;
    if (clarity && !clarity.element) clarity = null;
  } catch {
    clarity = null;
  }

  try {
    const factory = typeof options.capabilityCardFactory === 'function'
      ? options.capabilityCardFactory
      : createInnerCapabilityTimelineCardUI;
    capability = factory({
      container,
      targetDocument,
      locale: options.locale,
      ...(typeof options.readInnerCapabilityTimeline === 'function'
        ? { readEntries: options.readInnerCapabilityTimeline }
        : {}),
      ...storageOpt
    }) || null;
    if (capability && !capability.element) capability = null;
  } catch {
    capability = null;
  }

  const mountedCount = () => [clarity, capability].filter((c) => c && c.element).length;
  try { container.hidden = mountedCount() === 0; } catch { /* optional */ }

  return {
    get clarity() { return clarity; },
    get capability() { return capability; },
    mountedCount,
    setLocale(nextLocale) {
      if (destroyed) return;
      safeCall(() => clarity?.setLocale?.(nextLocale));
      safeCall(() => capability?.setLocale?.(nextLocale));
    },
    refresh() {
      if (destroyed) return;
      safeCall(() => clarity?.refresh?.());
      safeCall(() => capability?.refresh?.());
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      safeCall(() => clarity?.destroy?.());
      safeCall(() => capability?.destroy?.());
      clarity = null;
      capability = null;
      try {
        while (container.children && container.children.length) {
          const last = container.children[container.children.length - 1];
          if (typeof container.removeChild === 'function') container.removeChild(last);
          else last.remove?.();
          if (container.children[container.children.length - 1] === last) break;
        }
      } catch { /* silent */ }
      try { container.remove?.(); } catch { /* silent */ }
    }
  };
}
