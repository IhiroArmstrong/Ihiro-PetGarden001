/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T151-K2c · Quiet Wisdom static wallpaper preview and settings card.
 * An inline warm rice-paper settings card: live 16:10 preview of the Quiet Wisdom
 * wallpaper, selectable paper-tone and whitespace presets, and three actions
 * (set as desktop wallpaper, reveal in Finder, restore default).
 * Purely additive: not mounted anywhere yet. Actions go to caller callbacks, or
 * fall back to optional desktop shell methods; when neither is available the card
 * shows a gentle localized notice and never exposes raw errors.
 * No storage, no network.
 */

import slice from '../locales/slices/quiet-wisdom-wallpaper-card.json' with { type: 'json' };
import { getLocale, onLocaleChange } from '../locales/i18n.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_TEXT,
  PRIMARY_BTN_BORDER,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const QUIET_WISDOM_WALLPAPER_CARD_CLASS = 'qww-card';
export const QUIET_WISDOM_WALLPAPER_KEY_PREFIX = 'QUIET_WISDOM_WALLPAPER_CARD_';

/** Warm paper-tone presets for the preview surface. */
export const QUIET_WISDOM_WALLPAPER_PALETTES = Object.freeze({
  'warm-rice': Object.freeze({
    id: 'warm-rice',
    labelKey: 'PALETTE_WARM_RICE',
    surface: 'linear-gradient(160deg, #fffaf1 0%, #f8efdc 55%, #f2e5cc 100%)',
    ink: '#3a2f26',
    muted: '#6a5644',
    accent: 'rgba(165, 130, 46, 0.55)',
    swatch: '#f6ecd8'
  }),
  'morning-mist': Object.freeze({
    id: 'morning-mist',
    labelKey: 'PALETTE_MORNING_MIST',
    surface: 'linear-gradient(160deg, #fbf8f3 0%, #f1ebe2 55%, #e7dfd3 100%)',
    ink: '#3d342c',
    muted: '#6d5f52',
    accent: 'rgba(150, 128, 96, 0.5)',
    swatch: '#eee7dc'
  }),
  'soft-parchment': Object.freeze({
    id: 'soft-parchment',
    labelKey: 'PALETTE_SOFT_PARCHMENT',
    surface: 'linear-gradient(160deg, #f9f1e1 0%, #f1e3c9 55%, #e8d6b6 100%)',
    ink: '#3a2f26',
    muted: '#6a5644',
    accent: 'rgba(165, 130, 46, 0.62)',
    swatch: '#efe0c4'
  })
});
export const QUIET_WISDOM_WALLPAPER_PALETTE_IDS = Object.freeze(Object.keys(QUIET_WISDOM_WALLPAPER_PALETTES));

/** Whitespace presets: padding as a share of the preview width. */
export const QUIET_WISDOM_WALLPAPER_MARGINS = Object.freeze({
  generous: Object.freeze({ id: 'generous', labelKey: 'MARGIN_GENEROUS', padding: '14% 16%' }),
  balanced: Object.freeze({ id: 'balanced', labelKey: 'MARGIN_BALANCED', padding: '10% 11%' }),
  compact: Object.freeze({ id: 'compact', labelKey: 'MARGIN_COMPACT', padding: '6% 7%' })
});
export const QUIET_WISDOM_WALLPAPER_MARGIN_IDS = Object.freeze(Object.keys(QUIET_WISDOM_WALLPAPER_MARGINS));

export const QUIET_WISDOM_WALLPAPER_DEFAULTS = Object.freeze({
  palette: 'warm-rice',
  margin: 'balanced'
});

const MAX_QUOTE_LENGTH = 280;
const MAX_ATTRIBUTION_LENGTH = 80;
const QUOTE_KEYS = ['quote', 'text', 'wisdom', 'wisdomLine'];
const ATTRIBUTION_KEYS = ['attribution', 'tagline'];

/** @param {unknown} value */
export function normalizeQuietWisdomWallpaperLocale(value) {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw.startsWith('ja')) return 'ja';
  if (raw.startsWith('zh')) return 'zh';
  return 'en';
}

function cleanLine(value, max) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text;
}

function firstString(obj, keys) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(obj, key) && typeof obj[key] === 'string') return obj[key];
  }
  return undefined;
}

function element(doc, tag, className = '', text = '') {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  if (text !== '') el.textContent = String(text);
  return el;
}

function createListeners() {
  const entries = [];
  return {
    add(target, type, fn) {
      if (!target?.addEventListener) return;
      target.addEventListener(type, fn);
      entries.push([target, type, fn]);
    },
    clear() {
      for (const [target, type, fn] of entries.splice(0)) target.removeEventListener?.(type, fn);
    }
  };
}

export function quietWisdomWallpaperCardCss() {
  const c = '.' + QUIET_WISDOM_WALLPAPER_CARD_CLASS;
  return `
${c} {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  min-width: 0;
  max-width: 560px;
  margin: 0;
  padding: 20px 22px;
  border-radius: 22px;
  border: 1px solid rgba(165, 130, 46, 0.28);
  background: linear-gradient(180deg, rgba(255, 252, 245, 0.90) 0%, rgba(250, 243, 228, 0.86) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: 0 10px 28px rgba(142, 110, 33, 0.10), 0 0 18px rgba(198, 164, 91, 0.10);
  color: #3a2f26;
  font-family: var(--font-family, system-ui, -apple-system, sans-serif);
  font-size: 14px;
  line-height: 1.45;
  box-sizing: border-box;
}
${c} *, ${c} *::before, ${c} *::after { box-sizing: border-box; }
${c} .qww-head { display: flex; flex-direction: column; gap: 4px; }
${c} .qww-title { margin: 0; font-size: 19px; font-weight: 600; line-height: 1.3; color: #3a2f26; }
${c} .qww-subtitle { margin: 0; color: #6a5644; font-size: 13px; }
${c} .qww-preview {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid rgba(165, 130, 46, 0.28);
  text-align: center;
  transition: background 180ms ease, padding 180ms ease;
}
${c} .qww-quote {
  margin: 0;
  max-width: 100%;
  font-size: clamp(15px, 2.2vw, 22px);
  font-weight: 500;
  line-height: 1.5;
  letter-spacing: 0.01em;
  overflow-wrap: anywhere;
}
${c} .qww-rule { display: block; width: 44px; height: 1px; }
${c} .qww-attribution { margin: 0; font-size: 12px; letter-spacing: 0.04em; overflow-wrap: anywhere; }
${c} .qww-group { display: flex; flex-direction: column; gap: 6px; margin: 0; }
${c} .qww-group-label { margin: 0; font-size: 13px; font-weight: 600; color: #5c4b3c; }
${c} .qww-options { display: flex; flex-wrap: wrap; gap: 8px; }
${c} .qww-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 34px;
  padding: 6px 13px;
  border-radius: 999px;
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
${c} .qww-chip:hover { background: ${SECONDARY_BTN_BG_HOVER}; }
${c} .qww-chip[aria-pressed="true"] {
  border-color: rgba(165, 130, 46, 0.72);
  background: rgba(246, 232, 200, 0.92);
  box-shadow: inset 0 0 0 1px rgba(165, 130, 46, 0.35);
}
${c} .qww-swatch {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1px solid rgba(139, 115, 85, 0.35);
}
${c} .qww-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
${c} .qww-btn {
  min-height: 38px;
  padding: 8px 18px;
  border-radius: 999px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 160ms ease, opacity 160ms ease;
}
${c} .qww-btn:disabled { cursor: default; opacity: 0.68; }
${c} .qww-primary {
  border: 1px solid ${PRIMARY_BTN_BORDER};
  background: ${PRIMARY_BTN_BG};
  color: ${PRIMARY_BTN_TEXT};
}
${c} .qww-primary:hover:not(:disabled) { background: ${PRIMARY_BTN_BG_HOVER}; }
${c} .qww-secondary {
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  font-weight: 500;
}
${c} .qww-secondary:hover:not(:disabled) { background: ${SECONDARY_BTN_BG_HOVER}; }
${c} .qww-btn:focus-visible, ${c} .qww-chip:focus-visible {
  outline: 2px solid rgba(165, 130, 46, 0.7);
  outline-offset: 2px;
}
${c} .qww-status { margin: 0; min-height: 1.2em; font-size: 13px; color: #6a5644; }
${c} .qww-status[data-tone="notice"] { color: #7a5a2a; }
`;
}

const mountedCards = new WeakMap();

export class QuietWisdomWallpaperCardUI {
  constructor(containerOrOptions = null, options = {}) {
    let container = containerOrOptions;
    let opts = options || {};
    if (
      container &&
      typeof container === 'object' &&
      !container.ownerDocument &&
      typeof container.appendChild !== 'function' &&
      container.nodeType === undefined
    ) {
      opts = container;
      container = opts.container || opts.host || null;
    }
    const doc = opts.document || opts.doc || container?.ownerDocument ||
      (typeof document !== 'undefined' ? document : null);
    if (!doc) throw new Error('Quiet Wisdom wallpaper card requires a document');

    const previous = container ? mountedCards.get(container) : null;
    if (previous) previous.destroy();

    this.container = container || null;
    this.doc = doc;
    this.destroyed = false;
    this.listeners = createListeners();
    this.busy = null;
    this.statusKey = null;
    this.statusTone = 'info';
    this.pendingToken = 0;

    this.onApplyWallpaper = typeof opts.onApplyWallpaper === 'function' ? opts.onApplyWallpaper : null;
    this.onRevealInFinder = typeof opts.onRevealInFinder === 'function' ? opts.onRevealInFinder : null;
    this.onResetDefault = typeof opts.onResetDefault === 'function' ? opts.onResetDefault : null;
    this.windowObj = opts.windowObj || null;

    const initial = opts.state && typeof opts.state === 'object' ? { ...opts, ...opts.state } : opts;
    this.palette = QUIET_WISDOM_WALLPAPER_PALETTE_IDS.includes(initial.palette)
      ? initial.palette
      : QUIET_WISDOM_WALLPAPER_DEFAULTS.palette;
    this.margin = QUIET_WISDOM_WALLPAPER_MARGIN_IDS.includes(initial.margin)
      ? initial.margin
      : QUIET_WISDOM_WALLPAPER_DEFAULTS.margin;
    this.quote = cleanLine(firstString(initial, QUOTE_KEYS), MAX_QUOTE_LENGTH);
    const attribution = firstString(initial, ATTRIBUTION_KEYS);
    this.attribution = attribution === undefined ? null : cleanLine(attribution, MAX_ATTRIBUTION_LENGTH);
    this.showAttribution = initial.showAttribution !== false;

    this.i18n = this._createI18n(opts);

    const root = element(doc, 'section', QUIET_WISDOM_WALLPAPER_CARD_CLASS);
    root.setAttribute('data-testid', 'quiet-wisdom-wallpaper-card');
    this.root = root;
    this.element = root;
    root.appendChild(element(doc, 'style', '', quietWisdomWallpaperCardCss()));

    const head = element(doc, 'header', 'qww-head');
    this.heading = element(doc, 'h3', 'qww-title');
    this.subtitle = element(doc, 'p', 'qww-subtitle');
    head.appendChild(this.heading);
    head.appendChild(this.subtitle);
    root.appendChild(head);

    this.preview = element(doc, 'div', 'qww-preview');
    this.preview.setAttribute('role', 'img');
    this.preview.setAttribute('data-qww', 'preview');
    this.quoteEl = element(doc, 'p', 'qww-quote');
    this.quoteEl.setAttribute('data-qww', 'quote');
    this.ruleEl = element(doc, 'span', 'qww-rule');
    this.ruleEl.setAttribute('aria-hidden', 'true');
    this.attributionEl = element(doc, 'p', 'qww-attribution');
    this.attributionEl.setAttribute('data-qww', 'attribution');
    this.preview.appendChild(this.quoteEl);
    this.preview.appendChild(this.ruleEl);
    this.preview.appendChild(this.attributionEl);
    root.appendChild(this.preview);

    this.paletteGroup = this._presetGroup('palette', QUIET_WISDOM_WALLPAPER_PALETTE_IDS, (id) => {
      this._select('palette', id);
    }, true);
    this.marginGroup = this._presetGroup('margin', QUIET_WISDOM_WALLPAPER_MARGIN_IDS, (id) => {
      this._select('margin', id);
    }, false);
    root.appendChild(this.paletteGroup.wrap);
    root.appendChild(this.marginGroup.wrap);

    const actions = element(doc, 'div', 'qww-actions');
    this.applyButton = this._button('qww-btn qww-primary', 'apply');
    this.revealButton = this._button('qww-btn qww-secondary', 'reveal');
    this.resetButton = this._button('qww-btn qww-secondary', 'reset');
    actions.appendChild(this.applyButton);
    actions.appendChild(this.revealButton);
    actions.appendChild(this.resetButton);
    root.appendChild(actions);

    this.statusEl = element(doc, 'p', 'qww-status');
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.setAttribute('aria-live', 'polite');
    this.statusEl.setAttribute('data-qww', 'status');
    root.appendChild(this.statusEl);

    this.listeners.add(this.applyButton, 'click', () => { void this.apply(); });
    this.listeners.add(this.revealButton, 'click', () => { void this.reveal(); });
    this.listeners.add(this.resetButton, 'click', () => { void this.reset(); });

    if (this.container) {
      this.container.appendChild(root);
      mountedCards.set(this.container, this);
    }
    this._render();
  }

  _createI18n(options) {
    let locale = options.locale;
    let customT = typeof options.t === 'function' ? options.t : null;
    let get = typeof options.getLocale === 'function'
      ? options.getLocale
      : (typeof options.localeResolver === 'function' ? options.localeResolver : null);
    if (typeof locale === 'function') {
      get = locale;
      locale = undefined;
    }
    const current = () => {
      if (locale !== undefined && locale !== null) return normalizeQuietWisdomWallpaperLocale(locale);
      try {
        return normalizeQuietWisdomWallpaperLocale(get ? get() : getLocale());
      } catch {
        return 'en';
      }
    };
    const translate = (shortKey, params = {}) => {
      const key = QUIET_WISDOM_WALLPAPER_KEY_PREFIX + shortKey;
      const lang = current();
      let value = null;
      if (customT) {
        try {
          const custom = customT(key, params);
          if (typeof custom === 'string' && custom && custom !== key) value = custom;
        } catch {
          value = null;
        }
      }
      if (value === null) value = slice[lang]?.[key] ?? slice.en[key] ?? key;
      return String(value).replace(/\{(\w+)\}/g, (m, name) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : m
      );
    };
    let unsubscribe = null;
    if ((locale === undefined || locale === null) && !get) {
      try {
        const off = onLocaleChange(() => {
          if (!this.destroyed) this._render();
        });
        if (typeof off === 'function') unsubscribe = off;
      } catch {
        unsubscribe = null;
      }
    }
    return {
      current,
      translate,
      setLocale(next) {
        locale = next;
        unsubscribe?.();
        unsubscribe = null;
      },
      destroy() {
        unsubscribe?.();
        unsubscribe = null;
      }
    };
  }

  _button(className, name) {
    const btn = element(this.doc, 'button', className);
    btn.setAttribute('type', 'button');
    btn.type = 'button';
    btn.setAttribute('data-qww', name);
    return btn;
  }

  _presetGroup(kind, ids, onPick, withSwatch) {
    const wrap = element(this.doc, 'div', 'qww-group');
    const label = element(this.doc, 'p', 'qww-group-label');
    const list = element(this.doc, 'div', 'qww-options');
    list.setAttribute('role', 'group');
    list.setAttribute('data-qww', kind + '-options');
    wrap.appendChild(label);
    wrap.appendChild(list);
    const buttons = new Map();
    for (const id of ids) {
      const btn = this._button('qww-chip', kind + ':' + id);
      btn.setAttribute('data-' + kind, id);
      if (withSwatch) {
        const swatch = element(btn.ownerDocument || this.doc, 'span', 'qww-swatch');
        swatch.setAttribute('aria-hidden', 'true');
        swatch.style.background = QUIET_WISDOM_WALLPAPER_PALETTES[id].swatch;
        btn.appendChild(swatch);
      }
      btn.appendChild(element(this.doc, 'span', 'qww-chip-label'));
      this.listeners.add(btn, 'click', () => onPick(id));
      list.appendChild(btn);
      buttons.set(id, btn);
    }
    return { wrap, label, list, buttons };
  }

  _select(kind, id) {
    if (this.destroyed) return;
    if (kind === 'palette' && QUIET_WISDOM_WALLPAPER_PALETTE_IDS.includes(id)) this.palette = id;
    if (kind === 'margin' && QUIET_WISDOM_WALLPAPER_MARGIN_IDS.includes(id)) this.margin = id;
    if (!this.busy) this._setStatus(null);
    this._render();
  }

  _setStatus(key, tone = 'info') {
    this.statusKey = key;
    this.statusTone = tone;
  }

  _payload(action) {
    const tr = this.i18n.translate;
    return {
      action,
      palette: this.palette,
      margin: this.margin,
      quote: this.quote || tr('DEFAULT_QUOTE'),
      attribution: this.showAttribution
        ? (this.attribution === null ? tr('DEFAULT_ATTRIBUTION') : this.attribution)
        : '',
      locale: this.i18n.current(),
      aspectRatio: '16:10'
    };
  }

  _desktopMethod(names) {
    let win = this.windowObj;
    if (!win) {
      try {
        win = typeof window !== 'undefined' ? window : null;
      } catch {
        win = null;
      }
    }
    try {
      const shell = win?.desktopShell;
      if (!shell) return null;
      for (const name of names) {
        const fn = shell?.[name];
        if (typeof fn === 'function') return (...args) => fn.apply(shell, args);
      }
      return null;
    } catch {
      return null;
    }
  }

  async _run(action, callback, shellNames, keys) {
    if (this.destroyed || this.busy) return { ok: false, status: this.destroyed ? 'destroyed' : 'busy' };
    const payload = this._payload(action);
    let invoke = callback;
    if (!invoke) invoke = this._desktopMethod(shellNames);
    if (!invoke) {
      this._setStatus(keys.unavailable, 'notice');
      this._render();
      return { ok: false, status: 'unavailable' };
    }
    const token = ++this.pendingToken;
    this.busy = action;
    this._setStatus(keys.pending);
    this._render();
    let outcome;
    try {
      const result = await invoke(payload);
      if (result === false || (result && typeof result === 'object' && (result.ok === false || result.status === 'failed'))) {
        outcome = result && typeof result === 'object' && result.status === 'unavailable' ? 'unavailable' : 'failed';
      } else if (result && typeof result === 'object' && result.status === 'unavailable') {
        outcome = 'unavailable';
      } else {
        outcome = 'done';
      }
    } catch {
      outcome = 'failed';
    }
    if (this.destroyed || token !== this.pendingToken) return { ok: false, status: 'destroyed' };
    this.busy = null;
    if (outcome === 'done') this._setStatus(keys.done);
    else if (outcome === 'unavailable') this._setStatus(keys.unavailable, 'notice');
    else this._setStatus(keys.failed, 'notice');
    this._render();
    return { ok: outcome === 'done', status: outcome === 'done' ? keys.doneStatus : outcome };
  }

  /** Set the current preview as the desktop wallpaper. */
  apply() {
    return this._run('apply', this.onApplyWallpaper, ['applyQuietWisdomWallpaper'], {
      pending: 'APPLYING',
      done: 'STATUS_APPLIED',
      doneStatus: 'applied',
      unavailable: 'STATUS_UNAVAILABLE',
      failed: 'STATUS_FAILED'
    });
  }

  /** Reveal the saved wallpaper file in Finder. */
  reveal() {
    return this._run('reveal', this.onRevealInFinder, ['revealQuietWisdomWallpaperInFinder', 'revealInFinder'], {
      pending: 'REVEALING',
      done: 'STATUS_REVEALED',
      doneStatus: 'revealed',
      unavailable: 'STATUS_REVEAL_UNAVAILABLE',
      failed: 'STATUS_FAILED'
    });
  }

  /** Restore the default paper tone and whitespace, then notify the caller if asked. */
  async reset() {
    if (this.destroyed || this.busy) return { ok: false, status: this.destroyed ? 'destroyed' : 'busy' };
    this.palette = QUIET_WISDOM_WALLPAPER_DEFAULTS.palette;
    this.margin = QUIET_WISDOM_WALLPAPER_DEFAULTS.margin;
    const payload = this._payload('reset');
    if (!this.onResetDefault) {
      this._setStatus('STATUS_RESET');
      this._render();
      return { ok: true, status: 'reset' };
    }
    const token = ++this.pendingToken;
    this.busy = 'reset';
    this._render();
    let failed = false;
    try {
      const result = await this.onResetDefault(payload);
      failed = result === false || (result && typeof result === 'object' && result.ok === false);
    } catch {
      failed = true;
    }
    if (this.destroyed || token !== this.pendingToken) return { ok: false, status: 'destroyed' };
    this.busy = null;
    this._setStatus(failed ? 'STATUS_FAILED' : 'STATUS_RESET', failed ? 'notice' : 'info');
    this._render();
    return { ok: !failed, status: failed ? 'failed' : 'reset' };
  }

  /** Patch quote, attribution, palette, margin or locale. Unknown presets are ignored. */
  update(next = {}) {
    if (this.destroyed || !next || typeof next !== 'object') return this;
    if ('locale' in next && next.locale !== undefined && next.locale !== null) this.i18n.setLocale(next.locale);
    if (QUIET_WISDOM_WALLPAPER_PALETTE_IDS.includes(next.palette)) this.palette = next.palette;
    if (QUIET_WISDOM_WALLPAPER_MARGIN_IDS.includes(next.margin)) this.margin = next.margin;
    const quote = firstString(next, QUOTE_KEYS);
    if (quote !== undefined) this.quote = cleanLine(quote, MAX_QUOTE_LENGTH);
    const attribution = firstString(next, ATTRIBUTION_KEYS);
    if (attribution !== undefined) this.attribution = cleanLine(attribution, MAX_ATTRIBUTION_LENGTH);
    if (typeof next.showAttribution === 'boolean') this.showAttribution = next.showAttribution;
    this._render();
    return this;
  }

  setLocale(locale) {
    if (this.destroyed) return this;
    this.i18n.setLocale(locale);
    this._render();
    return this;
  }

  getSnapshot() {
    const payload = this._payload('snapshot');
    return {
      palette: this.palette,
      margin: this.margin,
      quote: payload.quote,
      attribution: payload.attribution,
      locale: payload.locale,
      busy: this.busy,
      status: this.statusKey,
      destroyed: this.destroyed
    };
  }

  _render() {
    if (this.destroyed) return;
    const tr = this.i18n.translate;
    const lang = this.i18n.current();
    this.root.setAttribute('lang', lang);
    this.root.setAttribute('aria-label', tr('TITLE'));
    this.root.setAttribute('aria-busy', String(Boolean(this.busy)));
    this.heading.textContent = tr('TITLE');
    this.subtitle.textContent = tr('SUBTITLE');

    const palette = QUIET_WISDOM_WALLPAPER_PALETTES[this.palette];
    const margin = QUIET_WISDOM_WALLPAPER_MARGINS[this.margin];
    this.preview.style.background = palette.surface;
    this.preview.style.borderColor = palette.accent;
    this.preview.style.padding = margin.padding;
    this.preview.setAttribute('data-palette', this.palette);
    this.preview.setAttribute('data-margin', this.margin);
    const quote = this.quote || tr('DEFAULT_QUOTE');
    const attribution = this.attribution === null ? tr('DEFAULT_ATTRIBUTION') : this.attribution;
    this.preview.setAttribute('aria-label', tr('PREVIEW_LABEL') + ': ' + quote);
    this.quoteEl.textContent = quote;
    this.quoteEl.style.color = palette.ink;
    this.ruleEl.style.background = palette.accent;
    this.attributionEl.textContent = attribution;
    this.attributionEl.style.color = palette.muted;
    this.attributionEl.hidden = !this.showAttribution || !attribution;
    this.ruleEl.hidden = this.attributionEl.hidden;

    this.paletteGroup.label.textContent = tr('PALETTE_LABEL');
    this.paletteGroup.list.setAttribute('aria-label', tr('PALETTE_LABEL'));
    for (const [id, btn] of this.paletteGroup.buttons) {
      const label = tr(QUIET_WISDOM_WALLPAPER_PALETTES[id].labelKey);
      btn.children[btn.children.length - 1].textContent = label;
      btn.setAttribute('aria-pressed', String(id === this.palette));
      btn.setAttribute('aria-label', tr('PALETTE_LABEL') + ': ' + label);
    }
    this.marginGroup.label.textContent = tr('MARGIN_LABEL');
    this.marginGroup.list.setAttribute('aria-label', tr('MARGIN_LABEL'));
    for (const [id, btn] of this.marginGroup.buttons) {
      const label = tr(QUIET_WISDOM_WALLPAPER_MARGINS[id].labelKey);
      btn.children[btn.children.length - 1].textContent = label;
      btn.setAttribute('aria-pressed', String(id === this.margin));
      btn.setAttribute('aria-label', tr('MARGIN_LABEL') + ': ' + label);
    }

    this.applyButton.textContent = tr(this.busy === 'apply' ? 'APPLYING' : 'APPLY');
    this.revealButton.textContent = tr(this.busy === 'reveal' ? 'REVEALING' : 'REVEAL');
    this.resetButton.textContent = tr('RESET');
    for (const btn of [this.applyButton, this.revealButton, this.resetButton]) {
      btn.disabled = Boolean(this.busy);
    }
    this.applyButton.setAttribute('aria-label', tr('APPLY'));
    this.revealButton.setAttribute('aria-label', tr('REVEAL'));
    this.resetButton.setAttribute('aria-label', tr('RESET'));

    this.statusEl.textContent = this.statusKey ? tr(this.statusKey) : '';
    this.statusEl.setAttribute('data-tone', this.statusTone);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.pendingToken += 1;
    this.busy = null;
    this.listeners.clear();
    this.i18n?.destroy();
    this.onApplyWallpaper = null;
    this.onRevealInFinder = null;
    this.onResetDefault = null;
    if (this.container && mountedCards.get(this.container) === this) mountedCards.delete(this.container);
    if (this.root.parentNode) this.root.parentNode.removeChild(this.root);
    else this.root.remove?.();
  }
}

/**
 * Create and mount the Quiet Wisdom wallpaper settings card.
 * @param {Element | object | null} container
 * @param {object} [options]
 */
export function createQuietWisdomWallpaperCardUI(container, options) {
  return new QuietWisdomWallpaperCardUI(container, options);
}
