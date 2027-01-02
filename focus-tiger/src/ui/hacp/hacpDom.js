/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A — tiny DOM helpers shared by the quiet co-practice UI modules.
 * Works with the browser DOM and with the repo's minimal test DOMs.
 */

export const HACP_STYLE_ID = 't167-k2a-hacp-experiences-style';
const STYLE_HREF = new URL('../../styles/t167-k2-hacp-experiences.css', import.meta.url);

export function ensureHacpStyles(doc) {
  try {
    if (!doc || typeof doc.createElement !== 'function' || doc.getElementById?.(HACP_STYLE_ID)) return;
    const link = doc.createElement('link');
    link.id = HACP_STYLE_ID;
    link.rel = 'stylesheet';
    link.href = STYLE_HREF.href;
    (doc.head || doc.documentElement || doc.body)?.appendChild(link);
  } catch {
    /* styles are progressive enhancement */
  }
}

export function h(doc, tag, className, testId) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (testId) {
    try {
      node.dataset.testid = testId;
    } catch {
      node.setAttribute?.('data-testid', testId);
    }
  }
  return node;
}

export function attr(node, name) {
  try {
    return node?.getAttribute?.(name) ?? null;
  } catch {
    return null;
  }
}

export function hasClass(node, cls) {
  const c = typeof node?.className === 'string' ? node.className : attr(node, 'class') || '';
  return String(c).split(/\s+/).includes(cls);
}

/** Depth-first list of descendants (including root) matching a predicate. */
export function findAll(root, pred, out = []) {
  if (!root) return out;
  try {
    if (pred(root)) out.push(root);
  } catch {
    /* ignore */
  }
  const kids = root.children ? Array.from(root.children) : [];
  for (const k of kids) findAll(k, pred, out);
  return out;
}

export function findFirst(root, pred) {
  return findAll(root, pred)[0] || null;
}

export function testIdOf(node) {
  return node?.dataset?.testid ?? attr(node, 'data-testid');
}

export function isConnected(node) {
  if (!node) return false;
  if (typeof node.isConnected === 'boolean') return node.isConnected;
  let cur = node;
  let guard = 0;
  while (cur && guard++ < 200) {
    if (cur.nodeType === 9 || cur === cur.ownerDocument) return true;
    cur = cur.parentNode;
  }
  return false;
}

export function detectHacpLocale(explicit) {
  if (explicit) return explicit;
  try {
    const lang = globalThis.document?.documentElement?.getAttribute?.('lang');
    if (lang) return lang;
  } catch {
    /* ignore */
  }
  return 'en';
}
