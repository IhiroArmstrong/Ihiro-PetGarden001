/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T162-K2 · Warm-gold 3-second soft pulse highlight for confirm-guided
 * sensitive maintenance targets (backup, restore, sign-out, subscription).
 *
 * Strictly NEVER auto-clicks the target button. Dispatches
 * `samatia:voice-os-event` with `{ type: 'maintenance-completed' }` only
 * after the user actually clicks the highlighted button.
 */

export const VOICE_OS_EVENT_NAME = 'samatia:voice-os-event';
export const VOICE_OS_CONFIRM_HIGHLIGHT_CLASS = 'ft-voice-os-confirm-highlight';
export const VOICE_OS_CONFIRM_HIGHLIGHT_DURATION_MS = 3000;

/** @type {{ cancel: () => void } | null} */
let activeHighlightHandle = null;

/**
 * Dispatch a normalized Voice OS status event on `window`.
 *
 * @param {{
 *   type: 'understood' | 'executed' | 'confirm-guided' | 'maintenance-completed' | 'help-answered' | 'error',
 *   [key: string]: unknown
 * }} detail
 * @param {Window | typeof globalThis | null | undefined} [win]
 * @returns {boolean}
 */
export function dispatchVoiceOsEvent(detail, win = globalThis.window) {
  if (!win || typeof win.dispatchEvent !== 'function') return false;
  try {
    const EventCtor =
      typeof win.CustomEvent === 'function'
        ? win.CustomEvent
        : typeof globalThis.CustomEvent === 'function'
          ? globalThis.CustomEvent
          : null;
    if (!EventCtor) return false;
    win.dispatchEvent(new EventCtor(VOICE_OS_EVENT_NAME, { detail }));
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {HTMLElement | string | null | undefined} targetOrSelector
 * @param {Document | null | undefined} doc
 * @returns {HTMLElement | null}
 */
function resolveTargetElement(targetOrSelector, doc) {
  if (!targetOrSelector) return null;
  if (typeof targetOrSelector === 'object' && targetOrSelector.classList) {
    return /** @type {HTMLElement} */ (targetOrSelector);
  }
  if (typeof targetOrSelector !== 'string' || !doc || typeof doc.querySelector !== 'function') {
    return null;
  }
  const trimmed = targetOrSelector.trim();
  if (!trimmed) return null;
  try {
    const direct = doc.querySelector(trimmed);
    if (direct) return /** @type {HTMLElement} */ (direct);
  } catch {
    // Fall through to data-testid lookup if caller passed a bare testid.
  }
  if (!/[\[\]#.:\s>]/.test(trimmed)) {
    try {
      const byTestId = doc.querySelector(`[data-testid="${trimmed}"]`);
      if (byTestId) return /** @type {HTMLElement} */ (byTestId);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Reveal a confirm-guided target that sits inside a collapsed section
 * (e.g. the "Export data" card in Backup & restore, whose body is
 * `hidden` behind a header button with `aria-expanded="false"`).
 *
 * Walks ancestors from the target outward and, for each collapsed one:
 *  - opens a closed `<details>`;
 *  - clicks the section's own disclosure toggle (`[aria-expanded="false"]`
 *    inside the same card, or the button whose `aria-controls` points at the
 *    collapsed container) so the owning component updates its internal state;
 *  - only if no toggle exists, un-hides a `hidden` container directly.
 *
 * NEVER clicks the target element itself.
 *
 * @param {HTMLElement | null | undefined} el
 * @returns {number} number of collapsed ancestors expanded
 */
export function expandCollapsedAncestors(el) {
  if (!el || typeof el !== 'object') return 0;
  let expanded = 0;
  const clickToggle = (toggle) => {
    if (!toggle || toggle === el || typeof toggle.click !== 'function') return false;
    if (typeof toggle.contains === 'function' && toggle.contains(el)) return false;
    try {
      toggle.click();
      return true;
    } catch {
      return false;
    }
  };
  const findToggle = (container) => {
    const doc = container.ownerDocument || null;
    const id = container.id;
    if (id && doc && typeof doc.querySelector === 'function' && /^[\w-]+$/.test(id)) {
      try {
        const byControls = doc.querySelector('[aria-controls="' + id + '"][aria-expanded="false"]');
        if (byControls && byControls !== el) return byControls;
      } catch {
        /* ignore */
      }
    }
    // Header toggle living in the same card as the collapsed body.
    let scope = container.parentElement;
    for (let depth = 0; scope && depth < 2; depth += 1) {
      if (typeof scope.querySelector === 'function') {
        try {
          const toggle = scope.querySelector('[aria-expanded="false"]');
          if (toggle && toggle !== el && !(typeof toggle.contains === 'function' && toggle.contains(el))) {
            return toggle;
          }
        } catch {
          /* ignore */
        }
      }
      scope = scope.parentElement;
    }
    return null;
  };

  let node = el.parentElement;
  let guard = 0;
  while (node && guard < 40) {
    guard += 1;
    const tag = String(node.tagName || '').toUpperCase();
    if (tag === 'DETAILS' && node.open === false) {
      node.open = true;
      expanded += 1;
    }
    const isHidden = node.hidden === true || node.getAttribute?.('hidden') != null;
    const collapsedClass = Boolean(node.classList?.contains?.('is-collapsed'));
    const selfCollapsed = node.getAttribute?.('aria-expanded') === 'false' && tag !== 'BUTTON';
    if (isHidden || collapsedClass || selfCollapsed) {
      const toggle = findToggle(node);
      if (toggle && clickToggle(toggle)) {
        expanded += 1;
      } else if (isHidden) {
        node.hidden = false;
        expanded += 1;
      }
      if (collapsedClass) node.classList?.remove?.('is-collapsed');
    }
    if (tag === 'BODY' || tag === 'HTML') break;
    node = node.parentElement;
  }
  return expanded;
}

/**
 * Cancel any currently active confirm-guided highlight.
 */
export function clearVoiceOsConfirmHighlight() {
  if (activeHighlightHandle) {
    const handle = activeHighlightHandle;
    activeHighlightHandle = null;
    handle.cancel();
  }
}

/**
 * Highlight a sensitive maintenance button with a 3-second warm-gold pulse.
 * Never clicks the target; listens once for a real user click to emit
 * `maintenance-completed`.
 *
 * @param {HTMLElement | string | null | undefined} targetOrSelector
 * @param {{
 *   durationMs?: number,
 *   actionId?: string,
 *   command?: string,
 *   label?: string,
 *   doc?: Document | null,
 *   win?: Window | typeof globalThis | null,
 *   retryMs?: number,
 *   maxRetries?: number,
 *   completionWindowMs?: number,
 *   onCompleted?: (el: HTMLElement) => void
 * }} [options]
 * @returns {{ cancel: () => void, getTarget: () => HTMLElement | null }}
 */
export function highlightVoiceOsConfirmTarget(targetOrSelector, options = {}) {
  clearVoiceOsConfirmHighlight();

  const durationMs =
    typeof options.durationMs === 'number' && options.durationMs >= 0
      ? options.durationMs
      : VOICE_OS_CONFIRM_HIGHLIGHT_DURATION_MS;
  const retryMs =
    typeof options.retryMs === 'number' && options.retryMs >= 0 ? options.retryMs : 120;
  const maxRetries =
    typeof options.maxRetries === 'number' && options.maxRetries >= 0 ? options.maxRetries : 8;
  const completionWindowMs =
    typeof options.completionWindowMs === 'number' && options.completionWindowMs >= durationMs
      ? options.completionWindowMs
      : Math.max(durationMs, 60000);
  const doc = options.doc ?? globalThis.document ?? null;
  const win = options.win ?? globalThis.window ?? null;

  let cancelled = false;
  /** @type {HTMLElement | null} */
  let boundEl = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let retryTimer = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let visualTimer = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let completionTimer = null;
  let attempts = 0;

  const removeVisual = () => {
    if (visualTimer !== null) {
      clearTimeout(visualTimer);
      visualTimer = null;
    }
    if (!boundEl) return;
    boundEl.classList?.remove?.(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS);
    if (boundEl.dataset) {
      delete boundEl.dataset.voiceOsConfirmHighlight;
    }
  };

  const cleanupClickListener = () => {
    if (completionTimer !== null) {
      clearTimeout(completionTimer);
      completionTimer = null;
    }
    if (boundEl && typeof boundEl.removeEventListener === 'function') {
      boundEl.removeEventListener('click', onUserClick);
    }
  };

  const onUserClick = () => {
    if (cancelled || !boundEl) return;
    const target = boundEl;
    removeVisual();
    cleanupClickListener();
    if (activeHighlightHandle === handle) activeHighlightHandle = null;
    const resolvedCommandId = String(options.commandId || options.command || options.actionId || '');
    dispatchVoiceOsEvent(
      {
        type: 'maintenance-completed',
        commandId: resolvedCommandId,
        actionId: String(options.actionId || resolvedCommandId),
        command: String(options.command || resolvedCommandId),
        label: String(options.label || ''),
        targetSelector:
          typeof targetOrSelector === 'string'
            ? targetOrSelector
            : String(target.dataset?.testid || '')
      },
      win
    );
    options.onCompleted?.(target);
  };

  const applyToElement = (el) => {
    boundEl = el;
    try {
      expandCollapsedAncestors(el);
    } catch {
      // Never let a disclosure failure block the highlight.
    }
    el.classList?.add?.(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS);
    if (el.dataset) {
      el.dataset.voiceOsConfirmHighlight = 'true';
    }
    if (typeof el.scrollIntoView === 'function') {
      const reduced =
        typeof win?.matchMedia === 'function' &&
        Boolean(win.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
      try {
        el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
      } catch {
        // Ignore non-standard scrollIntoView implementations.
      }
    }
    el.addEventListener?.('click', onUserClick);

    visualTimer = setTimeout(() => {
      visualTimer = null;
      removeVisual();
    }, durationMs);

    completionTimer = setTimeout(() => {
      completionTimer = null;
      cleanupClickListener();
      if (activeHighlightHandle === handle) activeHighlightHandle = null;
    }, completionWindowMs);
  };

  const tryAttach = () => {
    if (cancelled) return;
    const el = resolveTargetElement(targetOrSelector, doc);
    if (el) {
      applyToElement(el);
      return;
    }
    if (attempts < maxRetries && retryMs > 0) {
      attempts += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        tryAttach();
      }, retryMs);
    } else if (activeHighlightHandle === handle) {
      activeHighlightHandle = null;
    }
  };

  const handle = {
    cancel() {
      if (cancelled) return;
      cancelled = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      removeVisual();
      cleanupClickListener();
      if (activeHighlightHandle === handle) activeHighlightHandle = null;
    },
    getTarget() {
      return boundEl;
    }
  };

  activeHighlightHandle = handle;
  tryAttach();
  return handle;
}
