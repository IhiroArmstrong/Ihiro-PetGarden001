/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Where you are — centralized mount for four merged growth lines.
 *
 *   T145  Inner Capability echo confirmation card (only when a candidate exists)
 *   T147  Personal Growth Portfolio entry (opens the merged preview)
 *   T154  Quiet Circle one-way shared-sit summary (read-only, in memory)
 *   T155  Reflection periodic lookback (embedded, only with data) + collection entry
 *
 * Each card runs in its own try/catch. Nothing here writes storage except the
 * explicit user actions already owned by the merged components (echo "keep",
 * collection delete). No new storage key is registered.
 */

import slice from '../locales/slices/where-you-are-growth-mounts.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { InnerCapabilityEchoCardUI } from './InnerCapabilityEchoCardUI.js';
import {
  getInnerCapabilityCandidate,
  confirmInnerCapabilityMoment,
  dismissInnerCapabilityCandidate
} from '../core/innerCapability/innerCapabilityCandidates.js';
import { buildInnerCapabilityEcho } from '../core/innerCapability/innerCapabilityEchoBuilder.js';
import {
  openGrowthPortfolioPreview,
  closeGrowthPortfolioPreview
} from './GrowthPortfolioPreviewUI.js';
import { createQuietCircleGrowthSummaryBridge } from '../core/quietCircleGrowthSummaryBridge.js';
import { createPersistentReflectionCompanionAdapter } from '../core/reflectionCompanion/reflectionCompanionPersistentAdapter.js';
import { buildReflectionLookbackInput } from '../core/reflectionCompanion/reflectionLookbackBridge.js';
import {
  ReflectionPeriodicLookbackUI,
  filterReflectionLookbackEntries
} from './ReflectionPeriodicLookbackUI.js';
import { ReflectionCollectionPanelUI } from './ReflectionCollectionPanelUI.js';

export const WHERE_YOU_ARE_GROWTH_STYLE_ID = 'where-you-are-growth-mounts-styles';
export const WHERE_YOU_ARE_GROWTH_ROOT_CLASS = 'where-you-are-growth-mounts';
export const WHERE_YOU_ARE_GROWTH_TESTID = 'where-you-are-growth-mounts';

export function normalizeWhereYouAreGrowthLocale(locale) {
  const value = typeof locale === 'string' ? locale.toLowerCase() : '';
  if (value.startsWith('ja')) return 'ja';
  if (value.startsWith('zh')) return 'zh';
  return 'en';
}

function currentLocale(explicit) {
  if (typeof explicit === 'string' && explicit) return normalizeWhereYouAreGrowthLocale(explicit);
  try {
    return normalizeWhereYouAreGrowthLocale(getLocale());
  } catch {
    return 'en';
  }
}

export function whereYouAreGrowthText(key, locale, vars) {
  const loc = normalizeWhereYouAreGrowthLocale(locale);
  let text = slice?.[loc]?.[key];
  if (typeof text !== 'string' || !text) text = slice?.en?.[key];
  if (typeof text !== 'string' || !text) return key;
  if (vars && typeof vars === 'object') {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll('{' + name + '}', String(value));
    }
  }
  return text;
}

export function whereYouAreGrowthCss() {
  const c = WHERE_YOU_ARE_GROWTH_ROOT_CLASS;
  return `
    .${c} {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 12px;
      max-width: 100%;
      color: #3b2a1c;
    }
    .${c}:empty { display: none; margin-top: 0; }
    .${c}__card {
      box-sizing: border-box;
      max-width: 100%;
      padding: 12px 14px;
      border-radius: 16px;
      border: 1px solid rgba(139, 115, 85, 0.22);
      background: rgba(255, 252, 245, 0.62);
      -webkit-backdrop-filter: blur(18px) saturate(1.1);
      backdrop-filter: blur(18px) saturate(1.1);
    }
    .${c}__title {
      margin: 0 0 6px;
      font-size: 14px;
      font-weight: 650;
      line-height: 1.4;
    }
    .${c}__body, .${c}__line {
      margin: 0 0 6px;
      font-size: 13px;
      line-height: 1.5;
      overflow-wrap: break-word;
      word-break: normal;
    }
    .${c}__list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .${c}__item {
      padding-top: 6px;
      border-top: 1px solid rgba(139, 115, 85, 0.14);
    }
    .${c}__item:first-child { padding-top: 0; border-top: 0; }
    .${c}__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
    .${c}__btn {
      box-sizing: border-box;
      max-width: 100%;
      padding: 7px 14px;
      border-radius: 999px;
      font: inherit;
      font-size: 13px;
      line-height: 1.3;
      cursor: pointer;
      white-space: normal;
    }
    .${c}__btn--primary {
      background: ${PRIMARY_BTN_BG};
      border: 1px solid ${PRIMARY_BTN_BORDER};
      color: ${PRIMARY_BTN_TEXT};
    }
    .${c}__btn--secondary {
      background: ${SECONDARY_BTN_BG};
      border: 1px solid ${SECONDARY_BTN_BORDER};
      color: ${SECONDARY_BTN_TEXT};
      -webkit-backdrop-filter: blur(12px);
      backdrop-filter: blur(12px);
    }
    .${c}__echo { position: relative; }
    .${c}__echo .inner-capability-echo-card {
      position: relative;
      inset: auto;
      padding: 0;
      background: transparent;
    }
    .${c} :lang(ja), .${c}[lang|="ja"] { word-break: auto-phrase; overflow-wrap: break-word; }
  `;
}

// Some minimal DOM stubs lack removeChild, which the merged lookback card uses
// when it rebuilds its body. Add a spec-like fallback only when missing.
function ensureRemoveChild(doc) {
  try {
    const proto = Object.getPrototypeOf(doc.createElement('div'));
    if (proto && typeof proto.removeChild !== 'function') {
      proto.removeChild = function (child) {
        const i = this.children.indexOf(child);
        if (i < 0) throw new Error('NotFoundError');
        this.children.splice(i, 1);
        child.parentNode = null;
        return child;
      };
    }
  } catch {
    /* ignore */
  }
}

function ensureStyles(doc) {
  if (!doc || typeof doc.getElementById !== 'function') return;
  if (doc.getElementById(WHERE_YOU_ARE_GROWTH_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = WHERE_YOU_ARE_GROWTH_STYLE_ID;
  style.textContent = whereYouAreGrowthCss();
  (doc.head || doc.body || doc.documentElement)?.appendChild?.(style);
}

// ---- T154 shared bridge (one listener for the app session) ----
let sharedCircleBridge = null;

/**
 * Start (once) the in-memory Quiet Circle summary bridge. Called when the
 * Growth Journey detail is constructed at boot so summaries from sits that end
 * before the panel opens are kept for this session. Never writes storage.
 */
export function startQuietCircleGrowthSummaryBridge(options = {}) {
  try {
    if (!sharedCircleBridge) {
      sharedCircleBridge = createQuietCircleGrowthSummaryBridge({ autoStart: true });
    } else {
      sharedCircleBridge.start?.();
    }
    if (options && typeof options.seed !== 'undefined') sharedCircleBridge.receive?.(options.seed);
    return sharedCircleBridge;
  } catch {
    return null;
  }
}

export function resetQuietCircleGrowthSummaryBridgeForTests() {
  try {
    sharedCircleBridge?.destroy?.();
  } catch {
    /* ignore */
  }
  sharedCircleBridge = null;
}

function el(doc, tag, className, testid) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (testid) node.dataset.testid = testid;
  return node;
}

function button(doc, kind, label, testid, onClick) {
  const c = WHERE_YOU_ARE_GROWTH_ROOT_CLASS;
  const b = el(doc, 'button', `${c}__btn ${c}__btn--${kind}`, testid);
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function card(doc, name) {
  const c = WHERE_YOU_ARE_GROWTH_ROOT_CLASS;
  const node = el(doc, 'section', `${c}__card ${c}__${name}`, `where-you-are-growth-${name}`);
  return node;
}

function title(doc, text) {
  const p = el(doc, 'p', `${WHERE_YOU_ARE_GROWTH_ROOT_CLASS}__title`);
  p.textContent = text;
  return p;
}

function resolveStorage(opts) {
  try {
    if (typeof opts.getStorage === 'function') return opts.getStorage() ?? undefined;
    if ('storage' in opts) return opts.storage ?? undefined;
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Delete one saved reflection entry (moment or observation) by id through the
 * adapter's read()/write(). Returns false on failure so the panel can say so.
 */
export function deleteReflectionEntryFromAdapter(adapter, id) {
  try {
    if (!adapter || typeof adapter.read !== 'function' || typeof adapter.write !== 'function') return false;
    const state = adapter.read();
    if (!state || typeof state !== 'object') return false;
    const key = String(id);
    const drop = (rows) => (Array.isArray(rows) ? rows.filter((row) => String(row?.id) !== key) : rows);
    const moments = drop(state.moments);
    const observations = drop(state.observations);
    const removed =
      (Array.isArray(state.moments) ? state.moments.length - moments.length : 0) +
      (Array.isArray(state.observations) ? state.observations.length - observations.length : 0);
    if (removed === 0) return false;
    const next = { ...state };
    if (Array.isArray(state.moments)) next.moments = moments;
    if (Array.isArray(state.observations)) next.observations = observations;
    adapter.write(next);
    return true;
  } catch {
    return false;
  }
}

/**
 * Mount the four growth cards into `host`.
 * @returns {{ root: HTMLElement|null, locale: string, mounted: Record<string, boolean>, refresh: () => void, dispose: () => void, destroy: () => void }}
 */
export function mountWhereYouAreGrowthCards(host, opts = {}) {
  const noop = { root: null, locale: 'en', mounted: {}, refresh() {}, dispose() {}, destroy() {} };
  if (!host || typeof host.appendChild !== 'function') return noop;
  const doc = host.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc) return noop;

  const locale = currentLocale(opts.locale);
  const storage = resolveStorage(opts);
  const c = WHERE_YOU_ARE_GROWTH_ROOT_CLASS;
  ensureStyles(doc);
  ensureRemoveChild(doc);

  // Replace any earlier mount in this host (re-open / locale switch).
  try {
    const previous = host.__whereYouAreGrowthHandle;
    if (previous && typeof previous.dispose === 'function') previous.dispose();
  } catch {
    /* ignore */
  }

  const root = el(doc, 'div', c, WHERE_YOU_ARE_GROWTH_TESTID);
  root.setAttribute('lang', locale);
  host.appendChild(root);

  const mounted = { echo: false, portfolio: false, circle: false, lookback: false, collection: false };
  const disposers = [];
  let disposed = false;
  let portfolioOpened = false;
  let collectionPanel = null;
  let echoCard = null;

  const run = (name, fn) => {
    try {
      fn();
    } catch {
      mounted[name] = false;
    }
  };

  // T145 — echo confirmation card, only when a candidate is available.
  run('echo', () => {
    const slot = el(doc, 'div', `${c}__echo`, 'where-you-are-growth-echo');
    root.appendChild(slot);
    const candidate =
      typeof opts.getEchoCandidate === 'function'
        ? opts.getEchoCandidate()
        : getInnerCapabilityCandidate(storage, { locale });
    if (!candidate || typeof candidate !== 'object') {
      slot.remove?.();
      return;
    }
    const build = typeof opts.buildEcho === 'function' ? opts.buildEcho : buildInnerCapabilityEcho;
    Promise.resolve()
      .then(() => build({ candidate, locale }))
      .then((echo) => {
        if (disposed || !echo || echo.ok !== true) {
          if (!disposed) slot.remove?.();
          return;
        }
        echoCard = new InnerCapabilityEchoCardUI(slot, {
          locale,
          storage,
          onConfirm: (payload) => {
            try {
              return confirmInnerCapabilityMoment(storage, payload);
            } catch {
              return { ok: false, reason: 'persist-failed' };
            }
          },
          onDismiss: () => {
            try {
              dismissInnerCapabilityCandidate(storage, { capabilityId: candidate.capabilityId });
            } catch {
              /* ignore */
            }
          },
          onClose: () => {
            if (!disposed && slot && !slot.querySelector?.('.inner-capability-echo-card')) slot.remove?.();
          }
        });
        const result = echoCard.open(echo);
        if (!result || result.ok !== true) {
          slot.remove?.();
          echoCard = null;
          return;
        }
        mounted.echo = true;
      })
      .catch(() => {
        if (!disposed) slot.remove?.();
      });
  });

  // T147 — portfolio entry.
  run('portfolio', () => {
    const node = card(doc, 'portfolio');
    node.appendChild(title(doc, whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_PORTFOLIO_TITLE', locale)));
    const body = el(doc, 'p', `${c}__body`);
    body.textContent = whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_PORTFOLIO_BODY', locale);
    node.appendChild(body);
    const actions = el(doc, 'div', `${c}__actions`);
    actions.appendChild(
      button(doc, 'primary', whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_PORTFOLIO_OPEN', locale), 'where-you-are-growth-portfolio-open', () => {
        try {
          const open = typeof opts.openPortfolio === 'function' ? opts.openPortfolio : openGrowthPortfolioPreview;
          open({ locale });
          portfolioOpened = true;
        } catch {
          /* gentle: entry stays, nothing opens */
        }
      })
    );
    node.appendChild(actions);
    root.appendChild(node);
    mounted.portfolio = true;
  });

  // T154 — one-way shared-sit summary.
  const circleSlot = el(doc, 'div', `${c}__circle-slot`, 'where-you-are-growth-circle-slot');
  root.appendChild(circleSlot);
  const renderCircle = () => {
    circleSlot.replaceChildren?.();
    mounted.circle = false;
    try {
      const bridge = opts.quietCircleBridge !== undefined ? opts.quietCircleBridge : startQuietCircleGrowthSummaryBridge();
      const rows = bridge && typeof bridge.read === 'function' ? bridge.read() : [];
      const list = Array.isArray(rows) ? rows.filter((r) => r && typeof r === 'object') : [];
      if (!list.length) return;
      const node = card(doc, 'circle');
      node.appendChild(title(doc, whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_CIRCLE_TITLE', locale)));
      const ul = el(doc, 'ul', `${c}__list`, 'where-you-are-growth-circle-list');
for (const row of list.slice().reverse()) {
        const li = el(doc, 'li', `${c}__item`, 'where-you-are-growth-circle-item');
        const lines = [
          whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_CIRCLE_PARTICIPANTS', locale, { count: Number(row.participantCount) || 0 }),
          whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_CIRCLE_SHARED', locale, { count: Number(row.sharedQuietCount) || 0 }),
          whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_CIRCLE_DURATION', locale, { minutes: Number(row.durationMinutes) || 0 })
        ];
        if (typeof row.reflectionLine === 'string' && row.reflectionLine.trim()) {
          lines.push(whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_CIRCLE_REFLECTION', locale, { line: row.reflectionLine.trim() }));
        }
        for (const text of lines) {
          const p = el(doc, 'p', `${c}__line`);
          p.textContent = text;
          li.appendChild(p);
        }
        ul.appendChild(li);
      }
      node.appendChild(ul);
      circleSlot.appendChild(node);
      mounted.circle = true;
    } catch {
      mounted.circle = false;
    }
  };
  run('circle', () => {
    renderCircle();
    const bridge = opts.quietCircleBridge !== undefined ? opts.quietCircleBridge : sharedCircleBridge;
    const target = opts.eventTarget || (typeof window !== 'undefined' ? window : null);
    if (bridge && target && typeof target.addEventListener === 'function') {
      const onSummary = () => {
        if (disposed) return;
        // The bridge listener runs first only if registered first; defer so the
        // bridge has stored the summary before we re-read it.
        Promise.resolve().then(() => {
          if (!disposed) renderCircle();
        });
      };
      target.addEventListener('focus-tiger:quiet-circle-shared-summary', onSummary);
      disposers.push(() => target.removeEventListener?.('focus-tiger:quiet-circle-shared-summary', onSummary));
    }
  });

  // T155 — adapter (read-only here) + lookback + collection entry.
  let adapter = null;
  run('lookback', () => {
    adapter =
      opts.reflectionAdapter !== undefined
        ? opts.reflectionAdapter
        : createPersistentReflectionCompanionAdapter(storage ? { storage } : {});
  });

  run('lookback', () => {
    if (!adapter) return;
    const input = buildReflectionLookbackInput(adapter, { locale });
    const filtered = filterReflectionLookbackEntries({ ...input, locale });
    if (!filtered || filtered.empty) return;
    const slot = el(doc, 'div', `${c}__lookback`, 'where-you-are-growth-lookback');
    root.appendChild(slot);
    const ui = new ReflectionPeriodicLookbackUI(slot, { locale });
    ui.mountEmbedded({ ...input, locale });
    disposers.push(() => ui.dispose?.());
    mounted.lookback = true;
  });

  run('collection', () => {
    const node = card(doc, 'collection');
    node.appendChild(title(doc, whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_COLLECTION_TITLE', locale)));
    const body = el(doc, 'p', `${c}__body`);
    body.textContent = whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_COLLECTION_BODY', locale);
    node.appendChild(body);
    const actions = el(doc, 'div', `${c}__actions`);
    actions.appendChild(
      button(doc, 'secondary', whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_COLLECTION_OPEN', locale), 'where-you-are-growth-collection-open', () => {
        try {
          collectionPanel?.dispose?.();
          const overlayHost = opts.overlayHost || doc.body || host;
          collectionPanel = new ReflectionCollectionPanelUI(overlayHost, {
            locale,
            readMoments: () => (adapter && typeof adapter.read === 'function' ? adapter.read() : { moments: [] }),
            onDelete: (id) => deleteReflectionEntryFromAdapter(adapter, id),
            onClose: () => {
              collectionPanel = null;
            }
          });
          Promise.resolve(collectionPanel.open()).catch(() => {});
        } catch {
          collectionPanel = null;
        }
      })
    );
    node.appendChild(actions);
    root.appendChild(node);
    mounted.collection = true;
  });

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const fn of disposers.splice(0)) {
      try {
        fn();
      } catch {
        /* ignore */
      }
    }
    try {
      echoCard?.dispose?.();
    } catch {
      /* ignore */
    }
    echoCard = null;
    try {
      collectionPanel?.dispose?.();
    } catch {
      /* ignore */
    }
    collectionPanel = null;
    if (portfolioOpened) {
      try {
        (typeof opts.closePortfolio === 'function' ? opts.closePortfolio : closeGrowthPortfolioPreview)();
      } catch {
        /* ignore */
      }
      portfolioOpened = false;
    }
    try {
      root.remove?.();
      if (root.parentNode) root.parentNode.removeChild(root);
    } catch {
      /* ignore */
    }
    try {
      if (host.__whereYouAreGrowthHandle === handle) host.__whereYouAreGrowthHandle = null;
    } catch {
      /* ignore */
    }
  };

  const handle = {
    root,
    locale,
    mounted,
    refresh: () => {
      if (!disposed) renderCircle();
    },
    dispose,
    destroy: dispose,
    getCollectionPanel: () => collectionPanel
  };
  try {
    host.__whereYouAreGrowthHandle = handle;
  } catch {
    /* ignore */
  }
  return handle;
}
