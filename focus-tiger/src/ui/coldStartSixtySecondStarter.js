/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Skippable 60-second starter (Pack 2): after the user picks an orientation,
 * the level-2 secondary menu shows a light "sit with Yin for 1 minute" entry
 * above the existing choices.
 *
 * - Mounted by DOM observation, so ColdStartGoalCardUI.js / WhySamatiaDeckUI.js
 *   (owned by the stacked persistence bundle) stay untouched.
 * - Start reuses the existing 1-minute breath micro-ritual through
 *   getColdStartGoalSessionRuntime().beginMicroRitualMinutes(1) — same breath
 *   pacing, start/end cues and ephemeral ambient as the D2 breath reset.
 *   No local AI call and no model download.
 * - Skip hides only the entry; the secondary choices stay usable. During the
 *   sit, the micro-ritual's own Leave button ends it quietly.
 * - On natural completion: one Reflection sentence, then the #2589
 *   observational back-reference (resolveAdaptiveObservationalBackRef).
 * - Copy lives in slices/cold-start-sixty-second-starter.json and is imported
 *   directly (same pattern as coldStartFlowMenuCopy.js).
 */

import starterSlice from '../locales/slices/cold-start-sixty-second-starter.json' with { type: 'json' };
import { getLocale, onLocaleChange, t } from '../locales/i18n.js';
import {
  markColdStartGoalOptionsVersionSeen,
  markColdStartGoalSeen,
  setColdStartGoalSessionChoice
} from '../core/coldStartGoalGate.js';
import { getColdStartGoalSessionRuntime } from '../core/coldStartGoalSessionRuntime.js';
import {
  readAdaptiveCoPracticeContext,
  resolveAdaptiveObservationalBackRef
} from '../core/adaptiveNextPractice.js';
import { MicroRitualUI } from './MicroRitualUI.js';
import {
  clearSixtySecondStarterVoicePending,
  markSixtySecondStarterVoicePending
} from '../core/yinDailySceneSpeech.js';
import { Z } from './zIndexLayers.js';

export const SIXTY_SECOND_STARTER_MINUTES = 1;
export const STARTER_ENTRY_TESTID = 'cold-start-sixty-starter';
export const STARTER_REFLECTION_TESTID = 'cold-start-sixty-starter-reflection';
const STYLE_ID = 'cold-start-sixty-starter-styles';
const SKIPPED_FLAG = 'sixtyStarterSkipped';

const DIRECTION_BY_PREFIX = Object.freeze({
  d1: 'study-work',
  d2: 'breath',
  d3: 'mindfulness',
  d4: 'confide',
  d5: 'growth-journey'
});

/**
 * @param {string} key
 * @param {string} [localeOverride]
 * @returns {string}
 */
export function tSixtySecondStarterCopy(key, localeOverride) {
  const locale = localeOverride || getLocale();
  const dict = starterSlice?.[locale];
  if (dict && typeof dict[key] === 'string') return dict[key];
  const en = starterSlice?.en;
  if (en && typeof en[key] === 'string') return en[key];
  return key;
}

/** @param {string | undefined} secondaryId */
export function directionFromSecondaryId(secondaryId) {
  const prefix = String(secondaryId || '').slice(0, 2);
  return DIRECTION_BY_PREFIX[prefix] ?? null;
}

function safeStorage(kind) {
  try {
    return globalThis[kind] ?? null;
  } catch {
    return null;
  }
}

function isShown(el) {
  if (!el) return false;
  if (el.hidden) return false;
  return true;
}

/**
 * Level-2 secondary menus currently on screen.
 * @param {Document} doc
 * @returns {Array<{ surface: HTMLElement, host: HTMLElement, options: HTMLElement, kind: 'card' | 'deck', direction: string | null }>}
 */
function descendants(root) {
  const out = [];
  const walk = (el) => {
    for (const c of el?.children || []) {
      out.push(c);
      walk(c);
    }
  };
  walk(root);
  return out;
}

/** Read a data-* value whether it was set via dataset or setAttribute. */
function dataValue(el, camel, attr) {
  const v = el?.dataset?.[camel];
  if (v !== undefined && v !== null && v !== '') return String(v);
  const a = el?.getAttribute?.(attr);
  return a === undefined || a === null ? null : String(a);
}

function findByTestId(root, testId) {
  if (!root) return null;
  if (dataValue(root, 'testid', 'data-testid') === testId) return root;
  return descendants(root).find((el) => dataValue(el, 'testid', 'data-testid') === testId) ?? null;
}

function findByClass(root, className) {
  return descendants(root).find((el) => el?.classList?.contains?.(className)) ?? null;
}

function firstSecondaryId(options) {
  const el = descendants(options).find((c) => dataValue(c, 'secondaryId', 'data-secondary-id'));
  return el ? dataValue(el, 'secondaryId', 'data-secondary-id') : null;
}

function entriesIn(doc) {
  return descendants(doc.documentElement ?? doc.body).filter(
    (el) => dataValue(el, 'testid', 'data-testid') === STARTER_ENTRY_TESTID
  );
}

/**
 * Level-2 secondary menus currently on screen.
 * @param {Document} doc
 */
export function findSecondaryMenuSurfaces(doc) {
  const out = [];
  if (!doc?.getElementById) return out;

  const card = doc.getElementById('cold-start-goal-card');
  if (card && isShown(card) && dataValue(card, 'level', 'data-level') === '2') {
    const options = findByClass(card, 'cold-start-goal-card__options');
    if (options) {
      const direction =
        dataValue(card, 'direction', 'data-direction') ??
        directionFromSecondaryId(firstSecondaryId(options));
      out.push({ surface: card, host: card, options, kind: 'card', direction: direction || null });
    }
  }

  const deck = doc.getElementById('why-samatia-deck-card');
  if (deck && isShown(deck)) {
    const options = findByTestId(deck, 'why-samatia-deck-p5-options') ?? findByClass(deck, 'why-samatia-deck__options');
    const back = findByClass(deck, 'why-samatia-deck__p5-back');
    const panel = options?.parentNode ?? null;
    if (options && back && !back.hidden && (!panel || isShown(panel))) {
      const direction = directionFromSecondaryId(firstSecondaryId(options));
      out.push({ surface: deck, host: panel ?? deck, options, kind: 'deck', direction });
    }
  }
  return out;
}

function ensureStyles(doc) {
  if (!doc?.getElementById || doc.getElementById(STYLE_ID) || !doc.createElement) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .cold-start-sixty-starter {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      box-sizing: border-box;
      margin: 2px 0 10px;
      padding: 9px 12px;
      border: 1px dashed rgba(176, 122, 42, 0.45);
      border-radius: 12px;
      background: rgba(255, 252, 246, 0.55);
      color: inherit;
    }
    .cold-start-sixty-starter__text { flex: 1 1 auto; min-width: 0; text-align: left; }
    .cold-start-sixty-starter__label { display: block; font-size: 0.92rem; font-weight: 600; }
    .cold-start-sixty-starter__hint { display: block; margin-top: 2px; font-size: 0.78rem; opacity: 0.72; }
    .cold-start-sixty-starter__btn {
      flex: 0 0 auto;
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid rgba(44, 31, 20, 0.16);
      background: rgba(255, 252, 246, 0.8);
      color: inherit;
      font: inherit;
      font-size: 0.84rem;
      cursor: pointer;
    }
    .cold-start-sixty-starter__btn--start {
      border-color: rgba(176, 122, 42, 0.55);
      background: linear-gradient(135deg, rgba(226, 178, 94, 0.34), rgba(247, 224, 175, 0.52));
    }
    .cold-start-sixty-starter__btn--skip { border-color: transparent; background: transparent; opacity: 0.75; }
    .cold-start-sixty-starter-reflection {
      position: fixed;
      left: 50%;
      bottom: calc(max(16px, env(safe-area-inset-bottom, 0px)) + 120px);
      transform: translateX(-50%);
      width: min(420px, calc(100vw - 32px));
      box-sizing: border-box;
      padding: 14px 16px;
      border-radius: 16px;
      border: 1px solid rgba(255, 255, 255, 0.55);
      background: rgba(255, 252, 245, 0.62);
      -webkit-backdrop-filter: blur(18px) saturate(1.2);
      backdrop-filter: blur(18px) saturate(1.2);
      box-shadow: 0 8px 28px rgba(44, 31, 20, 0.14);
      color: #2c1f14;
      z-index: ${Z.NAV_FAN};
    }
    .cold-start-sixty-starter-reflection p { margin: 0 0 8px; font-size: 0.92rem; line-height: 1.5; }
    .cold-start-sixty-starter-reflection__backref { opacity: 0.8; font-size: 0.86rem; }
    .cold-start-sixty-starter-reflection__close { display: block; margin-left: auto; }
  `;
  (doc.head ?? doc.body)?.appendChild?.(style);
}

function setTextIfChanged(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

function fillEntryTexts(entry) {
  const part = (name) =>
    descendants(entry).find((el) => dataValue(el, 'starterPart', 'data-starter-part') === name) ?? null;
  const label = part('label');
  const hint = part('hint');
  const start = part('start');
  const skip = part('skip');
  // Write only on change: assigning textContent replaces the text node even
  // when the text is identical, which fires the body MutationObserver that
  // re-runs this sync — an endless microtask loop that froze the page as soon
  // as the orientation card moved to its level-2 menu.
  setTextIfChanged(label, tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_LABEL'));
  setTextIfChanged(hint, tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_HINT'));
  setTextIfChanged(start, tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_START'));
  setTextIfChanged(skip, tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_SKIP'));
  const aria = tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_LABEL');
  if (entry.getAttribute?.('aria-label') !== aria) entry.setAttribute('aria-label', aria);
}

/**
 * @param {Document} doc
 * @param {ReturnType<typeof findSecondaryMenuSurfaces>[number]} target
 * @param {{ onStart: (direction: string | null, target: object) => void }} actions
 */
function buildEntry(doc, target, actions) {
  const entry = doc.createElement('div');
  entry.className = 'cold-start-sixty-starter';
  entry.dataset.testid = STARTER_ENTRY_TESTID;
  entry.setAttribute('role', 'group');

  const text = doc.createElement('div');
  text.className = 'cold-start-sixty-starter__text';
  const label = doc.createElement('span');
  label.className = 'cold-start-sixty-starter__label';
  label.dataset.starterPart = 'label';
  const hint = doc.createElement('span');
  hint.className = 'cold-start-sixty-starter__hint';
  hint.dataset.starterPart = 'hint';
  text.append(label, hint);

  const start = doc.createElement('button');
  start.type = 'button';
  start.className = 'cold-start-sixty-starter__btn cold-start-sixty-starter__btn--start';
  start.dataset.starterPart = 'start';
  start.dataset.testid = 'cold-start-sixty-starter-start';

  const skip = doc.createElement('button');
  skip.type = 'button';
  skip.className = 'cold-start-sixty-starter__btn cold-start-sixty-starter__btn--skip';
  skip.dataset.starterPart = 'skip';
  skip.dataset.testid = 'cold-start-sixty-starter-skip';

  const stop = (ev) => {
    ev?.stopPropagation?.();
  };
  start.addEventListener('click', (ev) => {
    stop(ev);
    actions.onStart(target.direction, target);
  });
  skip.addEventListener('click', (ev) => {
    stop(ev);
    target.surface.dataset[SKIPPED_FLAG] = '1';
    target.surface.setAttribute?.('data-sixty-starter-skipped', '1');
    entry.remove();
  });

  entry.append(text, start, skip);
  fillEntryTexts(entry);
  return entry;
}

/**
 * Keep one starter entry above the options of every visible level-2 menu.
 * @param {Document} doc
 * @param {{ onStart: (direction: string | null, target: object) => void }} actions
 */
export function syncSixtySecondStarterEntries(doc, actions) {
  if (!doc?.getElementById) return;
  const targets = findSecondaryMenuSurfaces(doc);
  const activeSurfaces = new Set(targets.map((x) => x.surface));

  // Leaving level 2 (back, close, choice) resets the per-visit skip.
  const skippedSurfaces = descendants(doc.documentElement ?? doc.body).filter(
    (el) => dataValue(el, SKIPPED_FLAG, 'data-sixty-starter-skipped') === '1'
  );
  for (const el of skippedSurfaces) {
    if (!activeSurfaces.has(el)) {
      delete el.dataset[SKIPPED_FLAG];
      el.removeAttribute?.('data-sixty-starter-skipped');
    }
  }
  // Remove entries whose menu is no longer at level 2.
  for (const entry of entriesIn(doc)) {
    const owner = targets.find((x) => x.host === entry.parentNode);
    if (!owner || dataValue(owner.surface, SKIPPED_FLAG, 'data-sixty-starter-skipped') === '1') entry.remove();
  }

  for (const target of targets) {
    if (dataValue(target.surface, SKIPPED_FLAG, 'data-sixty-starter-skipped') === '1') continue;
    const kids = Array.from(target.host.children || []);
    let entry = kids.find((c) => dataValue(c, 'testid', 'data-testid') === STARTER_ENTRY_TESTID);
    if (!entry) {
      ensureStyles(doc);
      entry = buildEntry(doc, target, actions);
      target.host.insertBefore(entry, target.options);
    } else {
      entry.__starterTarget = target;
      const order = Array.from(target.host.children || []);
      if (order.indexOf(entry) > order.indexOf(target.options)) {
        target.host.insertBefore(entry, target.options);
      }
      fillEntryTexts(entry);
    }
    entry.dataset.direction = target.direction ?? '';
    entry.__starterTarget = target;
  }
}

export const REGULAR_REFLECTION_ID = 'tiger-reflection-moment';

/**
 * Is the regular Reflection card (TigerReflectionMoment) on screen?
 * Contract (read-only check of TigerReflectionMoment.js): the card is
 * "#tiger-reflection-moment", created and appended on open() and removed from
 * the DOM in _teardownDom() after its fade-out; it never uses "hidden".
 * So "present in the DOM" means visible (including the short fade-out, which
 * still paints over the page). "hidden" / aria-hidden="true" / display:none
 * are treated as not visible for safety.
 * @param {Document} doc
 */
export function isRegularReflectionVisible(doc) {
  const el = doc?.getElementById?.(REGULAR_REFLECTION_ID) ?? null;
  if (!el) return false;
  if (el.hidden) return false;
  if (el.getAttribute?.('aria-hidden') === 'true') return false;
  if (el.style?.display === 'none') return false;
  return true;
}

function findStarterReflectionCard(doc) {
  return doc?.body ? findByTestId(doc.body, STARTER_REFLECTION_TESTID) : null;
}

/** Format the #2589 observational back-reference exactly as AdaptiveNextPracticeUI does. */
export function formatObservationalBackRef(backRef) {
  if (!backRef?.key) return '';
  let line = t(backRef.key);
  if (backRef.goal) line = line.replace(/\{\{goal\}\}/g, backRef.goal);
  if (backRef.focusTitleKey) line = line.replace(/\{\{focus\}\}/g, t(backRef.focusTitleKey));
  return line;
}

/**
 * Show one Reflection sentence, then the observational back-reference when the
 * #2589 resolver has something to observe. Non-modal; closable any time.
 * @param {Document} doc
 * @param {{ storage?: Storage | null }} [opts]
 */
export function showSixtySecondStarterReflection(doc, opts = {}) {
  if (!doc?.createElement || !doc.body) return null;
  findByTestId(doc.body, STARTER_REFLECTION_TESTID)?.remove?.();
  ensureStyles(doc);

  let backRef = null;
  try {
    const storage = opts.storage !== undefined ? opts.storage : safeStorage('localStorage');
    const context = readAdaptiveCoPracticeContext({ storage });
    backRef = resolveAdaptiveObservationalBackRef(context, null);
  } catch {
    backRef = null;
  }

  const root = doc.createElement('div');
  root.className = 'cold-start-sixty-starter-reflection';
  root.dataset.testid = STARTER_REFLECTION_TESTID;
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');

  const line = doc.createElement('p');
  line.className = 'cold-start-sixty-starter-reflection__line';
  line.dataset.testid = 'cold-start-sixty-starter-reflection-line';
  line.textContent = tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_REFLECTION');
  root.appendChild(line);

  const backRefText = formatObservationalBackRef(backRef);
  if (backRefText) {
    const back = doc.createElement('p');
    back.className = 'cold-start-sixty-starter-reflection__backref';
    back.dataset.testid = 'cold-start-sixty-starter-backref';
    back.dataset.backrefKey = backRef.key;
    back.textContent = backRefText;
    root.appendChild(back);
  }

  const close = doc.createElement('button');
  close.type = 'button';
  close.className = 'cold-start-sixty-starter__btn cold-start-sixty-starter-reflection__close';
  close.dataset.testid = 'cold-start-sixty-starter-reflection-close';
  close.textContent = tSixtySecondStarterCopy('COLD_START_SIXTY_STARTER_CLOSE');
  close.addEventListener('click', () => root.remove());
  root.appendChild(close);

  doc.body.appendChild(root);
  return root;
}

/**
 * Controller: pending flag + micro-ritual completion hook + start action.
 * @param {object} [deps]
 */
export function createSixtySecondStarterController(deps = {}) {
  const doc = deps.document ?? globalThis.document;
  const win = deps.window ?? globalThis.window;
  let pending = false;

  const getRuntime = deps.getRuntime ?? (() => getColdStartGoalSessionRuntime());
  const microRitualOpen =
    deps.isMicroRitualOpen ??
    (() => Boolean(doc?.getElementById?.('micro-ritual')));

  function closeSurface(target) {
    try {
      if (target?.kind === 'deck') win?.__whySamatiaDeck?.close?.();
      else win?.__coldStartGoalCard?.close?.();
    } catch {
      // ignore
    }
  }

  function persistDirection(direction) {
    if (!direction) return;
    const local = safeStorage('localStorage');
    const session = safeStorage('sessionStorage');
    try {
      markColdStartGoalSeen(local);
      markColdStartGoalOptionsVersionSeen(local);
      setColdStartGoalSessionChoice(session, direction, local);
      win?.__todayDirectionOptionsBanner?.sync?.();
    } catch {
      // ignore
    }
  }

  /** @returns {boolean} true when the 1-minute sit started */
  function start(direction, target) {
    const runtime = getRuntime();
    if (typeof runtime?.beginMicroRitualMinutes !== 'function') return false;
    // A new sit supersedes a mini-card still held back from the previous run.
    cancelStarterReflection();
    pending = true;
    // T127-K2: the breath start that follows belongs to the starter (welcome line).
    markSixtySecondStarterVoicePending();
    try {
      runtime.beginMicroRitualMinutes(SIXTY_SECOND_STARTER_MINUTES);
    } catch {
      pending = false;
      clearSixtySecondStarterVoicePending();
      return false;
    }
    if (!microRitualOpen()) {
      clearSixtySecondStarterVoicePending();
      // Blocked (another session surface open) — keep the menu as it is.
      pending = false;
      return false;
    }
    persistDirection(direction);
    closeSurface(target);
    return true;
  }

  // Starter Reflection mini-card vs. the regular Reflection card (T28 P1-1).
  // reflectionWanted: this starter run earned its mini-card and it has not
  // been dismissed / cancelled. reflectionDeferred: the mini-card is held back
  // (not in the DOM) because the regular Reflection card is on screen.
  let reflectionWanted = false;
  let reflectionDeferred = false;
  let reflectionObserver = null;
  let disposed = false;

  function stopReflectionObserver() {
    try {
      reflectionObserver?.disconnect?.();
    } catch {
      // ignore
    }
    reflectionObserver = null;
  }

  /**
   * Reconcile the mini-card with the regular Reflection card. Idempotent: it
   * only touches the DOM when the state actually disagrees, so the mutations
   * it causes settle on the next observer pass instead of looping.
   */
  function reconcileStarterReflection() {
    if (disposed || !reflectionWanted) return;
    const card = findStarterReflectionCard(doc);
    if (isRegularReflectionVisible(doc)) {
      // Regular card on screen: hold the mini-card back (yield if it is open).
      if (card) card.remove?.();
      reflectionDeferred = true;
      return;
    }
    if (reflectionDeferred) {
      reflectionDeferred = false;
      if (!card) showSixtySecondStarterReflection(doc);
    } else if (!card) {
      // Shown earlier and closed by the user: nothing left to guard.
      reflectionWanted = false;
      stopReflectionObserver();
    }
  }

  function watchRegularReflection() {
    if (reflectionObserver || disposed) return;
    const Observer = deps.MutationObserver ?? globalThis.MutationObserver;
    if (typeof Observer !== 'function' || !doc?.body) return;
    try {
      let queued = false;
      reflectionObserver = new Observer(() => {
        if (queued) return;
        queued = true;
        const run = () => {
          queued = false;
          reconcileStarterReflection();
        };
        if (typeof queueMicrotask === 'function') queueMicrotask(run);
        else run();
      });
      reflectionObserver.observe(doc.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['hidden', 'aria-hidden', 'style']
      });
    } catch {
      reflectionObserver = null;
    }
  }

  /** Drop any earned / held-back mini-card (early leave, new sit, dispose). */
  function cancelStarterReflection({ removeCard = false } = {}) {
    reflectionWanted = false;
    reflectionDeferred = false;
    stopReflectionObserver();
    if (removeCard) findStarterReflectionCard(doc)?.remove?.();
  }

  function onMicroRitualComplete() {
    if (!pending) return;
    pending = false;
    if (disposed) return;
    reflectionWanted = true;
    reflectionDeferred = false;
    watchRegularReflection();
    if (isRegularReflectionVisible(doc)) {
      // Case A: regular Reflection already open - wait for it to close.
      findStarterReflectionCard(doc)?.remove?.();
      reflectionDeferred = true;
      return;
    }
    // Case B/C: show now; if the regular card opens right after, the
    // observer yields the mini-card until the regular card closes.
    showSixtySecondStarterReflection(doc);
  }

  function onMicroRitualLeave() {
    pending = false;
    cancelStarterReflection();
  }

  function dispose() {
    disposed = true;
    pending = false;
    cancelStarterReflection({ removeCard: true });
  }

  function wrapHandlers(ui) {
    const h = ui?.handlers;
    if (!h || h.__sixtySecondStarterWrapped) return;
    const origComplete = h.onComplete;
    const origLeave = h.onLeave;
    h.onComplete = function (...args) {
      const result = typeof origComplete === 'function' ? origComplete.apply(this, args) : undefined;
      onMicroRitualComplete();
      return result;
    };
    h.onLeave = function (...args) {
      onMicroRitualLeave();
      const result = typeof origLeave === 'function' ? origLeave.apply(this, args) : undefined;
      return result;
    };
    h.__sixtySecondStarterWrapped = true;
  }

  function installHook(proto = deps.microRitualPrototype ?? MicroRitualUI?.prototype) {
    if (!proto || proto.__sixtySecondStarterHooked) return;
    const orig = proto.selectDurationAndStart;
    if (typeof orig !== 'function') return;
    proto.selectDurationAndStart = function (...args) {
      wrapHandlers(this);
      return orig.apply(this, args);
    };
    proto.__sixtySecondStarterHooked = true;
  }

  const actions = { onStart: (direction, target) => start(direction, target) };
  const sync = () => syncSixtySecondStarterEntries(doc, actions);

  return {
    start,
    sync,
    installHook,
    isPending: () => pending,
    onMicroRitualComplete,
    onMicroRitualLeave,
    dispose,
    isReflectionDeferred: () => reflectionDeferred,
    boot() {
      installHook();
      sync();
      try {
        if (typeof MutationObserver === 'function' && doc?.body) {
          let queued = false;
          const observer = new MutationObserver(() => {
            if (queued) return;
            queued = true;
            const run = () => {
              queued = false;
              sync();
            };
            if (typeof queueMicrotask === 'function') queueMicrotask(run);
            else run();
          });
          observer.observe(doc.body, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['hidden', 'data-level', 'class']
          });
        }
      } catch {
        // ignore
      }
      try {
        onLocaleChange(() => {
          sync();
          const card = findStarterReflectionCard(doc);
          // Never re-create the mini-card on top of an open regular Reflection card.
          if (card && !isRegularReflectionVisible(doc)) showSixtySecondStarterReflection(doc);
        });
      } catch {
        // ignore
      }
    }
  };
}
