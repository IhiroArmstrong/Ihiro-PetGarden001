/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K2h · User-initiated offline keepsake preview inside My circle.
 * Reads existing in-memory memorials and finished shared sits; stores nothing.
 */

import slice from '../locales/slices/focus-circle-memorial-share.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';
import {
  buildQuietCircleMemorialSharePayload,
  exportQuietCircleMemorialSharePng,
  runQuietCircleMemorialShareAction
} from '../core/socialShare/quietCircleMemorialShareBridge.js';
import { QUIET_CIRCLE_SHARED_SUMMARY_EVENT } from '../core/quietCircleGrowthSummaryBridge.js';
import { getQuietCircleSharedQuietSummaries } from './homeV2LeftQuietCircleMount.js';
import {
  registerQuietCircleMainPanel,
  showQuietCircleMainPanel
} from './QuietCircleWelcomeAndMemorialUI.js';
import { peekCircleSit, computeCircleSitPhase } from '../core/focusCircleSitTogether.js';
import { readFocusCircleMembership } from '../core/focusCircleMembership.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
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

const PREFIX = 'FOCUS_CIRCLE_MEMORIAL_SHARE_';
const LOOKUP_TIMEOUT_MS = 2000;
let sequence = 0;

function currentLocale() {
  try {
    const value = String(getLocale() || 'en').toLowerCase();
    if (value.startsWith('ja')) return 'ja';
    if (value.startsWith('zh')) return 'zh';
  } catch {
    /* default to English */
  }
  return 'en';
}

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function membershipNow() {
  try {
    return readFocusCircleMembership(storage());
  } catch {
    return null;
  }
}

function membershipKey(m) {
  return m ? JSON.stringify([m.circleId, m.memberId]) : '';
}

/** Listen from panel construction so a memorial closed before My circle opens is kept. */
export function trackQuietCircleMemorialAnnouncements() {
  const entries = [];
  const targets = [];
  const listener = (event) => {
    try {
      const detail = event?.detail;
      if (!detail || typeof detail !== 'object' || entries.includes(detail)) return;
      entries.push(detail);
      if (entries.length > 20) entries.shift();
    } catch {
      /* ignore malformed announcements */
    }
  };
  const stop = () => {
    for (const target of targets.splice(0)) {
      try {
        target.removeEventListener?.(QUIET_CIRCLE_SHARED_SUMMARY_EVENT, listener);
      } catch {
        /* ignore */
      }
    }
    entries.length = 0;
  };
  try {
    if (typeof globalThis.addEventListener === 'function') targets.push(globalThis);
    const win = globalThis.window;
    if (win && win !== globalThis && typeof win.addEventListener === 'function') targets.push(win);
    for (const target of targets) {
      target.addEventListener(QUIET_CIRCLE_SHARED_SUMMARY_EVENT, listener);
    }
  } catch {
    /* the left-rail summaries remain available */
  }
  stop.read = () => entries.slice();
  return stop;
}

function isEmptyInput(value) {
  return value === undefined || value === null || value === '' ||
    (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0);
}

function timeOf(value) {
  try {
    const raw = value?.completedAt;
    const time = raw instanceof Date ? raw.getTime() : typeof raw === 'number' ? raw : Date.parse(raw);
    return Number.isFinite(time) ? time : -Infinity;
  } catch {
    return -Infinity;
  }
}

function focus(el) {
  try {
    el?.focus?.({ preventScroll: true });
  } catch {
    try { el?.focus?.(); } catch { /* best effort */ }
  }
}

function css() {
  const c = '#focus-circle-panel .fc-memorial';
  return `
${c} { margin: 12px 0 0; min-width: 0; max-width: 100%; color: #3a2f26; overflow-wrap: break-word; }
${c}:has(.fc-memorial__preview) { padding-bottom: 16px; }
${c} [hidden] { display: none !important; }
${c} button {
  font: inherit;
  font-size: 13px;
  line-height: 1.4;
  min-height: 36px;
  max-width: 100%;
  padding: 8px 13px;
  border-radius: 12px;
  white-space: normal;
  overflow-wrap: break-word;
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  border: 1px solid ${SECONDARY_BTN_BORDER};
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  cursor: pointer;
}
${c} button:hover:not(:disabled) { background: ${SECONDARY_BTN_BG_HOVER}; }
${c} button.fc-memorial__primary {
  background: ${PRIMARY_BTN_BG};
  color: ${PRIMARY_BTN_TEXT};
  border: 1px solid ${PRIMARY_BTN_BORDER};
  font-weight: 600;
}
${c} button.fc-memorial__primary:hover:not(:disabled) { background: ${PRIMARY_BTN_BG_HOVER}; }
${c} button:focus-visible, ${c} .fc-memorial__preview:focus-visible {
  outline: 2px solid rgb(142, 110, 33);
  outline-offset: 2px;
}
${c} .fc-memorial__preview {
  margin-top: 10px;
  padding: 14px 14px 18px;
  box-sizing: border-box;
  max-width: 100%;
  min-height: 0;
  max-height: min(540px, calc(100vh - 200px));
  max-height: min(540px, calc(100dvh - 200px));
  overflow-x: hidden;
  overflow-y: auto;
  scroll-margin-block: 16px;
  border-radius: 16px;
  border: 1px solid rgba(165, 130, 46, 0.28);
  background: rgba(255, 252, 245, 0.78);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}
${c} h3 { margin: 0 0 10px; font-size: 15px; line-height: 1.45; color: #3a2f26; }
${c} p { margin: 8px 0 0; font-size: 12.5px; line-height: 1.55; color: #5c4b3c; overflow-wrap: break-word; }
${c} .fc-memorial__image {
  display: block;
  width: auto;
  height: auto;
  max-width: min(100%, 280px);
  max-height: min(240px, 28vh);
  object-fit: contain;
  margin: 0 auto;
  border-radius: 12px;
}
${c} .fc-memorial__summary { white-space: pre-line; text-align: center; color: #3a2f26; }
${c} .fc-memorial__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
${c} .fc-memorial__actions button { flex: 1 1 auto; min-width: 0; box-sizing: border-box; }
`;
}

/**
 * @param {HTMLElement | any} host
 * @param {{ bridge?: any, readSummaries?: () => any[], announcements?: () => any[], lookupTimeoutMs?: number }} [options]
 */
export function mountFocusCircleMemorialShare(host, options = {}) {
  const doc = host.ownerDocument || globalThis.document;
  const bridge = options.bridge || {
    buildQuietCircleMemorialSharePayload,
    exportQuietCircleMemorialSharePng,
    runQuietCircleMemorialShareAction
  };
  const id = 'fc-memorial-' + (++sequence);
  let destroyed = false;
  let generation = 0;
  let preview = null;
  let locale = currentLocale();
  let membership = membershipKey(membershipNow());
  const persistentListeners = [];

  const tr = (key) => slice[locale]?.[PREFIX + key] ?? slice.en[PREFIX + key] ?? '';

  function bind(list, target, type, fn, capture = false) {
    if (!target?.addEventListener) return;
    target.addEventListener(type, fn, capture);
    list.push(() => {
      try { target.removeEventListener?.(type, fn, capture); } catch { /* ignore */ }
    });
  }

  function unbind(list) {
    for (const off of list.splice(0)) off();
  }

  function element(tag, className = '', text = '', testId = '') {
    const el = doc.createElement(tag);
    if (className) el.className = className;
    el.textContent = String(text ?? '');
    if (testId) {
      el.dataset.testid = testId;
      el.setAttribute('data-testid', testId);
    }
    return el;
  }

  function button(list, key, name, action, primary = false) {
    const el = element('button', primary ? 'fc-memorial__primary' : '', tr(key), 'focus-circle-memorial-' + name);
    el.type = 'button';
    el.setAttribute('type', 'button');
    bind(list, el, 'click', () => {
      try {
        Promise.resolve(action()).catch(() => {});
      } catch {
        /* keep the panel usable */
      }
    });
    return el;
  }

  const root = element('div', 'fc-memorial', '', 'focus-circle-memorial');
  const style = doc.createElement('style');
  style.textContent = css();
  root.appendChild(style);
  const entry = button(persistentListeners, 'ENTRY', 'open', () => open());
  entry.setAttribute('aria-expanded', 'false');
  root.appendChild(entry);

  function revoke(p, url) {
    if (!url || !p.urls.has(url)) return;
    p.urls.delete(url);
    try { p.revoke?.(url); } catch { /* ignore */ }
  }

  function close(restoreFocus = false) {
    generation += 1;
    const p = preview;
    preview = null;
    if (!p) return;
    unbind(p.listeners);
    for (const cancel of p.cancellations.splice(0)) {
      try { cancel(); } catch { /* ignore */ }
    }
    try { p.popEscape?.(); } catch { /* ignore */ }
    p.popEscape = null;
    if (p.image) {
      try { p.image.removeAttribute('src'); } catch { /* ignore */ }
    }
    for (const url of [...p.urls]) revoke(p, url);
    try { p.element.remove(); } catch { /* ignore */ }
    entry.setAttribute('aria-expanded', 'false');
    entry.removeAttribute('aria-controls');
    if (restoreFocus && !destroyed) focus(entry);
  }

  const active = (p) => !destroyed && preview === p && p.generation === generation;

  // Keep every preview state, including empty and unavailable ones, inside My circle.
  // Scroll only the panel so the underlying home page does not move.
  function revealPreview(p) {
    if (!active(p)) return;
    try {
      let panel = host;
      while (panel && panel.id !== 'focus-circle-panel') {
        panel = panel.parentElement || panel.parentNode;
      }
      if (!panel || !(panel.clientHeight > 0)) {
        p.element.scrollIntoView?.({ block: 'nearest' });
        return;
      }

      const inner = p.element;
      if (inner.clientHeight > 0 && inner.scrollHeight > inner.clientHeight + 1) {
        const ir = inner.getBoundingClientRect();
        const last = p.status.hidden || !p.status.textContent ? p.actions : p.status;
        const lr = last.getBoundingClientRect();
        const innerBottom = ir.top + (inner.clientTop || 0) + inner.clientHeight;
        if (lr.bottom > innerBottom) {
          inner.scrollTop = (inner.scrollTop || 0) + lr.bottom - innerBottom + 18;
        }
      }

      const outer = panel.getBoundingClientRect();
      const rect = p.element.getBoundingClientRect();
      const inset = 16;
      const top = Math.max(0, outer.top + (panel.clientTop || 0)) + inset;
      const panelBottom = outer.top + (panel.clientTop || 0) + panel.clientHeight;
      const winHeight = doc.defaultView?.innerHeight;
      const bottom = (winHeight > 0 ? Math.min(panelBottom, winHeight) : panelBottom) - inset;
      let delta = 0;
      if (rect.height > bottom - top) {
        // The action buttons are below the image; keep them reachable first.
        delta = rect.bottom - bottom;
      } else if (rect.bottom > bottom) {
        delta = rect.bottom - bottom;
      } else if (rect.top < top) {
        delta = rect.top - top;
      }
      if (Math.abs(delta) >= 1) {
        panel.scrollTop = Math.max(0, (panel.scrollTop || 0) + delta);
      }
    } catch {
      /* the panel remains manually scrollable */
    }
  }

  function objectUrlDeps(p) {
    const api = globalThis.URL;
    return {
      createObjectURL: (blob) => {
        if (!active(p)) return '';
        if (typeof api?.createObjectURL !== 'function') return '';
        const url = api.createObjectURL(blob);
        if (url) {
          p.urls.add(url);
          p.revoke = (value) => api.revokeObjectURL?.(value);
        }
        return url;
      },
      revokeObjectURL: (url) => revoke(p, url)
    };
  }

  function setStatus(p, key) {
    if (!active(p)) return;
    p.status.textContent = key ? tr(key) : '';
    p.status.hidden = !key;
    if (key) revealPreview(p);
  }

  function addClose(p) {
    p.actions.appendChild(button(p.listeners, 'CLOSE', 'close', () => close(true)));
  }

  async function lookupRemote(p, current) {
    if (!current) return null;
    try {
      let timer = null;
      const timeout = new Promise((resolve) => {
        const finish = () => {
          if (timer !== null) clearTimeout(timer);
          timer = null;
          resolve(null);
        };
        timer = setTimeout(finish, options.lookupTimeoutMs ?? LOOKUP_TIMEOUT_MS);
        p.cancellations.push(finish);
      });
      const request = Promise.resolve().then(() => peekCircleSit({
        storage: storage(),
        circleId: current.circleId,
        memberId: current.memberId
      })).catch(() => null);
      const result = await Promise.race([request, timeout]);
      if (timer !== null) clearTimeout(timer);
      if (!active(p) || !result?.ok || !result.sit) return null;
      const sit = result.sit;
      const phase = computeCircleSitPhase(sit, result.serverNowMs, result.receivedAtLocalMs).phase;
      if (phase !== 'finished' && sit.phase !== 'finished') return null;
      const participants = Array.isArray(sit.participants) ? sit.participants : [];
      // Only offer a remote sit that this user took part in.
      if (!participants.some((person) => person?.memberId === current.memberId)) return null;
      const count = Number.isSafeInteger(sit.participantCount) ? sit.participantCount : participants.length;
      const end = new Date(sit.endsAtMs);
      if (count <= 0 || !Number.isFinite(end.getTime())) return null;
      return {
        participantCount: count,
        sharedQuietCount: count,
        durationMinutes: sit.durationMin,
        reflectionLine: '',
        completedAt: end.toISOString()
      };
    } catch {
      return null;
    }
  }

  function localSummaries() {
    const list = [];
    try {
      const stored = options.readSummaries ? options.readSummaries() : getQuietCircleSharedQuietSummaries();
      if (Array.isArray(stored)) list.push(...stored);
    } catch {
      /* try other available summaries */
    }
    if (!options.readSummaries) {
      for (const item of options.announcements?.() || []) {
        if (!list.includes(item)) list.push(item);
      }
    }
    return list.filter((item) => !isEmptyInput(item));
  }

  async function copySummary(p) {
    try {
      const clipboard = globalThis.navigator?.clipboard;
      if (!p.payload || !clipboard || typeof clipboard.writeText !== 'function') return false;
      await clipboard.writeText(p.payload.title + '\n' + p.payload.text);
      return true;
    } catch {
      return false;
    }
  }

  function renderNotice(p, key) {
    p.body.replaceChildren();
    const notice = element('p', 'fc-memorial__notice', tr(key), 'focus-circle-memorial-notice');
    p.body.appendChild(notice);
  }

  async function open() {
    if (destroyed) return;
    close(false);
    locale = currentLocale();
    entry.textContent = tr('ENTRY');
    const p = {
      generation,
      element: element('section', 'fc-memorial__preview', '', 'focus-circle-memorial-preview'),
      body: element('div'),
      actions: element('div', 'fc-memorial__actions'),
      status: element('p', '', '', 'focus-circle-memorial-status'),
      listeners: [],
      cancellations: [],
      urls: new Set(),
      revoke: null,
      image: null,
      payload: null,
      dataUrl: '',
      popEscape: null,
      busy: false
    };
    preview = p;
    try {
      p.element.id = id;
      p.element.setAttribute('role', 'region');
      p.element.setAttribute('aria-labelledby', id + '-title');
      p.element.setAttribute('lang', locale);
      p.element.setAttribute('tabindex', '-1');
      const title = element('h3', '', tr('TITLE'));
      title.id = id + '-title';
      p.status.setAttribute('role', 'status');
      p.status.setAttribute('aria-live', 'polite');
      p.element.append(title, p.body, p.actions, p.status);
      root.appendChild(p.element);
      entry.setAttribute('aria-expanded', 'true');
      entry.setAttribute('aria-controls', id);

      ensureOverlayEscapeListener();
      p.popEscape = pushOverlayEscapeLayer({ id, dismiss: () => close(true) });
      if (doc !== globalThis.document) {
        bind(p.listeners, doc, 'keydown', (event) => {
          if (event?.key === 'Escape' && active(p)) {
            event.preventDefault?.();
            event.stopPropagation?.();
            close(true);
          }
        });
      }
      renderNotice(p, 'LOADING');
      addClose(p);
      focus(p.element);
      revealPreview(p);

      const current = membershipNow();
      const startKey = membershipKey(current);
      const remote = await lookupRemote(p, current);
      if (!active(p)) return;
      if (membershipKey(membershipNow()) !== startKey) {
        close(true);
        return;
      }

      const candidates = localSummaries();
      if (remote) candidates.push(remote);
      // Stable newest-first ordering; build each candidate through the privacy bridge.
      candidates.sort((a, b) => {
        const diff = timeOf(b) - timeOf(a);
        return Number.isNaN(diff) ? 0 : diff;
      });

      let chosen = null;
      let unavailable = false;
      for (const candidate of candidates) {
        const result = bridge.buildQuietCircleMemorialSharePayload(candidate, {
          locale: p.element.getAttribute('lang'),
          includeFooter: false,
          shareReflection: false
        });
        if (result?.ok && result.payload) {
          chosen = result.payload;
          break;
        }
        if (result?.status === 'blocked') {
          unavailable = true;
          break;
        }
        if (result?.status !== 'empty') unavailable = true;
      }

      if (!chosen) {
        renderNotice(p, unavailable ? 'UNAVAILABLE' : 'EMPTY');
        revealPreview(p);
        return;
      }
      p.payload = chosen;

      const createElement = (tag) => doc.createElement(tag);
      let exported = null;
      try {
        exported = await bridge.exportQuietCircleMemorialSharePng(chosen, {
          includeFooter: false,
          createElement
        });
      } catch {
        exported = null;
      }
      if (!active(p)) return;
      if (membershipKey(membershipNow()) !== startKey) {
        close(true);
        return;
      }

      p.body.replaceChildren();
      let hasImage = false;
      if (exported?.ok) {
        const dataUrl = typeof exported.dataUrl === 'string' && exported.dataUrl.startsWith('data:image/png')
          ? exported.dataUrl : '';
        p.dataUrl = dataUrl;
        let src = '';
        try {
          if (exported.blob) src = objectUrlDeps(p).createObjectURL(exported.blob) || '';
        } catch {
          src = '';
        }
        if (!src) src = dataUrl;
        if (src) {
          const image = element('img', 'fc-memorial__image', '', 'focus-circle-memorial-image');
          image.setAttribute('alt', chosen.title + ' — ' + chosen.peopleLabel);
          image.alt = chosen.title + ' — ' + chosen.peopleLabel;
          image.src = src;
          image.setAttribute('src', src);
          p.image = image;
          p.body.appendChild(image);
          hasImage = true;
        }
      }
      if (!hasImage) {
        p.body.appendChild(element('p', 'fc-memorial__summary', chosen.text, 'focus-circle-memorial-summary'));
      }
      p.body.appendChild(element('p', '', tr('PRIVATE')));

      // Keep keyboard focus inside the preview by retaining busy state without disabling buttons.
      const action = async (run) => {
        if (!active(p) || p.busy) return;
        syncMembership();
        if (!active(p)) return;
        p.busy = true;
        try {
          await run();
        } catch {
          setStatus(p, 'UNAVAILABLE');
        } finally {
          p.busy = false;
        }
      };
      const bridgeOptions = () => ({
        includeFooter: false,
        createElement,
        deps: objectUrlDeps(p)
      });

      p.actions.replaceChildren();
      // Drop the initial close listener; image and document listeners are added again below.
      unbind(p.listeners);
      if (p.image) {
        const image = p.image;
        bind(p.listeners, image, 'load', () => revealPreview(p));
        bind(p.listeners, image, 'error', () => {
          if (!active(p)) return;
          image.remove();
          p.image = null;
          p.body.prepend(element('p', 'fc-memorial__summary', chosen.text));
          setStatus(p, 'IMAGE_UNAVAILABLE');
        });
      }
      if (doc !== globalThis.document) {
        bind(p.listeners, doc, 'keydown', (event) => {
          if (event?.key === 'Escape' && active(p)) {
            event.preventDefault?.();
            event.stopPropagation?.();
            close(true);
          }
        });
      }

      if (hasImage) {
        p.actions.appendChild(button(p.listeners, 'DOWNLOAD', 'download', () => action(async () => {
          let ok = false;
          try {
            const canUseObjects = typeof globalThis.URL?.createObjectURL === 'function';
            if (canUseObjects) {
              const result = await bridge.runQuietCircleMemorialShareAction('save', chosen, bridgeOptions());
              ok = Boolean(result?.ok);
            } else if (p.dataUrl && active(p)) {
              const link = doc.createElement('a');
              link.href = p.dataUrl;
              link.download = chosen.filename;
              link.rel = 'noopener';
              root.appendChild(link);
              try {
                link.click();
                ok = true;
              } finally {
                link.remove();
              }
            }
          } catch {
            ok = false;
          }
          setStatus(p, ok ? 'DOWNLOADED' : 'DOWNLOAD_FAILED');
        }), true));

        p.actions.appendChild(button(p.listeners, 'COPY_IMAGE', 'copy-image', () => action(async () => {
          let ok = false;
          try {
            const result = await bridge.runQuietCircleMemorialShareAction('copy', chosen, bridgeOptions());
            ok = Boolean(result?.ok);
          } catch {
            ok = false;
          }
          if (!active(p)) return;
          if (ok) {
            setStatus(p, 'IMAGE_COPIED');
            return;
          }
          const copiedText = await copySummary(p);
          setStatus(p, copiedText ? 'IMAGE_COPY_FALLBACK' : 'COPY_FAILED');
        })));
      }

      p.actions.appendChild(button(p.listeners, 'COPY_SUMMARY', 'copy-summary', () => action(async () => {
        const ok = await copySummary(p);
        setStatus(p, ok ? 'SUMMARY_COPIED' : 'COPY_FAILED');
      }), !hasImage));
      addClose(p);
      setStatus(p, hasImage ? '' : 'IMAGE_UNAVAILABLE');
      revealPreview(p);
    } catch {
      if (active(p)) {
        try {
          p.body.replaceChildren(element('p', '', tr('UNAVAILABLE'), 'focus-circle-memorial-notice'));
          if (p.image) {
            p.image.remove();
            p.image = null;
          }
          for (const url of [...p.urls]) revoke(p, url);
          revealPreview(p);
        } catch {
          close(false);
        }
      }
    }
  }

  const refreshTexts = () => {
    if (destroyed) return;
    try {
      const next = currentLocale();
      if (next !== locale) close(false);
      locale = next;
      root.setAttribute('lang', locale);
      entry.textContent = tr('ENTRY');
    } catch {
      /* optional card */
    }
  };

  const syncMembership = () => {
    if (destroyed) return;
    const next = membershipKey(membershipNow());
    if (next !== membership) {
      membership = next;
      const restore = Boolean(preview?.element.contains(doc.activeElement));
      close(restore);
    }
  };

  // The existing overview replaces its card when the user changes circles.
  // Observe that change so a preview from the previous circle is removed.
  const Observer = doc.defaultView?.MutationObserver || globalThis.MutationObserver;
  if (typeof Observer === 'function') {
    const observer = new Observer(() => syncMembership());
    observer.observe(host, { childList: true });
    persistentListeners.push(() => observer.disconnect());
  }
  host.appendChild(root);
  refreshTexts();

  return {
    root,
    open,
    close,
    refreshTexts,
    syncMembership,
    destroy() {
      if (destroyed) return;
      close(false);
      destroyed = true;
      unbind(persistentListeners);
      root.remove();
    }
  };
}

/**
 * Register My circle with the shared welcome layer. "Just look around" opens
 * the panel only after that explicit click. The click listener retains support
 * for welcome layers with their own onLookAround callback.
 * The left rail already remembers the first welcome for this page session.
 */
export function attachQuietCircleWelcomeDismissal(doc, panel) {
  let dismissed = false;
  let disposed = false;
  let shownByWelcome = false;
  const unregister = registerQuietCircleMainPanel(doc, panel, () => {
    dismissed = true;
    shownByWelcome = true;
  });

  const onClick = (event) => {
    if (disposed) return;
    try {
      let node = event?.target;
      let lookAround = false;
      let layer = null;
      while (node && node !== doc) {
        if (node.getAttribute?.('data-qc') === 'look-around') lookAround = node.disabled !== true;
        if (node.getAttribute?.('data-testid') === 'quiet-circle-welcome' &&
            String(node.className || '').split(/\s+/).includes('qc-shared-layer')) {
          layer = node;
          break;
        }
        node = node.parentNode || node.parentElement;
      }
      if (!lookAround || !layer) return;
      const canonical = globalThis.window?.__focusCirclePanel;
      if (canonical && canonical !== panel) return;

      // Run on the button after its original handler. Browsers may run
      // microtasks between separate listeners, before the button closes.
      let button = event.target;
      while (button && button !== layer && button.getAttribute?.('data-qc') !== 'look-around') {
        button = button.parentNode || button.parentElement;
      }
      if (!button?.addEventListener || button === layer) return;
      shownByWelcome = false;
      button.addEventListener('click', () => {
        if (disposed) return;
        try {
          // The original click handler closes the layer and releases its Escape entry.
          if (layer.parentNode) return;
          dismissed = true;
          if (shownByWelcome) {
            shownByWelcome = false;
            return;
          }
          showQuietCircleMainPanel(panel);
        } catch {
          /* the welcome layer itself is already closed */
        }
      }, { once: true });
    } catch {
      /* ignore unrelated clicks */
    }
  };

  doc?.addEventListener?.('click', onClick, true);
  return {
    get dismissed() { return dismissed; },
    destroy() {
      if (disposed) return;
      disposed = true;
      unregister();
      doc?.removeEventListener?.('click', onClick, true);
    }
  };
}
