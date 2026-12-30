/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T154-K2a · A Gentle Welcome and We Sat Together Today.
 * The optional memorial reflection goes only to the personal summary callback.
 * T154-K2b mounts these layers in a positioned container such as #ui-overlay.
 */

import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer,
  dispatchOverlayEscape
} from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';
import {
  createQuietCircleI18n,
  qcCount,
  qcElement,
  qcInvoke,
  qcIsPrivate,
  qcListeners,
  qcObject,
  qcPrivateTexts,
  qcPublicText,
  qcSharedCss
} from './QuietCircleHomeRailCardUI.js';

let sequence = 0;

/** @type {WeakSet<object>} */
const destroyedCirclePanels = new WeakSet();

/** Live My circle panels, registered for the lifetime of each panel. */
/** @type {Array<{ doc: any, panel: any, onShown: () => void }>} */
const circlePanelEntries = [];

/**
 * Register a My circle panel so every welcome layer can open it.
 * @param {any} doc
 * @param {any} panel
 * @param {() => void} [onShown]
 * @returns {() => void}
 */
export function registerQuietCircleMainPanel(doc, panel, onShown = () => {}) {
  const entry = { doc, panel, onShown };
  circlePanelEntries.push(entry);
  if (panel && typeof panel === 'object') destroyedCirclePanels.delete(panel);
  return () => {
    if (panel && typeof panel === 'object') destroyedCirclePanels.add(panel);
    const i = circlePanelEntries.indexOf(entry);
    if (i >= 0) circlePanelEntries.splice(i, 1);
  };
}

/** @param {any} panel */
export function showQuietCircleMainPanel(panel) {
  if (!panel || typeof panel.openPanel !== 'function') return false;
  const root = panel.root;
  if (root) {
    root.inert = false;
    root.removeAttribute?.('inert');
    root.removeAttribute?.('aria-hidden');
  }
  if (!panel.isOpen?.()) {
    panel.openPanel();
  } else if (root) {
    root.hidden = false;
    if (root.style) root.style.opacity = '1';
  }
  try {
    panel.overviewMount?.scrollIntoView?.({ block: 'nearest' });
  } catch {
    /* scrolling is optional */
  }
  return true;
}

/**
 * Show My circle without starting or joining a sitting.
 * @param {any} doc
 */
export function showRegisteredQuietCircleMainPanel(doc) {
  const win = doc?.defaultView || globalThis.window;
  const canonical = win?.__focusCirclePanel || globalThis.window?.__focusCirclePanel;
  let entry = canonical
    ? circlePanelEntries.find((e) => e.panel === canonical && e.doc === doc)
    : undefined;
  if (!entry && !canonical) {
    for (let i = circlePanelEntries.length - 1; i >= 0; i--) {
      if (circlePanelEntries[i].doc === doc) {
        entry = circlePanelEntries[i];
        break;
      }
    }
  }
  if (entry) {
    const shown = showQuietCircleMainPanel(entry.panel);
    if (shown) entry.onShown();
    return shown;
  }
  if (
    canonical &&
    !destroyedCirclePanels.has(canonical) &&
    (!canonical.root?.ownerDocument || canonical.root.ownerDocument === doc)
  ) {
    return showQuietCircleMainPanel(canonical);
  }
  return false;
}

const mountedLayers = new WeakMap();

export const QUIET_CIRCLE_LAYER_CLASS = 'qc-shared-layer';

export function quietCircleWelcomeAndMemorialCss() {
  const c = '.' + QUIET_CIRCLE_LAYER_CLASS;
  return `
${c} {
  position: absolute;
  inset: 0;
  z-index: ${Z.SUPPORT_MODAL};
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow: auto;
  background: rgba(92, 72, 48, 0.16);
  pointer-events: auto;
  color: #3a2f26;
  font-family: var(--font-family, system-ui, -apple-system, sans-serif);
  line-height: 1.55;
}
${qcSharedCss(c)}
${c} .qc-panel {
  position: relative;
  width: min(480px, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: 26px 28px 22px;
  border-radius: 22px;
  border: 1px solid rgba(165, 130, 46, 0.30);
  background: rgba(255, 252, 245, 0.86);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: 0 18px 48px rgba(92, 72, 48, 0.16), 0 0 22px rgba(198, 164, 91, 0.12);
  outline: none;
  overflow-wrap: break-word;
}
${c} .qc-kicker {
  margin: 0 0 10px;
  color: #5c4b3c;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
${c} h2 {
  margin: 0 0 18px;
  font-size: 22px;
  text-wrap: balance;
  font-weight: 600;
  line-height: 1.4;
  color: #3a2f26;
}
${c} .qc-circle-name { margin: -10px 0 16px; color: #5c4b3c; font-size: 14px; }
${c} h3 { margin: 0 0 8px; font-size: 14px; font-weight: 600; color: #3a2f26; }
${c} .qc-section {
  margin: 0 0 12px;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(239, 226, 203, 0.45);
}
${c} .qc-customs { margin: 0; padding-left: 18px; color: #5c4b3c; font-size: 14px; }
${c} .qc-customs li + li { margin-top: 6px; }
${c} .qc-next { margin: 0; font-size: 14px; color: #3a2f26; }
${c} .qc-observe {
  margin: 16px 0;
  padding: 12px 14px;
  border-left: 2px solid rgba(165, 130, 46, 0.55);
  color: #5c4b3c;
  font-size: 14px;
}
${c} .qc-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0 0 20px;
  text-align: center;
}
${c} .qc-summary-item {
  display: flex;
  flex-direction: column-reverse;
  justify-content: center;
  gap: 4px;
  padding: 12px 6px;
  border-radius: 14px;
  background: rgba(239, 226, 203, 0.50);
}
${c} .qc-summary-item dt { color: #5c4b3c; font-size: 12px; line-height: 1.4; }
${c} .qc-summary-item dd { margin: 0; color: #3a2f26; font-size: 20px; font-weight: 600; line-height: 1.3; }
${c} .qc-reflection-label { display: block; margin: 0 0 8px; font-size: 14px; font-weight: 500; }
${c} .qc-reflection {
  display: block;
  width: 100%;
  padding: 11px 12px;
  border: 1px solid rgba(165, 130, 46, 0.32);
  border-radius: 12px;
  background: rgba(255, 252, 245, 0.88);
  color: #3a2f26;
  font: inherit;
  font-size: 14px;
}
${c} .qc-reflection::placeholder { color: #6e5b49; opacity: 1; }
${c} .qc-privacy { margin: 8px 0 0; color: #5c4b3c; font-size: 12px; }
${c} .qc-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
  font-size: 14px;
}
${c} .qc-footer button { flex: 1 1 140px; min-height: 42px; }
`;
}

function isoDate(value) {
  if (value === undefined || value === null || value === '') return null;
  if (!(typeof value === 'string' || typeof value === 'number' || value instanceof Date)) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function sanitizeLayer(kind, raw) {
  const s = qcObject(raw);
  const secrets = qcPrivateTexts(s);
  const pub = (value, limit = 240) => qcPublicText(value, secrets, limit);
  if (kind === 'welcome') {
    const rawCustoms = [s.groupCustoms, s.customs, s.habits].find(Array.isArray) || [];
    const customs = rawCustoms.slice(0, 8).flatMap((item) => {
      if (qcIsPrivate(item)) return [];
      const value = typeof item === 'string' ? item : qcObject(item).text;
      const text = qcPublicText(value, qcPrivateTexts(s, qcObject(item)), 240);
      return text ? [text] : [];
    });
    return {
      circleName: pub(s.circleName, 80),
      customs,
      nextSessionLabel: pub(s.nextSessionLabel, 160),
      nextSessionAt: isoDate(s.nextSessionAt),
      mode: s.mode === 'join' ? 'join' : 'enter'
    };
  }
  return {
    participantCount: qcCount(s.participantCount),
    sharedQuietCount: qcCount(s.sharedQuietCount),
    durationMinutes: qcCount(s.durationMinutes ?? s.durationMin),
    completedAt: isoDate(s.completedAt)
  };
}

class QuietCircleLayer {
  constructor(kind, options = {}) {
    const opts = qcObject(options);
    const initialContainer = opts.container || opts.host || null;
    const doc = opts.document || opts.doc || initialContainer?.ownerDocument ||
      (typeof document !== 'undefined' ? document : null);
    if (!doc) throw new Error('Quiet Circle layer requires a document');
    this.kind = kind;
    this.options = {
      onEnterQuietly: opts.onEnterQuietly,
      onJoinQuietly: opts.onJoinQuietly,
      onLookAround: opts.onLookAround,
      onRecordSharedQuietSummary: opts.onRecordSharedQuietSummary,
      onClose: opts.onClose,
      now: opts.now,
      timeZone: opts.timeZone
    };
    this.doc = doc;
    this.container = initialContainer;
    this.id = 'qc-shared-' + kind + '-' + (++sequence);
    this.initialOptions = {
      locale: opts.locale,
      t: opts.t,
      getLocale: opts.getLocale,
      localeResolver: opts.localeResolver
    };
    this.data = sanitizeLayer(kind, opts.state ? { ...opts, ...opts.state } : opts);
    this.root = null;
    this.destroyed = false;
    this.listeners = qcListeners();
    this.popEscape = null;
    this.i18n = null;
    this.recorded = false;
  }

  get element() {
    return this.root;
  }

  open(overrides = {}) {
    if (this.destroyed) return null;
    if (this.root) this._teardown();
    const extra = qcObject(overrides);
    if (Object.keys(extra).length) {
      const dataKeys = ['circleName', 'groupCustoms', 'customs', 'habits', 'nextSessionLabel',
        'nextSessionAt', 'mode', 'participantCount', 'sharedQuietCount', 'durationMinutes',
        'durationMin', 'completedAt'];
      if (dataKeys.some((key) => key in extra)) {
        const previous = { ...this.data };
        if (this.kind === 'welcome') previous.groupCustoms = this.data.customs;
        this.data = sanitizeLayer(this.kind, { ...previous, ...extra });
      } else {
        this.data = sanitizeLayer(this.kind, { ...this.data, ...pickPrivate(extra) });
      }
      if (this.kind === 'welcome') {
        this.data = sanitizeLayer(this.kind, { ...this.data, groupCustoms: this.data.customs, ...pickPrivate(extra) });
      }
      for (const key of Object.keys(this.options)) {
        if (key in extra) this.options[key] = extra[key];
      }
      for (const key of Object.keys(this.initialOptions)) {
        if (key in extra) this.initialOptions[key] = extra[key];
      }
      if (extra.container || extra.host) this.container = extra.container || extra.host;
    }

    const doc = this.doc;
    const container = this.container || doc.getElementById?.('ui-overlay') || doc.body;
    if (!container) return null;
    let layers = mountedLayers.get(container);
    if (!layers) {
      layers = new Map();
      mountedLayers.set(container, layers);
    }
    const previousLayer = layers.get(this.kind);
    if (previousLayer && previousLayer !== this) previousLayer.destroy();

    this.activeContainer = container;
    this.previousFocus = doc.activeElement || null;
    this.recorded = false;

    const root = qcElement(doc, 'div', QUIET_CIRCLE_LAYER_CLASS);
    root.setAttribute('data-testid', 'quiet-circle-' + this.kind);
    root.style.position = 'absolute';
    root.style.inset = '0';
    root.style.zIndex = String(Z.SUPPORT_MODAL);
    this.root = root;
    root.appendChild(qcElement(doc, 'style', '', quietCircleWelcomeAndMemorialCss()));

    const panel = qcElement(doc, 'div', 'qc-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', this.id + '-title');
    panel.setAttribute('aria-describedby', this.id + '-description');
    panel.setAttribute('tabindex', '-1');
    this.panel = panel;
    root.appendChild(panel);

    this.bindings = [];
    this.focusables = [];
    this.i18n = createQuietCircleI18n(this.initialOptions, () => this._render());

    if (this.kind === 'welcome') this._buildWelcome(panel);
    else this._buildMemorial(panel);

    container.appendChild(root);
    layers.set(this.kind, this);

    ensureOverlayEscapeListener();
    const globalDoc = typeof document !== 'undefined' ? document : null;
    if (globalDoc !== doc) {
      this.listeners.add(doc, 'keydown', (event) => {
        if (event.key === 'Escape') dispatchOverlayEscape(event);
      });
    }
    this.popEscape = pushOverlayEscapeLayer({
      id: this.id,
      dismiss: () => this.close('escape')
    });

    this.listeners.add(panel, 'keydown', (event) => {
      if (event.key !== 'Tab') return;
      const items = this.focusables.filter((el) => !el.disabled && !el.hidden);
      if (!items.length) return;
      const index = items.indexOf(doc.activeElement);
      if (event.shiftKey && (index <= 0)) {
        event.preventDefault?.();
        items[items.length - 1].focus?.();
      } else if (!event.shiftKey && (index === -1 || index === items.length - 1)) {
        event.preventDefault?.();
        items[0].focus?.();
      }
    });

    if (this.kind === 'welcome') {
      this.listeners.add(root, 'click', (event) => {
        if (event.target === root) this.close('backdrop');
      });
    }

    this._render();
    panel.focus?.({ preventScroll: true });
    return root;
  }

  _text(tag, className, key) {
    const el = qcElement(this.doc, tag, className);
    this.bindings.push(() => { el.textContent = this.i18n.translate(key); });
    return el;
  }

  _button(primary, key, name, action) {
    const btn = this._text('button', primary ? 'qc-shared-primary' : 'qc-shared-secondary', key);
    btn.setAttribute('type', 'button');
    btn.type = 'button';
    btn.setAttribute('data-qc', name);
    this.listeners.add(btn, 'click', action);
    this.focusables.push(btn);
    return btn;
  }

  _buildWelcome(panel) {
    panel.appendChild(this._text('p', 'qc-kicker', 'WELCOME_TITLE'));
    const heading = this._text('h2', '', 'WELCOME_HEADING');
    heading.setAttribute('id', this.id + '-title');
    panel.appendChild(heading);

    const circle = qcElement(this.doc, 'p', 'qc-circle-name');
    circle.setAttribute('data-qc', 'circle-name');
    panel.appendChild(circle);

    const customsSection = qcElement(this.doc, 'div', 'qc-section');
    customsSection.appendChild(this._text('h3', '', 'CUSTOMS'));
    const list = qcElement(this.doc, 'ul', 'qc-customs');
    list.setAttribute('data-qc', 'group-customs');
    customsSection.appendChild(list);
    panel.appendChild(customsSection);

    const nextSection = qcElement(this.doc, 'div', 'qc-section');
    nextSection.appendChild(this._text('h3', '', 'NEXT_SESSION'));
    const next = qcElement(this.doc, 'p', 'qc-next');
    next.setAttribute('data-qc', 'next-session');
    nextSection.appendChild(next);
    panel.appendChild(nextSection);

    const observe = this._text('p', 'qc-observe', 'OBSERVE');
    observe.setAttribute('id', this.id + '-description');
    panel.appendChild(observe);

    const footer = qcElement(this.doc, 'div', 'qc-footer');
    footer.appendChild(this._button(false, 'LOOK_AROUND', 'look-around', () => this.close('look-around')));
    footer.appendChild(this._button(
      true,
      this.data.mode === 'join' ? 'JOIN' : 'ENTER',
      'enter-quietly',
      () => this.close('enter')
    ));
    panel.appendChild(footer);

    this.bindings.push(() => {
      const tr = this.i18n.translate;
      circle.hidden = !this.data.circleName;
      if (circle.hidden) circle.setAttribute('hidden', '');
      else circle.removeAttribute?.('hidden');
      circle.textContent = this.data.circleName;

      const customs = this.data.customs.length
        ? this.data.customs
        : [tr('CUSTOM_QUIET'), tr('CUSTOM_SELF'), tr('CUSTOM_PRIVATE')];
      while (list.children.length) list.removeChild(list.children[0]);
      for (const custom of customs) list.appendChild(qcElement(this.doc, 'li', '', custom));

      let label = this.data.nextSessionLabel;
      if (!label && this.data.nextSessionAt) {
        const lang = this.i18n.current();
        const tag = lang === 'zh' ? 'zh-CN' : lang === 'ja' ? 'ja-JP' : 'en-US';
        const format = {
          weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        };
        try {
          label = new Intl.DateTimeFormat(tag, {
            ...format,
            ...(this.options.timeZone ? { timeZone: this.options.timeZone } : {})
          }).format(new Date(this.data.nextSessionAt));
        } catch {
          label = new Intl.DateTimeFormat(tag, format).format(new Date(this.data.nextSessionAt));
        }
      }
      next.textContent = label || tr('NO_NEXT_SESSION');
    });
  }

  _buildMemorial(panel) {
    const kicker = this._text('p', 'qc-kicker', 'MEMORIAL_TITLE');
    kicker.setAttribute('id', this.id + '-title');
    panel.appendChild(kicker);
    const closing = this._text('h2', '', 'CLOSING');
    panel.appendChild(closing);

    const summary = qcElement(this.doc, 'dl', 'qc-summary');
    const rows = [
      ['PARTICIPANTS', 'participant-count', () => String(this.data.participantCount)],
      ['SHARED_COUNT', 'shared-quiet-count', () => String(this.data.sharedQuietCount)],
      ['SESSION_DURATION', 'duration', () => this.i18n.translate('MINUTES', { minutes: this.data.durationMinutes })]
    ];
    for (const [key, name, value] of rows) {
      const item = qcElement(this.doc, 'div', 'qc-summary-item');
      item.setAttribute('data-qc', name);
      const dt = this._text('dt', '', key);
      const dd = qcElement(this.doc, 'dd');
      this.bindings.push(() => { dd.textContent = value(); });
      item.appendChild(dt);
      item.appendChild(dd);
      summary.appendChild(item);
    }
    panel.appendChild(summary);

    const form = qcElement(this.doc, 'form', 'qc-form');
    form.setAttribute('novalidate', '');
    const inputId = this.id + '-reflection';
    const label = this._text('label', 'qc-reflection-label', 'REFLECTION_LABEL');
    label.setAttribute('for', inputId);
    const input = qcElement(this.doc, 'input', 'qc-reflection');
    input.setAttribute('type', 'text');
    input.type = 'text';
    input.setAttribute('id', inputId);
    input.setAttribute('data-qc', 'reflection');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-describedby', this.id + '-description');
    input.value = '';
    this.input = input;
    this.focusables.push(input);

    const privacy = this._text('p', 'qc-privacy', 'REFLECTION_PRIVACY');
    privacy.setAttribute('id', this.id + '-description');
    this.bindings.push(() => input.setAttribute('placeholder', this.i18n.translate('REFLECTION_PLACEHOLDER')));

    const footer = qcElement(this.doc, 'div', 'qc-footer');
    footer.appendChild(this._button(false, 'SKIP', 'skip', () => this.close('skip')));
    const keep = qcElement(this.doc, 'button', 'qc-shared-primary');
    keep.setAttribute('type', 'submit');
    keep.type = 'submit';
    keep.setAttribute('data-qc', 'keep');
    this.bindings.push(() => { keep.textContent = this.i18n.translate('KEEP'); });
    this.focusables.push(keep);
    footer.appendChild(keep);

    this.listeners.add(form, 'submit', (event) => {
      event.preventDefault?.();
      this.close('submit');
    });
    let composing = false;
    this.listeners.add(input, 'compositionstart', () => { composing = true; });
    this.listeners.add(input, 'compositionend', () => { composing = false; });
    this.listeners.add(input, 'keydown', (event) => {
      if (event.key === 'Enter' && (composing || event.isComposing || event.keyCode === 229)) {
        event.preventDefault?.();
      }
    });

    for (const child of [label, input, privacy, footer]) form.appendChild(child);
    panel.appendChild(form);
  }

  _render() {
    if (!this.root || !this.i18n) return;
    this.root.setAttribute('lang', this.i18n.current());
    for (const bind of this.bindings) bind();
  }

  update(next = {}) {
    if (this.destroyed || !next || typeof next !== 'object') return this;
    const previous = { ...this.data };
    if (this.kind === 'welcome') previous.groupCustoms = this.data.customs;
    const incoming = { ...next };
    if (this.kind === 'welcome' && !('groupCustoms' in incoming)) {
      if ('customs' in incoming) incoming.groupCustoms = incoming.customs;
      else if ('habits' in incoming) incoming.groupCustoms = incoming.habits;
    }
    if (this.kind === 'memorial' && 'durationMin' in incoming && !('durationMinutes' in incoming)) {
      incoming.durationMinutes = incoming.durationMin;
    }
    this.data = sanitizeLayer(this.kind, { ...previous, ...incoming });
    if (this.root) {
      this.i18n.update(next);
      if (this.kind === 'welcome' && 'mode' in next) {
        const enter = this.root.querySelector?.('[data-qc="enter-quietly"]');
        if (enter) {
          const key = this.data.mode === 'join' ? 'JOIN' : 'ENTER';
          this.bindings.push(() => { enter.textContent = this.i18n.translate(key); });
        }
      }
      this._render();
    } else {
      if ('locale' in next) this.initialOptions.locale = next.locale;
      if ('t' in next) this.initialOptions.t = next.t;
    }
    return this;
  }

  setLocale(locale) {
    return this.update({ locale });
  }

  /**
   * User dismissal. Memorial submit keeps the optional personal line;
   * Skip, Escape and close keep only the shared aggregate counts.
   */
  close(reason = 'close') {
    if (!this.root) return;
    const why = typeof reason === 'string' ? reason : 'close';
    let summary = null;
    if (this.kind === 'memorial' && !this.recorded) {
      this.recorded = true;
      const line = why === 'submit' && typeof this.input?.value === 'string'
        ? this.input.value.replace(/[\r\n\u2028\u2029]+/g, ' ').trim()
        : '';
      let completedAt = this.data.completedAt;
      if (!completedAt) {
        try {
          completedAt = isoDate(typeof this.options.now === 'function' ? this.options.now() : new Date());
        } catch {
          completedAt = null;
        }
      }
      summary = Object.freeze({
        participantCount: this.data.participantCount,
        sharedQuietCount: this.data.sharedQuietCount,
        durationMinutes: this.data.durationMinutes,
        reflectionLine: line,
        completedAt: completedAt || new Date().toISOString()
      });
    }

    const callbacks = { ...this.options };
    this._teardown();

    if (summary) qcInvoke(callbacks.onRecordSharedQuietSummary, summary);
    if (this.kind === 'welcome' && why === 'enter') {
      if (typeof callbacks.onEnterQuietly === 'function') qcInvoke(callbacks.onEnterQuietly);
      else qcInvoke(callbacks.onJoinQuietly);
    }
    if (this.kind === 'welcome' && why === 'look-around') {
      if (typeof callbacks.onLookAround === 'function') {
        qcInvoke(callbacks.onLookAround);
      } else {
        qcInvoke(() => showRegisteredQuietCircleMainPanel(this.doc));
      }
    }
    qcInvoke(callbacks.onClose, { reason: why });
  }

  _teardown() {
    if (this.popEscape) {
      this.popEscape();
      this.popEscape = null;
    }
    this.listeners.clear();
    if (this.i18n) {
      // Preserve the current explicit locale across a later reopen.
      this.i18n.destroy();
      this.i18n = null;
    }
    if (this.input) {
      this.input.value = '';
      this.input = null;
    }
    if (this.root) {
      if (this.root.parentNode) this.root.parentNode.removeChild(this.root);
      else this.root.remove?.();
      this.root = null;
    }
    const layers = this.activeContainer ? mountedLayers.get(this.activeContainer) : null;
    if (layers && layers.get(this.kind) === this) {
      layers.delete(this.kind);
      if (!layers.size) mountedLayers.delete(this.activeContainer);
    }
    this.activeContainer = null;
    this.bindings = [];
    this.focusables = [];
    this.panel = null;
    const previous = this.previousFocus;
    this.previousFocus = null;
    if (previous && previous !== this.doc.body && previous.isConnected !== false) {
      try { previous.focus?.({ preventScroll: true }); } catch { /* detached focus target */ }
    }
  }

  /** Unmount without recording or notifying, for navigation or replacement. */
  destroy() {
    if (this.root) this._teardown();
    this.destroyed = true;
    this.listeners.clear();
    for (const key of Object.keys(this.options)) this.options[key] = null;
  }
}

function pickPrivate(source) {
  const out = {};
  for (const key of ['confideText', 'journalText', 'crisisText', 'privateNote', 'diaryText']) {
    if (key in source) out[key] = source[key];
  }
  return out;
}

export class QuietCircleWelcomeUI extends QuietCircleLayer {
  constructor(options = {}) { super('welcome', options); }
}

export class QuietCircleMemorialUI extends QuietCircleLayer {
  constructor(options = {}) { super('memorial', options); }
}

/** Creates and opens the welcome layer. Pass autoOpen: false to open later. */
export function createQuietCircleWelcomeModal(options = {}) {
  const modal = new QuietCircleWelcomeUI(options);
  if (options.autoOpen !== false) modal.open();
  return modal;
}

/** Creates and opens the shared memorial. Pass autoOpen: false to open later. */
export function createQuietCircleMemorialModal(options = {}) {
  const modal = new QuietCircleMemorialUI(options);
  if (options.autoOpen !== false) modal.open();
  return modal;
}
