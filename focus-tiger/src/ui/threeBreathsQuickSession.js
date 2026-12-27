/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T132 · Three Breaths quick session (renderer).
 *
 * A global hotkey or the menu bar tray entry asks for three quiet breaths
 * (~27 s). The home chrome recedes into the #2732 clear-screen state
 * (body.ft-home-idle-receded) and a minimal breathing cue counts 1/3 → 3/3.
 * Esc or a gentle click leaves early. After the third breath the overlay
 * closes, the previous recede state is restored and, on desktop, focus is
 * quietly handed back to the previous app. Nothing is shown afterwards.
 */

import { HOME_IDLE_RECEDE_BODY_CLASS } from './homeLayoutV2IdleRecede.js';
import { getLocale } from '../locales/i18n.js';
import { Z } from './zIndexLayers.js';
import slice from '../locales/slices/t132-three-breaths-global-hotkey.json' with { type: 'json' };

export const THREE_BREATHS_COUNT = 3;
export const THREE_BREATHS_INHALE_MS = 4000;
export const THREE_BREATHS_EXHALE_MS = 5000;
export const THREE_BREATHS_ONE_BREATH_MS =
  THREE_BREATHS_INHALE_MS + THREE_BREATHS_EXHALE_MS;
export const THREE_BREATHS_TOTAL_MS =
  THREE_BREATHS_COUNT * THREE_BREATHS_ONE_BREATH_MS;
export const THREE_BREATHS_ACTIVE_BODY_CLASS = 'ft-three-breaths-active';
export const THREE_BREATHS_REDUCED_MOTION_MQ = '(prefers-reduced-motion: reduce)';
export const THREE_BREATHS_ROOT_ID = 'ft-three-breaths-session';
const STYLE_ID = 'ft-three-breaths-session-styles-v1';

const CHROME_SELECTORS = [
  '#ft-home-v2-left',
  '#ft-home-v2-right',
  '#ft-home-v2-journey',
  '#ft-home-v2-skeleton-journey-ghost',
  '#ft-home-v2-skeleton-topbar',
  '[data-testid="ft-home-v2-skeleton-topbar"]',
  '[data-testid="home-v2-topbar"]',
  '.ft-home-v2-topbar',
  '.ft-wide-more',
  '.ft-wide-more-wrap',
  '.ambient-soundscape__fab',
  '.ambient-sound-fab',
  '#in-app-reminder-banner',
  '.in-app-reminder-banner',
  '.home-yin-greeting-banner',
  '.onboarding-hint-bubble',
  '.onboarding-hint-chip',
  '#ft-wide-home-ctas',
  '#ft-home-begin-practice',
  '.ft-home-v2-center-stage__dock',
  '[data-testid="home-v2-bottom-dock"]',
  '#ft-home-v2-center-stage'
];

function chromeRule(suffix = '') {
  const active = `body.ft-home-layout-v2.${THREE_BREATHS_ACTIVE_BODY_CLASS}`;
  return CHROME_SELECTORS.map((sel) => `${active} ${sel}${suffix}`).join(',\n');
}

export const THREE_BREATHS_STYLE_TEXT = `
${chromeRule()},
${chromeRule(':hover')},
${chromeRule(':focus-within')} {
  opacity: 0 !important;
  transition: opacity 850ms ease-out;
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
${chromeRule()},
${chromeRule(':hover')},
${chromeRule(':focus-within')} {
    transition: none;
  }
}
#${THREE_BREATHS_ROOT_ID} {
  position: fixed;
  inset: 0;
  z-index: ${Z.LOADING};
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding-bottom: 9vh;
  gap: 14px;
  background: transparent;
  cursor: default;
  outline: none;
  -webkit-user-select: none;
  user-select: none;
  animation: ft-three-breaths-fade-in 600ms ease-out both;
}
#${THREE_BREATHS_ROOT_ID} .ft-three-breaths__orb {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 252, 245, 0.55) 0%, rgba(255, 252, 245, 0.18) 70%, rgba(255, 252, 245, 0) 100%);
  box-shadow: 0 0 28px rgba(255, 252, 245, 0.28);
  transform: scale(0.72);
  transition: transform ${THREE_BREATHS_INHALE_MS}ms ease-in-out;
}
#${THREE_BREATHS_ROOT_ID}[data-phase="inhale"] .ft-three-breaths__orb {
  transform: scale(1.12);
  transition-duration: ${THREE_BREATHS_INHALE_MS}ms;
}
#${THREE_BREATHS_ROOT_ID}[data-phase="exhale"] .ft-three-breaths__orb {
  transform: scale(0.72);
  transition-duration: ${THREE_BREATHS_EXHALE_MS}ms;
}
#${THREE_BREATHS_ROOT_ID} .ft-three-breaths__phase,
#${THREE_BREATHS_ROOT_ID} .ft-three-breaths__count,
#${THREE_BREATHS_ROOT_ID} .ft-three-breaths__hint {
  margin: 0;
  color: rgba(255, 252, 245, 0.86);
  text-shadow: 0 1px 6px rgba(40, 32, 24, 0.35);
  font-weight: 400;
  letter-spacing: 0.04em;
}
#${THREE_BREATHS_ROOT_ID} .ft-three-breaths__phase { font-size: 18px; }
#${THREE_BREATHS_ROOT_ID} .ft-three-breaths__count { font-size: 13px; opacity: 0.78; }
#${THREE_BREATHS_ROOT_ID} .ft-three-breaths__hint { font-size: 12px; opacity: 0.6; }
@keyframes ft-three-breaths-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  #${THREE_BREATHS_ROOT_ID} { animation: none; }
  #${THREE_BREATHS_ROOT_ID} .ft-three-breaths__orb,
  #${THREE_BREATHS_ROOT_ID}[data-phase="inhale"] .ft-three-breaths__orb,
  #${THREE_BREATHS_ROOT_ID}[data-phase="exhale"] .ft-three-breaths__orb {
    transform: none;
    transition: opacity 900ms ease-in-out;
  }
  #${THREE_BREATHS_ROOT_ID}[data-phase="inhale"] .ft-three-breaths__orb { opacity: 1; }
  #${THREE_BREATHS_ROOT_ID}[data-phase="exhale"] .ft-three-breaths__orb { opacity: 0.55; }
}
`;

/**
 * @param {string} key
 * @param {string} [locale]
 * @returns {string}
 */
export function threeBreathsText(key, locale = getLocale()) {
  const tag = String(locale || 'en').toLowerCase();
  const lang = tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
  const table = slice[lang] || slice.en;
  return table[key] ?? slice.en[key] ?? '';
}

/**
 * @param {object} [options]
 */
export function createThreeBreathsQuickSession(options = {}) {
  const win = options.win ?? (typeof window !== 'undefined' ? window : null);
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
  const setTimer = options.setTimeout ?? globalThis.setTimeout.bind(globalThis);
  const clearTimer = options.clearTimeout ?? globalThis.clearTimeout.bind(globalThis);
  const MutationObs =
    options.MutationObserver ??
    (typeof MutationObserver !== 'undefined' ? MutationObserver : null);
  const getShell =
    options.getDesktopShell ??
    (() => {
      try {
        return win?.desktopShell ?? globalThis.desktopShell ?? null;
      } catch {
        return null;
      }
    });
  const localeOf = options.getLocale ?? (() => getLocale());

  let active = false;
  let destroyed = false;
  let breath = 0;
  let phase = 'idle';
  /** @type {any[]} */
  let timers = [];
  let wasReceded = false;
  /** @type {any} */
  let root = null;
  /** @type {any} */
  let observer = null;
  let completions = 0;
  let focusReturns = 0;

  function reducedMotion() {
    try {
      const mm =
        options.matchMedia ??
        (win && typeof win.matchMedia === 'function' ? (q) => win.matchMedia(q) : null);
      return Boolean(mm && mm(THREE_BREATHS_REDUCED_MOTION_MQ)?.matches);
    } catch {
      return false;
    }
  }

  function clearTimers() {
    for (const id of timers) clearTimer(id);
    timers = [];
  }

  function ensureStyles() {
    if (!doc?.head && !doc?.body) return;
    if (doc.getElementById?.(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = THREE_BREATHS_STYLE_TEXT;
    (doc.head || doc.body).appendChild(style);
  }

  function holdRecede() {
    const body = doc?.body;
    if (!body?.classList) return;
    if (!body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS)) {
      body.classList.add(HOME_IDLE_RECEDE_BODY_CLASS);
    }
  }

  function buildOverlay() {
    const el = doc.createElement('div');
    el.id = THREE_BREATHS_ROOT_ID;
    el.className = 'ft-three-breaths';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'false');
    el.setAttribute('aria-label', threeBreathsText('THREE_BREATHS_TITLE', localeOf()));
    el.tabIndex = -1;
    el.dataset.testid = 'three-breaths-session';

    const orb = doc.createElement('div');
    orb.className = 'ft-three-breaths__orb';
    orb.setAttribute('aria-hidden', 'true');
    const phaseEl = doc.createElement('p');
    phaseEl.className = 'ft-three-breaths__phase';
    phaseEl.dataset.testid = 'three-breaths-phase';
    phaseEl.setAttribute('aria-live', 'polite');
    const countEl = doc.createElement('p');
    countEl.className = 'ft-three-breaths__count';
    countEl.dataset.testid = 'three-breaths-count';
    const hintEl = doc.createElement('p');
    hintEl.className = 'ft-three-breaths__hint';
    hintEl.dataset.testid = 'three-breaths-hint';
    hintEl.textContent = threeBreathsText('THREE_BREATHS_EXIT_HINT', localeOf());
    el.appendChild(orb);
    el.appendChild(phaseEl);
    el.appendChild(countEl);
    el.appendChild(hintEl);
    el._phaseEl = phaseEl;
    el._countEl = countEl;
    return el;
  }

  function render() {
    if (!root) return;
    root.dataset.phase = phase;
    root.dataset.breath = String(breath);
    root.dataset.reducedMotion = reducedMotion() ? 'true' : 'false';
    if (root._phaseEl) {
      root._phaseEl.textContent = threeBreathsText(
        phase === 'exhale' ? 'THREE_BREATHS_EXHALE' : 'THREE_BREATHS_INHALE',
        localeOf()
      );
    }
    if (root._countEl) {
      root._countEl.textContent = threeBreathsText('THREE_BREATHS_COUNT', localeOf()).replace(
        '{n}',
        String(breath)
      );
    }
  }

  function onKeyDown(ev) {
    if (!active) return;
    if (ev?.key === 'Escape' || ev?.key === 'Esc') {
      ev.preventDefault?.();
      ev.stopPropagation?.();
      exit('escape');
    }
  }

  function onPointerDown(ev) {
    if (!active) return;
    if (root && (ev?.target === root || root.contains?.(ev?.target))) {
      exit('tap');
    }
  }

  function scheduleBreaths() {
    for (let i = 0; i < THREE_BREATHS_COUNT; i += 1) {
      const startAt = i * THREE_BREATHS_ONE_BREATH_MS;
      const n = i + 1;
      const begin = () => {
        if (!active) return;
        breath = n;
        phase = 'inhale';
        render();
      };
      const exhale = () => {
        if (!active) return;
        phase = 'exhale';
        render();
      };
      if (startAt === 0) begin();
      else timers.push(setTimer(begin, startAt));
      timers.push(setTimer(exhale, startAt + THREE_BREATHS_INHALE_MS));
    }
    timers.push(setTimer(() => complete(), THREE_BREATHS_TOTAL_MS));
  }

  function teardown() {
    active = false;
    clearTimers();
    doc?.removeEventListener?.('keydown', onKeyDown, true);
    root?.removeEventListener?.('pointerdown', onPointerDown);
    observer?.disconnect?.();
    observer = null;
    root?.remove?.();
    root = null;
    const body = doc?.body;
    if (body?.classList) {
      body.classList.remove(THREE_BREATHS_ACTIVE_BODY_CLASS);
      if (!wasReceded) body.classList.remove(HOME_IDLE_RECEDE_BODY_CLASS);
    }
    phase = 'idle';
  }

  async function returnFocus() {
    const shell = getShell();
    if (!shell || typeof shell.yieldFocusAfterThreeBreaths !== 'function') {
      return { ok: false, mode: 'noop' };
    }
    try {
      const result = await shell.yieldFocusAfterThreeBreaths();
      focusReturns += 1;
      return result ?? { ok: true };
    } catch {
      return { ok: false, mode: 'error' };
    }
  }

  function complete() {
    if (!active) return;
    teardown();
    completions += 1;
    void returnFocus();
  }

  /**
   * @param {'escape' | 'tap' | 'api' | 'destroy'} [reason]
   */
  function exit(reason = 'api') {
    if (!active) return false;
    teardown();
    // Early exit never returns focus away and never shows a modal.
    return reason !== undefined;
  }

  /**
   * @returns {boolean} true when a new session started
   */
  function start() {
    if (destroyed || active || !doc?.body) return false;
    active = true;
    breath = 0;
    wasReceded = Boolean(doc.body.classList?.contains(HOME_IDLE_RECEDE_BODY_CLASS));
    ensureStyles();
    doc.body.classList?.add(THREE_BREATHS_ACTIVE_BODY_CLASS);
    holdRecede();
    if (MutationObs) {
      observer = new MutationObs(() => {
        if (active) holdRecede();
      });
      observer.observe(doc.body, { attributes: true, attributeFilter: ['class'] });
    }
    root = buildOverlay();
    doc.body.appendChild(root);
    doc.addEventListener?.('keydown', onKeyDown, true);
    root.addEventListener?.('pointerdown', onPointerDown);
    try {
      root.focus?.({ preventScroll: true });
    } catch {
      /* ignore */
    }
    scheduleBreaths();
    return true;
  }

  function destroy() {
    if (active) exit('destroy');
    destroyed = true;
    clearTimers();
  }

  return {
    start,
    exit,
    destroy,
    isActive: () => active,
    getBreath: () => breath,
    getPhase: () => phase,
    getRoot: () => root,
    stats: () => ({ completions, focusReturns })
  };
}

/**
 * Subscribe to the desktop trigger (global hotkey / tray). No-op on web.
 *
 * @param {ReturnType<typeof createThreeBreathsQuickSession>} session
 * @param {object} [globalObj]
 * @returns {() => void}
 */
export function attachThreeBreathsDesktopTrigger(session, globalObj = globalThis) {
  let shell = null;
  try {
    shell = globalObj?.desktopShell ?? null;
  } catch {
    shell = null;
  }
  if (!shell || typeof shell.onThreeBreathsTrigger !== 'function') return () => {};
  try {
    const off = shell.onThreeBreathsTrigger(() => {
      session.start();
    });
    return typeof off === 'function' ? off : () => {};
  } catch {
    return () => {};
  }
}
