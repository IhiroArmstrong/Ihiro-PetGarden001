/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * DOM observer / controller for Product Knife 2 hints.
 *
 * Boots from its own module script (index.html) and reads the live UI only
 * through stable DOM markers, so main.js and the orientation-card modules
 * (#2579) stay untouched:
 * - focusing: #btn-focus label equals the localized "Rise" label
 * - orientation direction: persisted local key written by the orientation card
 *   (legacy session-only value migrated on read)
 * - panels: #custom-rituals-library-panel, #reminder-preference,
 *   #desk-start-preference, #awaken-invite / #awaken-check-in,
 *   #tiger-reflection-moment
 *
 * No mask, no spotlight, no arrows; strips render inline in normal flow.
 */

import { isDesktopShellRuntime } from '../core/desktopShell.js';
import { decideSteppedHint } from '../core/coldStartSteppedHintsDecision.js';
import { readColdStartGoalD5PracticeCounts } from '../core/coldStartGoalGate.js';
import {
  JUST_LOOKING_HINT_ID,
  completeLandingStep,
  createSteppedHintsStore,
  getLandingSequence,
  readOrientationDirection,
} from '../core/coldStartSteppedHintsState.js';
import { createSteppedHintStrip } from './ColdStartSteppedHintStrip.js';

export const RISE_LABELS = Object.freeze(['Rise', '起身', '立つ']);
export const DISTRACTION_AWAY_MIN_MS = 20_000;

const ORIENTATION_CARD_SELECTOR =
  '[data-testid="cold-start-goal-card"], [data-testid="why-samatia-deck-card"]';

function safeStorage(win, kind) {
  try {
    return win?.[kind] ?? null;
  } catch {
    return null;
  }
}

function isVisible(el) {
  if (!el) return false;
  if (el.hidden) return false;
  if (el.getAttribute?.('aria-hidden') === 'true') return false;
  const st = el.style;
  if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
  return true;
}

function anyVisible(doc, selectors) {
  return selectors.some((sel) => {
    const nodes = doc.querySelectorAll?.(sel) ?? [];
    return Array.from(nodes).some((n) => isVisible(n));
  });
}

export function isFocusingNow(doc) {
  const btn = doc.getElementById?.('btn-focus');
  if (!btn) return false;
  return RISE_LABELS.includes(String(btn.textContent || '').trim());
}

/** Sit with a question and Simple Sit run independently of #btn-focus. */
export function isIndependentSitActive(doc) {
  const question = doc?.getElementById?.('contemplative-inquiry-card');
  if (
    isVisible(question) &&
    question.classList?.contains('is-sitting-picture') &&
    question.classList?.contains('is-visible')
  ) {
    return true;
  }
  const simple = doc?.getElementById?.('simple-sit-overlay');
  if (isVisible(simple)) {
    const status = simple.getAttribute?.('data-status');
    if (status === 'running' || status === 'paused') return true;
  }
  return false;
}

export function isOrientationCardOpen(doc) {
  return anyVisible(doc, ORIENTATION_CARD_SELECTOR.split(', '));
}

function preferenceExpanded(doc, rootId) {
  const root = doc.getElementById?.(rootId);
  if (!isVisible(root)) return false;
  const panel = root.querySelector?.('[class*="panel"]');
  if (!panel) return false;
  return isVisible(panel);
}

/**
 * @param {Window} win
 * @param {{ isDesktop?: boolean, now?: () => number, store?: object }} [deps]
 */
export function createColdStartSteppedHintsController(win, deps = {}) {
  const doc = win.document;
  const store =
    deps.store ?? createSteppedHintsStore({ storage: safeStorage(win, 'localStorage') });
  const isDesktop = deps.isDesktop ?? isDesktopShellRuntime(win);
  const now = deps.now ?? (() => Date.now());

  let strip = null;
  let current = null; // { kind, id, seqId? }
  const closedThisPage = new Set();
  let wasFocusing = false;
  let sessionEndedOnce = false;
  let awayStartedAt = null;
  let returnedFromDistraction = false;
  let scheduled = false;

  function direction() {
    return readOrientationDirection(
      safeStorage(win, 'sessionStorage'),
      safeStorage(win, 'localStorage')
    );
  }

  function completedPractices() {
    try {
      return readColdStartGoalD5PracticeCounts(safeStorage(win, 'localStorage'))
        .completedPracticeCount;
    } catch {
      return 0;
    }
  }

  function removeStrip() {
    if (strip) strip.destroy();
    strip = null;
    current = null;
  }

  function hostFor(kind, id) {
    if (kind === 'contextual' && id === 'd2-my-practices') {
      return doc.getElementById('custom-rituals-library-panel');
    }
    if (kind === 'contextual' && id === 'd2-reminder') {
      for (const pid of ['reminder-preference', 'desk-start-preference']) {
        if (preferenceExpanded(doc, pid)) return doc.getElementById(pid);
      }
    }
    if (kind === 'contextual' && id === 'd3-awaken') {
      for (const aid of ['awaken-invite', 'awaken-check-in']) {
        const el = doc.getElementById(aid);
        if (isVisible(el)) return el.parentNode || doc.body;
      }
    }
    if (kind === 'contextual' && id === 'd4-reflection') {
      const el = doc.getElementById('tiger-reflection-moment');
      if (el) return el.parentNode || doc.body;
    }
    return doc.getElementById('session-start-dock') || doc.getElementById('ui-overlay') || doc.body;
  }

  function attach(host, root, kind, id) {
    if (!host) return false;
    if (kind === 'contextual' && (id === 'd2-my-practices' || id === 'd2-reminder')) {
      if (typeof host.insertBefore === 'function' && host.firstChild) host.insertBefore(root, host.firstChild);
      else host.appendChild(root);
      return true;
    }
    const dock = doc.getElementById('session-start-dock');
    if (host === dock && dock.parentNode) {
      // Place the strip right after the dock in normal flow: below the start
      // button, never on top of it.
      if (dock.nextSibling) dock.parentNode.insertBefore(root, dock.nextSibling);
      else dock.parentNode.appendChild(root);
      return true;
    }
    if (host === doc.getElementById('ui-overlay')) {
      const btn = doc.getElementById('btn-focus');
      if (btn?.nextSibling) host.insertBefore(root, btn.nextSibling);
      else host.appendChild(root);
      return true;
    }
    if (kind === 'contextual' && (id === 'd3-awaken' || id === 'd4-reflection')) {
      const anchorId = id === 'd4-reflection' ? 'tiger-reflection-moment' : null;
      const anchor = anchorId
        ? doc.getElementById(anchorId)
        : ['awaken-invite', 'awaken-check-in'].map((x) => doc.getElementById(x)).find((x) => isVisible(x));
      if (anchor?.nextSibling) host.insertBefore(root, anchor.nextSibling);
      else host.appendChild(root);
      return true;
    }
    host.appendChild(root);
    return true;
  }

  function show(next) {
    if (current && current.kind === next.kind && current.id === next.id &&
        current.copyKey === next.copyKey && strip?.root?.isConnected !== false) {
      return;
    }
    removeStrip();
    const s = createSteppedHintStrip(doc, {
      hintId: next.id,
      copyKey: next.copyKey,
      step: next.step ?? null,
      onDismiss: () => dismiss(next, false),
      onDontShowAgain: () => dismiss(next, true)
    });
    const host = hostFor(next.kind, next.id);
    if (!attach(host, s.root, next.kind, next.id)) {
      s.destroy();
      return;
    }
    strip = s;
    current = next;
    if (next.kind === 'just-looking') store.markJustLookingSeen();
  }

  function dismiss(next, forever) {
    if (next.kind === 'just-looking') {
      store.markJustLookingSeen();
      if (forever) store.mute(JUST_LOOKING_HINT_ID);
    } else if (next.kind === 'landing') {
      if (forever) store.mute(next.seqId);
      else closedThisPage.add(next.seqId + ':' + next.stepIndex);
    } else {
      store.markSeen(next.id);
      if (forever) store.mute(next.id);
    }
    removeStrip();
    schedule();
  }

  function evaluate() {
    scheduled = false;
    if (!doc?.body) return;
    if (isOrientationCardOpen(doc)) {
      removeStrip();
      return;
    }
    const focusing = isFocusingNow(doc);
    if (focusing && !wasFocusing) {
      returnedFromDistraction = false;
      awayStartedAt = null;
    }
    if (focusing && !wasFocusing) {
      // Starting the sit finishes the landing sequence's "begin" step.
      const d = direction();
      const seq = d ? getLandingSequence(d, { isDesktop }) : null;
      if (seq && store.getProgress(seq.id) === seq.steps.length - 1) {
        store.setProgress(seq.id, seq.steps.length);
      } else if (seq && store.getProgress(seq.id) === 1) {
        store.setProgress(seq.id, 2);
      }
    }
    if (!focusing && wasFocusing) {
      sessionEndedOnce = true;
      const d = direction();
      const seq = d ? getLandingSequence(d, { isDesktop }) : null;
      if (seq && d !== 'study-work' && store.getProgress(seq.id) < seq.steps.length) {
        store.setProgress(seq.id, Math.min(seq.steps.length, store.getProgress(seq.id) + 1));
      }
      returnedFromDistraction = false;
    }
    wasFocusing = focusing;
    const reflectionOpen = isVisible(doc.getElementById('tiger-reflection-moment'));

    const next = decideSteppedHint(
      store,
      {
        orientationOpen: false,
        focusing,
        reflectionOpen,
        returnedFromDistraction,
        sessionEndedOnce,
        completedPractices: completedPractices(),
        myPracticesOpen: anyVisible(doc, ['#custom-rituals-library-panel']),
        reminderPrefsOpen:
          preferenceExpanded(doc, 'reminder-preference') ||
          preferenceExpanded(doc, 'desk-start-preference'),
        awakenOpen: anyVisible(doc, ['#awaken-invite.is-visible', '#awaken-check-in.is-visible']),
        direction: direction(),
        isDesktop
      },
      { closedThisPage }
    );
    // 5173 #23: keep onboarding strips away from active sitting controls.
    // Removing the strip does not dismiss or mark it seen, so it returns afterwards.
    // Formal sits retain only their dedicated D1 guidance (Rise / distraction return).
    const yieldToSit =
      isIndependentSitActive(doc) ||
      (focusing && next && next.id !== 'd1-rise' && next.id !== 'd1-distraction-return');
    if (next && !yieldToSit) show(next);
    else removeStrip();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    const raf = win.requestAnimationFrame || ((fn) => win.setTimeout(fn, 16));
    raf(() => evaluate());
  }

  function advanceLanding(stepIndex) {
    const dir = direction();
    if (!dir) return false;
    const moved = completeLandingStep(store, dir, stepIndex, { isDesktop });
    if (moved) schedule();
    return moved;
  }

  function onClick(event) {
    const target = event?.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('.ft-cold-start-stepped-hint')) return;
    const dir = direction();
    if (!dir || dir === 'browse') {
      if (dir === 'browse' && target.closest('#btn-focus')) {
        store.markJustLookingSeen();
        schedule();
      }
      return;
    }
    if (dir === 'study-work') {
      if (target.closest('#companion-mode-picker')) advanceLanding(0);
      else if (target.closest('#focus-duration-picker')) advanceLanding(1);
      return;
    }
    if (dir === 'breath') {
      if (target.closest('#micro-ritual, [id^="micro-ritual"], [data-testid^="micro-ritual"], [id*="ground"], [id*="ritual"], [id*="five-moments"], #custom-rituals-library-panel')) {
        advanceLanding(0);
      }
      return;
    }
    if (dir === 'mindfulness') {
      if (target.closest('[id*="arrival"], [id*="guided"], [id*="inquiry"], [id*="noticing"], [id*="inspiration"], [id*="zen"]')) {
        advanceLanding(0);
      }
      return;
    }
    if (dir === 'confide') {
      if (target.closest('[id*="confide"], [id*="thought"]')) advanceLanding(0);
    }
  }

  function markAway() {
    if (!isFocusingNow(doc)) return;
    if (awayStartedAt === null) awayStartedAt = now();
  }

  function markBack() {
    if (awayStartedAt === null) return;
    const away = now() - awayStartedAt;
    awayStartedAt = null;
    if (isFocusingNow(doc) && away >= DISTRACTION_AWAY_MIN_MS) {
      returnedFromDistraction = true;
      schedule();
    }
  }

  function onVisibility() {
    if (doc.visibilityState === 'hidden') markAway();
    else markBack();
  }

  let observer = null;
  function start() {
    evaluate();
    doc.addEventListener('click', onClick, true);
    win.addEventListener('blur', markAway);
    win.addEventListener('focus', markBack);
    doc.addEventListener('visibilitychange', onVisibility);
    if (typeof win.MutationObserver === 'function') {
      observer = new win.MutationObserver(() => schedule());
      observer.observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
        attributeFilter: ['hidden', 'class', 'style', 'aria-hidden', 'data-status']
      });
    }
  }

  function stop() {
    observer?.disconnect();
    observer = null;
    doc.removeEventListener('click', onClick, true);
    win.removeEventListener('blur', markAway);
    win.removeEventListener('focus', markBack);
    doc.removeEventListener('visibilitychange', onVisibility);
    removeStrip();
  }

  return {
    start,
    stop,
    evaluate,
    store,
    getCurrent: () => current,
    /** Test hook: simulate return from distraction. */
    _signals: { markAway, markBack }
  };
}
