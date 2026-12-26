/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Inner Mirror · read-only monthly / rolling 30-day review view.
 *
 * The Inner Mirror block lives inside Thought Drop (ConfideToYinUI). This view is
 * mounted beside the weekly review by a small bootstrap loaded from index.html,
 * so the weekly review wiring stays untouched. It only reads the on-device
 * Inner Mirror state and calls the pure `buildInnerMirrorMonthlyReview` core.
 * No writes, no network.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  INNER_MIRROR_STORAGE_KEY,
  readInnerMirrorState
} from '../core/innerMirror/innerMirrorStore.js';
import {
  INNER_MIRROR_MONTHLY_WINDOW_MODES,
  buildInnerMirrorMonthlyReview,
  monthlyReviewContainsForbiddenJudgment
} from '../core/innerMirror/innerMirrorMonthlyReview.js';

export const INNER_MIRROR_WRAP_TESTID = 'inner-mirror-actions';
export const INNER_MIRROR_WEEKLY_PANEL_TESTID = 'inner-mirror-weekly';
export const INNER_MIRROR_MONTHLY_TESTID = 'inner-mirror-monthly';

const THEME_LABEL_KEYS = Object.freeze({
  criticized: 'INNER_MIRROR_LABEL_CRITICIZED',
  rush: 'INNER_MIRROR_LABEL_RUSH',
  tired: 'INNER_MIRROR_LABEL_TIRED',
  avoid: 'INNER_MIRROR_LABEL_AVOID',
  unspoken: 'INNER_MIRROR_LABEL_UNSPOKEN',
  friction: 'INNER_MIRROR_LABEL_FRICTION',
  pause: 'INNER_MIRROR_LABEL_PAUSE'
});

const GLASS_FILL = 'rgba(255,252,245,.62)';
const GLASS_FILL_STRONG = 'rgba(255,252,245,.78)';
const GLASS_BORDER = '1px solid rgba(139,115,85,.14)';

export function innerMirrorMonthlyThemeLabels(translate = t) {
  const labels = {};
  for (const [key, labelKey] of Object.entries(THEME_LABEL_KEYS)) {
    labels[key] = translate(labelKey);
  }
  return labels;
}

export function innerMirrorMonthlyCopy(translate = t) {
  return {
    notEnough: translate('INNER_MIRROR_MONTHLY_NOT_ENOUGH'),
    themeLine: translate('INNER_MIRROR_MONTHLY_LINE'),
    labels: innerMirrorMonthlyThemeLabels(translate)
  };
}

function fillTemplate(template, values) {
  let out = String(template || '');
  for (const [key, value] of Object.entries(values)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function normalizeMode(mode) {
  return INNER_MIRROR_MONTHLY_WINDOW_MODES.includes(mode) ? mode : 'calendar';
}

/**
 * Pure view model for the monthly review. Read-only over `state`.
 * @param {unknown} state
 * @param {{ mode?: string, month?: string, now?: Date, translate?: (key: string) => string }} [opts]
 */
export function buildInnerMirrorMonthlyReviewView(state, opts = {}) {
  const translate = typeof opts.translate === 'function' ? opts.translate : t;
  const mode = normalizeMode(opts.mode);
  const review = buildInnerMirrorMonthlyReview(state, {
    mode,
    month: opts.month,
    now: opts.now,
    copy: innerMirrorMonthlyCopy(translate)
  });
  const notEnough = review.kind !== 'summary';
  const lines = (Array.isArray(review.lines) ? review.lines : []).filter(Boolean);
  return {
    mode,
    kind: notEnough ? 'not-enough' : 'summary',
    notEnough,
    window: review.window,
    windowLabel: fillTemplate(
      translate(
        mode === 'rolling30'
          ? 'INNER_MIRROR_MONTHLY_WINDOW_ROLLING'
          : 'INNER_MIRROR_MONTHLY_WINDOW_CALENDAR'
      ),
      { start: review.window.startDate, end: review.window.endDate }
    ),
    entryCount: review.entryCount,
    activeDays: review.activeDays,
    entriesLabel: fillTemplate(translate('INNER_MIRROR_MONTHLY_ENTRIES'), {
      count: review.entryCount
    }),
    activeDaysLabel: fillTemplate(translate('INNER_MIRROR_MONTHLY_ACTIVE_DAYS'), {
      days: review.activeDays
    }),
    themesHeading: translate('INNER_MIRROR_MONTHLY_THEMES'),
    themes: notEnough
      ? []
      : review.topThemes.map((row) => ({ key: row.key, name: row.name, count: row.count })),
    lines: notEnough ? [translate('INNER_MIRROR_MONTHLY_NOT_ENOUGH')] : lines,
    emptyLine: notEnough ? translate('INNER_MIRROR_MONTHLY_NOT_ENOUGH') : '',
    forbidden: monthlyReviewContainsForbiddenJudgment(review)
  };
}

function nodeIsHiddenInTree(node) {
  let n = node;
  while (n) {
    if (n.hidden === true) return true;
    n = n.parentNode;
  }
  return false;
}

/**
 * Bring a monthly-review node into the visible part of the scrollable Thought
 * Drop body. Guarded: unit-test DOM stubs (and older engines) may not implement
 * scrollIntoView, and a failing scroll must never break the review.
 */
export function revealInnerMirrorMonthlyNode(node, block = 'nearest') {
  if (!node || typeof node.scrollIntoView !== 'function') return false;
  try {
    node.scrollIntoView({ block, inline: 'nearest', behavior: 'smooth' });
    return true;
  } catch {
    try {
      node.scrollIntoView();
      return true;
    } catch {
      return false;
    }
  }
}

function mutationIsInsideMonthlyReview(record) {
  let n = record ? record.target : null;
  // Text / comment nodes: judge by their parent element.
  if (n && n.nodeType !== 1) n = n.parentNode;
  while (n) {
    if (
      n.nodeType === 1 &&
      n.dataset &&
      n.dataset.testid === INNER_MIRROR_MONTHLY_TESTID
    ) {
      return true;
    }
    n = n.parentNode;
  }
  return false;
}

const MONTHLY_OBSERVER_OPTIONS = Object.freeze({
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ['hidden']
});

function safeStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function el(doc, tag, className, testid) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (testid) node.dataset.testid = testid;
  return node;
}

function findByTestId(root, testid) {
  if (!root || typeof root.querySelector !== 'function') return null;
  return root.querySelector(`[data-testid="${testid}"]`);
}

/**
 * Create the monthly review controller bound to one Inner Mirror wrap.
 * @param {HTMLElement} wrap
 * @param {{ document?: Document, storage?: Storage | null, now?: () => Date, translate?: (key: string) => string, mode?: string }} [opts]
 */
export function createInnerMirrorMonthlyReviewView(wrap, opts = {}) {
  const doc = opts.document || wrap?.ownerDocument || globalThis.document;
  const translate = typeof opts.translate === 'function' ? opts.translate : t;
  const nowFn = typeof opts.now === 'function' ? opts.now : () => new Date();
  let mode = normalizeMode(opts.mode);
  let open = false;

  const root = el(doc, 'div', 'inner-mirror-monthly', INNER_MIRROR_MONTHLY_TESTID);
  root.style.cssText = 'margin: 10px 0 0;';

  const openBtn = el(
    doc,
    'button',
    'confide-to-yin__btn confide-to-yin__btn--ghost',
    'inner-mirror-monthly-open'
  );
  openBtn.type = 'button';
  openBtn.setAttribute('aria-expanded', 'false');

  const panel = el(doc, 'div', 'inner-mirror-monthly__panel', 'inner-mirror-monthly-panel');
  panel.hidden = true;
  panel.setAttribute('role', 'region');
  panel.style.cssText = [
    'margin: 8px 0 0',
    'padding: 10px 12px',
    'border-radius: 14px',
    `background: ${GLASS_FILL}`,
    `border: ${GLASS_BORDER}`,
    'color: #5a4030',
    'font-size: 13px',
    'line-height: 1.45'
  ].join('; ');

  const modes = el(
    doc,
    'div',
    'confide-to-yin__memory-consent-actions inner-mirror-monthly__modes',
    'inner-mirror-monthly-modes'
  );
  modes.setAttribute('role', 'group');
  modes.style.cssText = 'display: flex; gap: 8px; flex-wrap: wrap; margin: 0 0 8px;';

  const modeButtons = {};
  for (const m of INNER_MIRROR_MONTHLY_WINDOW_MODES) {
    const btn = el(
      doc,
      'button',
      'confide-to-yin__btn confide-to-yin__btn--ghost inner-mirror-monthly__mode',
      `inner-mirror-monthly-mode-${m}`
    );
    btn.type = 'button';
    btn.dataset.mode = m;
    btn.style.cssText = `border-radius: 999px; padding: 4px 12px; border: ${GLASS_BORDER}; cursor: pointer; font: inherit;`;
    btn.addEventListener('click', () => setMode(m));
    modeButtons[m] = btn;
    modes.appendChild(btn);
  }

  const windowEl = el(doc, 'p', 'confide-to-yin__memory-consent-copy', 'inner-mirror-monthly-window');
  windowEl.style.cssText = 'margin: 0 0 6px; color: #5a4030;';

  const stats = el(doc, 'div', 'inner-mirror-monthly__stats', 'inner-mirror-monthly-stats');
  stats.style.cssText = 'display: flex; gap: 8px; flex-wrap: wrap; margin: 0 0 6px;';
  const entriesEl = el(doc, 'span', 'inner-mirror-monthly__stat', 'inner-mirror-monthly-entries');
  const daysEl = el(doc, 'span', 'inner-mirror-monthly__stat', 'inner-mirror-monthly-active-days');
  for (const chip of [entriesEl, daysEl]) {
    chip.style.cssText = `padding: 2px 10px; border-radius: 999px; background: ${GLASS_FILL_STRONG}; border: ${GLASS_BORDER}; color: #2c1f14;`;
    stats.appendChild(chip);
  }

  const themesHeading = el(
    doc,
    'p',
    'confide-to-yin__memory-consent-copy',
    'inner-mirror-monthly-themes-heading'
  );
  themesHeading.style.cssText = 'margin: 0 0 4px; color: #2c1f14; font-weight: 600;';
  const themesEl = el(doc, 'ul', 'inner-mirror-monthly__themes', 'inner-mirror-monthly-themes');
  themesEl.style.cssText = 'margin: 0 0 6px; padding: 0 0 0 18px;';

  const linesEl = el(doc, 'p', 'confide-to-yin__memory-consent-copy', 'inner-mirror-monthly-lines');
  linesEl.style.cssText = 'margin: 0; white-space: pre-line; color: #5a4030;';

  panel.append(modes, windowEl, stats, themesHeading, themesEl, linesEl);
  root.append(openBtn, panel);

  function readState() {
    return readInnerMirrorState(safeStorage(opts.storage));
  }

  function render() {
    openBtn.textContent = translate('INNER_MIRROR_MONTHLY_OPEN');
    openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.hidden = !open;
    modes.setAttribute('aria-label', translate('INNER_MIRROR_MONTHLY_TITLE'));
    panel.setAttribute('aria-label', translate('INNER_MIRROR_MONTHLY_TITLE'));
    for (const m of INNER_MIRROR_MONTHLY_WINDOW_MODES) {
      const btn = modeButtons[m];
      const selected = m === mode;
      btn.textContent = translate(
        m === 'rolling30'
          ? 'INNER_MIRROR_MONTHLY_MODE_ROLLING30'
          : 'INNER_MIRROR_MONTHLY_MODE_CALENDAR'
      );
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.style.background = selected ? GLASS_FILL_STRONG : 'transparent';
      btn.style.fontWeight = selected ? '600' : '400';
    }
    if (!open) return null;
    const view = buildInnerMirrorMonthlyReviewView(readState(), {
      mode,
      now: nowFn(),
      translate
    });
    root.dataset.mode = view.mode;
    root.dataset.kind = view.kind;
    windowEl.textContent = view.windowLabel;
    entriesEl.textContent = view.entriesLabel;
    daysEl.textContent = view.activeDaysLabel;
    // Restrained empty state: only the gentle line, no zero counters or theme list.
    stats.hidden = view.notEnough;
    themesHeading.hidden = view.notEnough || view.themes.length === 0;
    themesEl.hidden = view.notEnough || view.themes.length === 0;
    themesHeading.textContent = view.themesHeading;
    while (themesEl.firstChild) themesEl.removeChild(themesEl.firstChild);
    for (const row of view.themes) {
      const li = doc.createElement('li');
      li.dataset.themeKey = row.key;
      li.textContent = row.name;
      themesEl.appendChild(li);
    }
    linesEl.textContent = view.lines.join('\n');
    return view;
  }

  function setMode(next) {
    mode = normalizeMode(next);
    return render();
  }

  function setOpen(next) {
    const wasOpen = open;
    open = Boolean(next);
    const view = render();
    // Expanding adds the panel below the toggle, often under the visible
    // bottom edge of the Thought Drop body: bring the section into view.
    if (open && !wasOpen) revealInnerMirrorMonthlyNode(root, 'nearest');
    return view;
  }

  openBtn.addEventListener('click', () => setOpen(!open));

  // Place right after the weekly review panel so the weekly layout is unchanged.
  const weeklyPanel = findByTestId(wrap, INNER_MIRROR_WEEKLY_PANEL_TESTID);
  if (weeklyPanel && weeklyPanel.parentNode === wrap && typeof wrap.insertBefore === 'function') {
    wrap.insertBefore(root, weeklyPanel.nextSibling || null);
  } else {
    wrap.appendChild(root);
  }
  render();

  return {
    root,
    panel,
    openBtn,
    modeButtons,
    render,
    setMode,
    setOpen,
    getMode: () => mode,
    isOpen: () => open,
    destroy() {
      root.remove?.();
    }
  };
}

/**
 * Mount the monthly review into every visible Inner Mirror wrap under `doc`.
 * Idempotent: a wrap that already holds the view is left alone.
 */
export function mountInnerMirrorMonthlyReviewInto(doc, opts = {}) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return [];
  const mounted = [];
  for (const wrap of doc.querySelectorAll(`[data-testid="${INNER_MIRROR_WRAP_TESTID}"]`)) {
    const existing = findByTestId(wrap, INNER_MIRROR_MONTHLY_TESTID);
    if (existing) continue;
    mounted.push(createInnerMirrorMonthlyReviewView(wrap, { ...opts, document: doc }));
  }
  return mounted;
}

/**
 * Keep the monthly review mounted as Thought Drop creates / shows the Inner
 * Mirror block, and refresh it when the block changes or the locale switches.
 */
export function installInnerMirrorMonthlyReview(opts = {}) {
  const doc = opts.document || globalThis.document;
  if (!doc || typeof doc.querySelectorAll !== 'function') return null;
  const views = new Set();
  // Last known on-screen state per view, so the toggle is revealed once when
  // the Inner Mirror block appears instead of on every later mutation.
  const shownState = new WeakMap();

  const revealToggleIfNewlyShown = (view) => {
    const anchorNode = view.root.parentNode || view.root;
    const visible =
      view.root.isConnected !== false && !nodeIsHiddenInTree(anchorNode);
    const wasVisible = shownState.get(view) === true;
    shownState.set(view, visible);
    // The toggle sits after the weekly review, which can land below the
    // visible bottom edge of the Thought Drop card; scroll it into view once.
    if (visible && !wasVisible) revealInnerMirrorMonthlyNode(view.openBtn, 'nearest');
  };

  const refreshAll = () => {
    for (const view of [...views]) {
      if (view.root.isConnected === false) {
        views.delete(view);
        continue;
      }
      if (view.isOpen()) view.render();
      revealToggleIfNewlyShown(view);
    }
  };

  let observer = null;
  const runSync = () => {
    for (const view of mountInnerMirrorMonthlyReviewInto(doc, opts)) views.add(view);
    refreshAll();
  };

  // Pause observation while we touch the DOM ourselves and drop the records we
  // caused, so our own re-render can never schedule the next sync.
  const sync = () => {
    if (!observer || typeof observer.disconnect !== 'function') {
      runSync();
      return;
    }
    observer.disconnect();
    try {
      runSync();
    } finally {
      try {
        observer.takeRecords?.();
      } catch {
        // ignore
      }
      if (doc.body) observer.observe(doc.body, MONTHLY_OBSERVER_OPTIONS);
    }
  };

  sync();

  const Observer =
    opts.MutationObserver !== undefined ? opts.MutationObserver : globalThis.MutationObserver;
  if (typeof Observer === 'function' && doc.body) {
    let scheduled = false;
    observer = new Observer((records) => {
      // Mutations produced inside our own monthly-review subtree (text rewrites,
      // hidden toggles, theme list rebuilds) are not a reason to sync again.
      if (
        Array.isArray(records) &&
        records.length > 0 &&
        records.every(mutationIsInsideMonthlyReview)
      ) {
        return;
      }
      if (scheduled) return;
      scheduled = true;
      const schedule =
        typeof queueMicrotask === 'function' ? queueMicrotask : (fn) => Promise.resolve().then(fn);
      schedule(() => {
        scheduled = false;
        sync();
      });
    });
    observer.observe(doc.body, MONTHLY_OBSERVER_OPTIONS);
  }

  const offLocale = onLocaleChange(() => {
    for (const view of views) view.render();
  });

  const win = opts.window || globalThis.window;
  const onStorage = (event) => {
    if (!event || event.key == null || event.key === INNER_MIRROR_STORAGE_KEY) refreshAll();
  };
  if (win && typeof win.addEventListener === 'function') {
    win.addEventListener('storage', onStorage);
  }

  return {
    sync,
    views,
    destroy() {
      observer?.disconnect?.();
      offLocale?.();
      if (win && typeof win.removeEventListener === 'function') {
        win.removeEventListener('storage', onStorage);
      }
      for (const view of views) view.destroy();
      views.clear();
    }
  };
}
