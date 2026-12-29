/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #32-K2g + T150-K1i — gentle Quiet Moments and Apple Focus transition toast.
 * Decoupled through window CustomEvents. Stores nothing and never steals focus.
 */
import slice from '../locales/slices/quiet-moments-and-focus-toast.json' with { type: 'json' };
import quietSlice from '../locales/slices/quiet-moments.json' with { type: 'json' };
import { Z } from './zIndexLayers.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const QUIET_MOMENTS_NUDGE_EVENT = 'focus-tiger:quiet-moments-nudge';
export const APPLE_FOCUS_MODE_EVENT = 'focus-tiger:apple-focus-mode';

const ROOT = 'quiet-moments-and-focus-toast';
const DEFAULT_AUTO_HIDE_MS = 12000;
const FADE_MS = 300;
const MAX_TIMER_MS = 2147483647;

const SLOTS = Object.freeze({
  beforeWork: 'BEFORE_WORK',
  afterMeeting: 'AFTER_MEETING',
  afterLongStretch: 'AFTER_LONG_STRETCH',
  afterWork: 'AFTER_WORK',
  weekendMorning: 'WEEKEND_MORNING',
  beforeSleep: 'BEFORE_SLEEP'
});

/** @param {() => any} fn @param {any} [fallback] @returns {any} */
function safe(fn, fallback = undefined) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** @param {any} value */
function isObj(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** @param {any} value @param {string} key */
function has(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

/** @param {any} value */
function mode(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/** @param {any} value */
function str(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** @param {any} detail @param {number} depth @returns {boolean} */
function detectTransition(detail, depth) {
  if (!isObj(detail) || depth > 3) return false;
  if (detail.changed === false || detail.ok === false || detail.enabled === false) return false;

  /** @type {boolean[]} */
  const checks = [];
  const pairs = [
    ['previousMode', 'mode'],
    ['previousMode', 'currentMode'],
    ['previousMode', 'to'],
    ['from', 'to'],
    ['previous', 'current'],
    ['previous', 'mode'],
    ['fromMode', 'toMode'],
    ['oldMode', 'newMode']
  ];
  const covered = new Set();
  for (const [a, b] of pairs) {
    if (covered.has(a)) continue;
    if (has(detail, a) && has(detail, b)) {
      covered.add(a);
      checks.push(mode(detail[a]) === 'work' && mode(detail[b]) === 'off');
    }
  }
  // A declared source without its destination is malformed unless another pair covers it.
  for (const key of ['previousMode', 'from', 'previous', 'fromMode', 'oldMode']) {
    if (has(detail, key) && !covered.has(key)) return false;
  }

  if (has(detail, 'transition')) {
    const t = detail.transition;
    if (typeof t === 'string') {
      checks.push(/^work\s*(?:->|→)\s*off$/i.test(t.trim()));
    } else if (isObj(t)) {
      checks.push(detectTransition(t, depth + 1));
    } else {
      checks.push(false);
    }
  }

  // focusCompanion.setMode() result: { ok, changed, promptRaised, state }.
  if (has(detail, 'state')) {
    checks.push(detectTransition(detail.state, depth + 1));
  }
  // Renderer runtime event: { snapshot: { state, ... }, change: { mode, changed, ... } }.
  if (has(detail, 'snapshot') || has(detail, 'change')) {
    const change = detail.change;
    const snapshot = detail.snapshot;
    if (change != null && !isObj(change)) return false;
    if (snapshot != null && !isObj(snapshot)) return false;
    let nested = false;
    if (isObj(snapshot) && isObj(snapshot.state)) {
      nested = detectTransition(snapshot.state, depth + 1);
      if (isObj(change)) {
        if (change.changed === false) return false;
        if (has(change, 'mode') && mode(change.mode) !== 'off') return false;
        if (
          (has(change, 'previous') || has(change, 'previousMode') || has(change, 'from') || has(change, 'transition')) &&
          !detectTransition(change, depth + 1)
        ) return false;
      }
    } else if (isObj(change)) {
      nested = detectTransition(change, depth + 1);
    }
    checks.push(nested);
  }

  return checks.length > 0 && checks.every(Boolean);
}

/**
 * True only for a complete Apple Focus work → off transition.
 * @param {unknown} detail
 * @returns {boolean}
 */
export function isAppleFocusWorkToOffTransition(detail) {
  return safe(() => detectTransition(detail, 0), false) === true;
}

/** Respect the companion core's cooldown and dismissed prompts. @param {any} d */
function focusPromptSuppressed(d) {
  if (!isObj(d)) return false;
  const snapshot = isObj(d.snapshot) ? d.snapshot : null;
  const state = isObj(snapshot?.state) ? snapshot.state : isObj(d.state) ? d.state : d;
  const prompts = [d.workToOffPrompt, snapshot?.workToOffPrompt, state.workToOffPrompt];
  if (d.promptRaised === false || d.change?.promptRaised === false) return true;
  if (state.enabled === false) return true;
  for (const p of prompts) {
    if (isObj(p) && (p.suppressedByCooldown === true || p.dismissed === true)) return true;
  }
  return false;
}

/** @param {unknown} locale @returns {'en'|'ja'|'zh'} */
function normalizeLocale(locale) {
  const value = typeof locale === 'string' ? locale.toLowerCase().split(/[-_]/)[0] : '';
  return value === 'ja' || value === 'zh' ? value : 'en';
}

/** @param {any} data @param {string} key @param {string} locale */
function lookup(data, key, locale) {
  return str(data?.[locale]?.[key]) || str(data?.en?.[key]);
}

/**
 * @param {{
 *   onBeginPractice?: (payload: any) => any,
 *   locale?: string,
 *   isPracticeActive?: () => boolean,
 *   autoHideMs?: number,
 *   targetWindow?: any,
 *   targetDocument?: any,
 *   container?: any
 * }} [options]
 */
export function createQuietMomentsAndFocusToastUI(options = {}) {
  let destroyed = false;
  /** @type {any} */
  let win = null;
  /** @type {any} */
  let doc = null;
  /** @type {any} */
  let root = null;
  /** @type {any} */
  let parts = null;
  /** @type {any} */
  let current = null;
  let hideTimer = /** @type {any} */ (null);
  let fadeTimer = /** @type {any} */ (null);
  let generation = 0;
  let escapeAttached = false;
  let locale = /** @type {string} */ ('en');
  let autoHideMs = DEFAULT_AUTO_HIDE_MS;
  /** @type {any} */
  let onBeginPractice = null;
  /** @type {any} */
  let isPracticeActive = null;
  /** @type {any} */
  let container = null;
  /** @type {any} */
  let previousFocus = null;
  /** @type {Array<[any, string, any]>} */
  let cardListeners = [];
  /** @type {Array<[any, string, any]>} */
  let windowListeners = [];
  /** @type {any} */
  let timers = safe(() => globalThis);

  /** @param {string} key */
  const t = (key) => lookup(slice, 'QUIET_MOMENTS_FOCUS_TOAST_' + key, locale);

  /** @param {any} target @param {string} type @param {any} handler @param {Array<[any,string,any]>} list */
  function listen(target, type, handler, list) {
    if (!target || typeof target.addEventListener !== 'function') return false;
    return safe(() => {
      list.push([target, type, handler]);
      target.addEventListener(type, handler);
      return true;
    }, false);
  }

  /** @param {Array<[any,string,any]>} list */
  function unlisten(list) {
    for (const [target, type, handler] of list) {
      safe(() => target.removeEventListener(type, handler));
    }
  }

  function clearTimers() {
    generation += 1;
    const a = hideTimer;
    const b = fadeTimer;
    hideTimer = null;
    fadeTimer = null;
    if (a !== null) safe(() => timers.clearTimeout(a));
    if (b !== null) safe(() => timers.clearTimeout(b));
  }

  function dismiss() {
    try {
      clearTimers();
      if (escapeAttached) {
        escapeAttached = false;
        safe(() => win.removeEventListener('keydown', onKeyDown));
      }
      unlisten(cardListeners);
      cardListeners = [];
      const el = root;
      const focused = previousFocus;
      root = null;
      parts = null;
      current = null;
      previousFocus = null;
      if (el) {
        const hadFocus = safe(() => {
          const active = doc?.activeElement;
          return !!active && (active === el || (typeof el.contains === 'function' && el.contains(active)));
        }, false);
        safe(() => {
          if (typeof el.remove === 'function') el.remove();
          else if (el.parentNode) el.parentNode.removeChild(el);
        });
        // Failure in remove() still gets a fallback attempt.
        safe(() => {
          if (el.parentNode && typeof el.parentNode.removeChild === 'function') el.parentNode.removeChild(el);
        });
        if (hadFocus && focused && focused !== el) {
          safe(() => {
            if (focused.isConnected !== false && typeof focused.focus === 'function') {
              focused.focus({ preventScroll: true });
            }
          });
        }
      }
    } catch {
      // Silent degradation.
    }
  }

  /** @param {any} event */
  function onKeyDown(event) {
    safe(() => {
      if (!root || destroyed) return;
      if (event?.key === 'Escape' || event?.key === 'Esc') dismiss();
    });
  }

  /** @param {any} detail */
  function practiceIsActive(detail) {
    try {
      if (isPracticeActive && isPracticeActive()) return true;
      if (doc?.body?.dataset?.practiceActive === 'true') return true;
      if (doc?.body?.classList?.contains?.('focusing')) return true;
      if (typeof win?.__focusSession?.isRunning === 'function' && win.__focusSession.isRunning() === true) return true;
      if (isObj(detail)) {
        if (detail.practiceActive === true) return true;
        for (const nested of [detail.trigger, detail.result, detail.snapshot, detail.change]) {
          if (isObj(nested) && nested.practiceActive === true) return true;
        }
      }
      return false;
    } catch {
      // If the practice state cannot be determined, stay quiet.
      return true;
    }
  }

  /** @param {any} value */
  function customText(value) {
    if (typeof value === 'string') return value.trim();
    if (isObj(value)) return str(value[locale]) || str(value.en);
    return '';
  }

  function render() {
    if (!root || !parts || !current) return;
    const d = current.detail;
    const trigger = isObj(d.trigger) ? d.trigger : isObj(d.result?.trigger) ? d.result.trigger : d;
    /** @param {string} key */
    const field = (key) => {
      const top = customText(d[key]);
      return top || (trigger !== d ? customText(trigger[key]) : '');
    };

    let title = '';
    let body = '';
    if (current.source === 'apple-focus') {
      title = t('FOCUS_TITLE');
      body = t('FOCUS_BODY');
    } else {
      const id = current.slotId;
      const slot = id && has(SLOTS, id) ? /** @type {any} */ (SLOTS)[id] : '';
      const slotName = field('slotLabel') || (slot ? lookup(quietSlice, 'QUIET_MOMENTS_' + slot + '_NAME', locale) : '');
      title = field('title') || slotName || t('QUIET_TITLE');
      body =
        field('body') ||
        field('message') ||
        (slot ? lookup(quietSlice, 'QUIET_MOMENTS_' + slot + '_PROMPT', locale) : '') ||
        t('QUIET_BODY');
      if (current.minutes !== null) {
        body += ' ' + t('DURATION').replace('{minutes}', String(current.minutes));
      }
    }
    root.setAttribute('lang', locale);
    root.setAttribute('aria-label', t('CARD_LABEL'));
    root.setAttribute('data-source', current.source);
    parts.title.textContent = title;
    parts.body.textContent = body;
    parts.begin.textContent = t('BEGIN');
    parts.later.textContent = t('LATER');
    parts.close.setAttribute('aria-label', t('CLOSE'));
  }

  /** @param {string} tag @param {Record<string, any>} [styles] */
  function make(tag, styles = {}) {
    const el = doc.createElement(tag);
    safe(() => Object.assign(el.style, styles));
    return el;
  }

  /** @param {any} button @param {boolean} primary */
  function styleButton(button, primary) {
    const apply = (/** @type {boolean} */ hover) => safe(() => {
      button.style.background = primary
        ? (hover ? PRIMARY_BTN_BG_HOVER : PRIMARY_BTN_BG)
        : (hover ? SECONDARY_BTN_BG_HOVER : SECONDARY_BTN_BG);
    });
    safe(() => {
      button.setAttribute('type', 'button');
      button.setAttribute('data-variant', primary ? 'primary' : 'secondary');
      Object.assign(button.style, {
        minHeight: '34px',
        padding: '6px 14px',
        borderRadius: '999px',
        border: '1px solid ' + (primary ? PRIMARY_BTN_BORDER : SECONDARY_BTN_BORDER),
        color: primary ? PRIMARY_BTN_TEXT : SECONDARY_BTN_TEXT,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        font: 'inherit',
        fontWeight: '500',
        cursor: 'pointer',
        maxWidth: '100%',
        whiteSpace: 'normal',
        lineHeight: '1.4'
      });
      apply(false);
    });
    listen(button, 'pointerenter', () => apply(true), cardListeners);
    listen(button, 'pointerleave', () => apply(false), cardListeners);
  }

  function begin() {
    try {
      if (destroyed || !root || !current) return;
      const c = current;
      const interruptedByPractice = practiceIsActive(c.detail);
      dismiss();
      if (interruptedByPractice || typeof onBeginPractice !== 'function') return;
      const payload = {
        source: c.source,
        event: c.source === 'apple-focus' ? APPLE_FOCUS_MODE_EVENT : QUIET_MOMENTS_NUDGE_EVENT,
        detail: c.detail,
        slotId: c.slotId,
        minutes: c.minutes
      };
      try {
        const result = onBeginPractice(payload);
        safe(() => {
          if (result && typeof result.then === 'function') {
            Promise.resolve(result).catch(() => {});
          }
        });
      } catch {
        // The reminder is already dismissed.
      }
    } catch {
      // Silent degradation.
    }
  }

  function build() {
    const el = make('div', {
      position: 'fixed',
      right: '16px',
      bottom: '16px',
      width: 'min(360px, calc(100vw - 32px))',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: 'calc(100vh - 32px)',
      overflowY: 'auto',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
      padding: '16px 18px',
      borderRadius: '16px',
      background: 'rgba(255, 252, 245, 0.92)',
      border: '1px solid rgba(180, 152, 108, 0.34)',
      boxShadow: '0 12px 32px rgba(120, 94, 52, 0.16)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      color: '#3a2f24',
      fontFamily: 'inherit',
      fontSize: '13px',
      lineHeight: '1.55',
      wordBreak: 'normal',
      lineBreak: 'strict',
      overflowWrap: 'break-word',
      opacity: '1',
      transition: 'opacity ' + FADE_MS + 'ms ease',
      zIndex: String(Z.TOAST)
    });
    root = el;
    el.className = ROOT;
    el.setAttribute('data-testid', ROOT);
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');

    const header = make('div', {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: '10px'
    });
    const title = make('div', { flex: '1 1 auto', minWidth: '0', fontSize: '15px', fontWeight: '600' });
    title.setAttribute('data-testid', ROOT + '-title');
    const close = make('button');
    close.textContent = '×';
    close.setAttribute('data-testid', ROOT + '-close');
    styleButton(close, false);
    safe(() => Object.assign(close.style, {
      flex: '0 0 auto',
      minHeight: '28px',
      width: '28px',
      padding: '0',
      fontSize: '16px',
      lineHeight: '26px'
    }));
    const body = make('div', { color: '#5c4a38', overflowWrap: 'break-word', wordBreak: 'normal' });
    body.setAttribute('data-testid', ROOT + '-body');
    const actions = make('div', { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '2px' });
    const beginButton = make('button');
    beginButton.setAttribute('data-testid', ROOT + '-begin');
    styleButton(beginButton, true);
    const later = make('button');
    later.setAttribute('data-testid', ROOT + '-later');
    styleButton(later, false);

    listen(beginButton, 'click', begin, cardListeners);
    listen(later, 'click', () => dismiss(), cardListeners);
    listen(close, 'click', () => dismiss(), cardListeners);
    for (const button of [beginButton, later, close]) {
      listen(button, 'focus', () => safe(() => {
        button.style.outline = '2px solid rgb(165, 130, 46)';
        button.style.outlineOffset = '2px';
      }), cardListeners);
      listen(button, 'blur', () => safe(() => {
        button.style.outline = '';
      }), cardListeners);
    }

    header.appendChild(title);
    header.appendChild(close);
    actions.appendChild(beginButton);
    actions.appendChild(later);
    el.appendChild(header);
    el.appendChild(body);
    el.appendChild(actions);
    parts = { title, body, begin: beginButton, later, close };
    previousFocus = safe(() => doc.activeElement || null, null);
  }

  function schedule() {
    clearTimers();
    const token = generation;
    safe(() => {
      hideTimer = timers.setTimeout(() => {
        try {
          if (destroyed || token !== generation || !root) return;
          hideTimer = null;
          const reduced = safe(() => win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true, false);
          if (reduced) {
            dismiss();
            return;
          }
          safe(() => {
            root.style.opacity = '0';
            root.style.pointerEvents = 'none';
          });
          try {
            fadeTimer = timers.setTimeout(() => {
              safe(() => {
                if (destroyed || token !== generation) return;
                fadeTimer = null;
                dismiss();
              });
            }, FADE_MS);
          } catch {
            dismiss();
          }
        } catch {
          dismiss();
        }
      }, autoHideMs);
    });
  }

  /** @param {'quiet-moments'|'apple-focus'} source @param {any} raw */
  function present(source, raw) {
    try {
      if (destroyed || !doc || !win) return false;
      if (source === 'apple-focus') {
        if (!isAppleFocusWorkToOffTransition(raw) || focusPromptSuppressed(raw)) return false;
      }
      const detail = isObj(raw) ? raw : {};
      if (practiceIsActive(detail)) {
        // Do not leave an existing reminder over a practice that has started.
        if (root) dismiss();
        return false;
      }

      const trigger = isObj(detail.trigger)
        ? detail.trigger
        : isObj(detail.result?.trigger) ? detail.result.trigger : detail;
      let slotId = '';
      for (const candidate of [detail.slotId, detail.momentId, trigger.slotId, trigger.momentId]) {
        if (str(candidate)) {
          slotId = str(candidate);
          break;
        }
      }
      let minutes = null;
      for (const candidate of [detail.minutes, trigger.minutes]) {
        if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
          minutes = candidate;
          break;
        }
      }

      clearTimers();
      current = { source, detail, slotId, minutes };
      const host = container || doc.body;
      if (!host) {
        dismiss();
        return false;
      }
      if (root && !root.parentNode) dismiss();
      if (!root) build();
      current = { source, detail, slotId, minutes };
      root.style.opacity = '1';
      root.style.pointerEvents = '';
      render();
      if (!root.parentNode) host.appendChild(root);

      if (!escapeAttached) {
        win.addEventListener('keydown', onKeyDown);
        escapeAttached = true;
      }
      schedule();
      return true;
    } catch {
      dismiss();
      return false;
    }
  }

  /**
   * Show manually. Defaults to a Quiet Moments reminder.
   * @param {any} [detail]
   * @param {'quiet-moments'|'apple-focus'|string} [kind]
   */
  function show(detail = {}, kind) {
    try {
      if (typeof detail === 'string' && (detail === 'apple-focus' || detail === APPLE_FOCUS_MODE_EVENT || detail === 'quiet-moments' || detail === QUIET_MOMENTS_NUDGE_EVENT)) {
        const actualKind = detail;
        detail = kind;
        kind = actualKind;
      }
      let source = /** @type {'quiet-moments'|'apple-focus'} */ ('quiet-moments');
      const marker = kind || (isObj(detail) ? (detail.kind || detail.source || detail.type) : '');
      if (marker === 'apple-focus' || marker === APPLE_FOCUS_MODE_EVENT || marker === 'appleFocus') {
        source = 'apple-focus';
      } else if (!kind && isAppleFocusWorkToOffTransition(detail)) {
        source = 'apple-focus';
      }
      return present(source, detail);
    } catch {
      return false;
    }
  }

  safe(() => {
    const opts = isObj(options) ? options : {};
    onBeginPractice = opts.onBeginPractice;
    isPracticeActive = typeof opts.isPracticeActive === 'function' ? opts.isPracticeActive : null;
    container = opts.container || null;
    win = opts.targetWindow !== undefined
      ? opts.targetWindow
      : safe(() => container?.ownerDocument?.defaultView || opts.targetDocument?.defaultView || globalThis.window, null);
    doc = opts.targetDocument !== undefined
      ? opts.targetDocument
      : safe(() => container?.ownerDocument || win?.document || (opts.targetWindow === undefined ? globalThis.document : null), null);
    locale = normalizeLocale(opts.locale ?? safe(() => doc?.documentElement?.lang, 'en'));
    if (typeof opts.autoHideMs === 'number' && Number.isFinite(opts.autoHideMs) && opts.autoHideMs > 0) {
      autoHideMs = Math.min(opts.autoHideMs, MAX_TIMER_MS);
    }
    // Use the injected window's clock when it provides one; otherwise Node/global timers.
    if (opts.targetWindow && safe(() => typeof opts.targetWindow.setTimeout === 'function' && typeof opts.targetWindow.clearTimeout === 'function', false)) {
      timers = {
        setTimeout: (/** @type {any} */ fn, /** @type {number} */ ms) => opts.targetWindow.setTimeout(fn, ms),
        clearTimeout: (/** @type {any} */ id) => opts.targetWindow.clearTimeout(id)
      };
    }
    if (!win || !doc || typeof doc.createElement !== 'function') return;
    listen(win, QUIET_MOMENTS_NUDGE_EVENT, (/** @type {any} */ e) => {
      safe(() => present('quiet-moments', e?.detail));
    }, windowListeners);
    listen(win, APPLE_FOCUS_MODE_EVENT, (/** @type {any} */ e) => {
      safe(() => present('apple-focus', e?.detail));
    }, windowListeners);
  });

  return {
    /** @type {typeof show} */
    show,
    dismiss,
    /** @param {string} next */
    setLocale(next) {
      try {
        if (destroyed || typeof next !== 'string' || !next.trim()) return;
        locale = normalizeLocale(next);
        if (root) render();
      } catch {
        // Silent degradation.
      }
    },
    // Local visibility query for a non-modal, ephemeral toast; it does not occupy an overlay slot.
    isVisible: () => safe(() => !destroyed && !!root, false),
    destroy() {
      try {
        if (destroyed) return;
        destroyed = true;
        unlisten(windowListeners);
        windowListeners = [];
        dismiss();
      } catch {
        // Silent degradation.
      }
    }
  };
}
