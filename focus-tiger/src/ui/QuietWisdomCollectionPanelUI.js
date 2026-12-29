/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153-K2d — independent private Quiet Wisdom collection panel.
 * The caller injects a reader for the collection of words the user confirmed.
 * This component never reads or writes browser storage and offers no sharing.
 */

import slice from '../locales/slices/quiet-wisdom-collection-panel.json' with { type: 'json' };
import { isInnerMirrorCrisis } from '../core/innerMirror/innerMirrorCrisis.js';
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

/** @typedef {{ id: string, text: string, createdAt: string, aspect: '4:5' | '16:10' }} QuietWisdomPanelCard */

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
let instanceCount = 0;

/** @param {any} value */
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
/** @param {any} value @param {string} key */
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
/** @param {any} value */
const isThenable = (value) => value !== null && (typeof value === 'object' || typeof value === 'function') && typeof value.then === 'function';

/** @param {any} locale */
function normalizeLocale(locale) {
  try {
    const value = typeof locale === 'function' ? locale() : locale;
    const tag = String(value || 'en').toLowerCase();
    if (tag.startsWith('ja')) return 'ja';
    if (tag.startsWith('zh')) return 'zh';
  } catch {
    /* default to English */
  }
  return 'en';
}

/** @param {unknown} value */
function validTime(value) {
  if (typeof value !== 'string' || !ISO_TIME.test(value)) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/**
 * Saved collection records are { id, text, createdAt, aspect }. The collection
 * store writes these only after explicit confirmation and does not keep the
 * confirmation flags. Any explicit unconfirmed or draft marker excludes a row.
 *
 * @param {unknown} raw
 * @param {{ locale?: string, checkCrisis?: (input: any) => boolean }} [options]
 * @returns {ReadonlyArray<Readonly<QuietWisdomPanelCard>>}
 */
export function selectQuietWisdomCollectionCards(raw, options = {}) {
  /** @type {Array<Readonly<QuietWisdomPanelCard>>} */
  const cards = [];
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(data)) return Object.freeze(cards);
    const locale = normalizeLocale(options.locale);
    const seen = new Set();
    /** @param {any} input */
    const safe = (input) => {
      try {
        if (isInnerMirrorCrisis(input) !== false) {
          return false;
        }
        if (options.checkCrisis !== undefined) {
          return options.checkCrisis({ ...input }) === false;
        }
        return true;
      } catch {
        return false;
      }
    };
    for (const row of data) {
      try {
        if (!isObject(row)) continue;
        if (own(row, 'confirmed') && row.confirmed !== true) continue;
        if (own(row, 'userConfirmed') && row.userConfirmed !== true) continue;
        if (own(row, 'draft') && row.draft !== false) continue;
        if (own(row, 'saved') && row.saved !== true) continue;
        if (typeof row.id !== 'string' || !row.id.trim()) continue;
        if (typeof row.text !== 'string' || !row.text.trim()) continue;
        if (row.aspect !== '4:5' && row.aspect !== '16:10') continue;
        const createdAt = validTime(row.createdAt);
        if (!createdAt) continue;
        const id = row.id.trim();
        const text = row.text.trim();
        if (seen.has(id)) continue;
        if (own(row, 'semanticCrisis') && typeof row.semanticCrisis !== 'boolean') continue;
        if (own(row, 'route') && typeof row.route !== 'string') continue;
        const input = {
          text,
          locale,
          ...(own(row, 'semanticCrisis') ? { semanticCrisis: row.semanticCrisis } : {}),
          ...(own(row, 'route') ? { route: row.route } : {})
        };
        if (!safe(input) || !safe({ text: id, locale })) continue;
        seen.add(id);
        cards.push(Object.freeze({ id, text, createdAt, aspect: row.aspect }));
      } catch {
        /* Exclude a row that cannot be checked. */
      }
    }
  } catch {
    return Object.freeze([]);
  }
  cards.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return Object.freeze(cards);
}

export function quietWisdomCollectionPanelCss() {
  return [
    '& , & * { box-sizing: border-box; }',
    '& { width: 100%; max-width: 880px; min-width: 0; }',
    '& { color: #4a3b2d; font-family: inherit; line-height: 1.6; }',
    '& .qwc-panel {',
    '  display: flex; flex-direction: column; gap: 18px;',
    '  max-height: calc(100vh - 48px); min-width: 0; padding: 28px;',
    '  border: 1px solid rgba(165, 130, 86, 0.26); border-radius: 24px;',
    '  background: linear-gradient(180deg, rgba(255, 252, 245, 0.94), rgba(250, 243, 228, 0.94));',
    '  backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);',
    '  box-shadow: 0 8px 28px rgba(112, 86, 52, 0.10);',
    '}',
    '& [hidden] { display: none !important; }',
    '& h2, & p, & ul { margin: 0; }',
    '& h2 { font-size: 24px; font-weight: 600; line-height: 1.4; }',
    '& .qwc-header { display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }',
    '& .qwc-muted { color: #6b5744; font-size: 14px; }',
    '& .qwc-body { overflow-y: auto; overflow-x: hidden; min-height: 0; padding: 3px; flex: 0 1 auto; }',
    '& .qwc-list { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }',
    '& .qwc-card {',
    '  display: flex; flex-direction: column; gap: 16px; min-width: 0; padding: 20px;',
    '  border: 1px solid rgba(165, 130, 86, 0.20); border-radius: 18px;',
    '  background: rgba(255, 252, 245, 0.72);',
    '}',
    '& .qwc-text { flex: 1; white-space: pre-wrap; font-size: 17px; line-height: 1.85; }',
    '& .qwc-meta { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }',
    '& .qwc-confirm { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid rgba(165, 130, 86, 0.20); padding-top: 12px; }',
    '& .qwc-actions { display: flex; flex-wrap: wrap; gap: 8px; }',
    '& .qwc-empty { padding: 48px 24px; text-align: center; border: 1px solid rgba(165, 130, 86, 0.16); border-radius: 18px; background: rgba(248, 241, 226, 0.55); color: #6b5744; }',
    '& .qwc-footer { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 12px; flex-shrink: 0; }',
    '& .qwc-status { flex: 1 1 200px; color: #6b5744; font-size: 14px; }',
    '& .qwc-status:empty { display: none; }',
    '& p, & h2, & time, & button { word-break: normal; overflow-wrap: break-word; }',
    '&:lang(ja) p, &:lang(ja) h2, &:lang(ja) time, &:lang(ja) button {',
    '  word-break: normal; word-break: auto-phrase; line-break: strict; overflow-wrap: normal;',
    '}',
    '& button {',
    '  appearance: none; -webkit-appearance: none; font-family: inherit;',
    '  font-size: 14px; font-weight: 500; line-height: 1.4; min-height: 36px;',
    '  padding: 7px 16px; border-radius: 12px; cursor: pointer; max-width: 100%;',
    '}',
    '& button.qwc-primary {',
    '  background: ' + PRIMARY_BTN_BG + '; color: ' + PRIMARY_BTN_TEXT + ';',
    '  border: 1px solid ' + PRIMARY_BTN_BORDER + '; font-weight: 600;',
    '}',
    '& button.qwc-primary:hover:not(:disabled) { background: ' + PRIMARY_BTN_BG_HOVER + '; }',
    '& button.qwc-secondary {',
    '  background: ' + SECONDARY_BTN_BG + '; color: ' + SECONDARY_BTN_TEXT + ';',
    '  border: 1px solid ' + SECONDARY_BTN_BORDER + ';',
    '  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);',
    '}',
    '& button.qwc-secondary:hover:not(:disabled) { background: ' + SECONDARY_BTN_BG_HOVER + '; }',
    '& button:focus-visible { outline: 2px solid rgb(142, 110, 33); outline-offset: 2px; }',
    '& button:disabled { cursor: default; opacity: 0.65; }',
    '& { container-type: inline-size; }',
    '@container (max-width: 580px) { & .qwc-list { grid-template-columns: minmax(0, 1fr); } }',
    '@media (max-width: 640px) {',
    '  & .qwc-panel { padding: 16px; }',
    '  & .qwc-list { grid-template-columns: minmax(0, 1fr); }',
    '}'
  ].join('\n').replaceAll('&', '.qwc-collection');
}

/**
 * Create an inline, closable private panel. Opens and reads immediately.
 *
 * @param {any} container Mount point.
 * @param {object} [options]
 * @param {() => any} [options.readCollection] Returns saved confirmed records as an array,
 *   a serialized JSON array, or a promise of either. For the Quiet Wisdom store, pass () => store.list().
 * @param {(id: string) => any} [options.onDelete] Caller performs deletion. Return false or { ok: false } on failure.
 * @param {() => void} [options.onClose]
 * @param {string | (() => string)} [options.locale]
 * @param {(input: any) => boolean} [options.checkCrisis] Additional restrictive crisis check.
 * @param {any} [options.document]
 */
export function createQuietWisdomCollectionPanelUI(container, options = {}) {
  let opts = options || {};
  const doc = opts.document || container?.ownerDocument || globalThis.document;
  if (!doc) throw new TypeError('quiet_wisdom_collection_document_required');

  instanceCount += 1;
  const prefix = 'qwc-collection-' + instanceCount;
  let localeSource = opts.locale;
  /** @type {ReadonlyArray<Readonly<QuietWisdomPanelCard>>} */
  let cards = Object.freeze([]);
  let closed = false;
  let loading = false;
  let generation = 0;
  /** @type {string | null} */
  let confirming = null;
  /** @type {string | null} */
  let deleting = null;
  let statusKey = '';
  const previousFocus = doc.activeElement || null;

  /** @param {string} tag @param {string} [className] @param {string} [text] */
  const el = (tag, className = '', text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const locale = () => normalizeLocale(
    localeSource !== undefined ? localeSource : doc.documentElement?.getAttribute?.('lang')
  );
  /** @param {string} key */
  const t = (key) => {
    const lang = /** @type {'en' | 'ja' | 'zh'} */ (locale());
    const dict = /** @type {Record<string, string>} */ (slice[lang]);
    return dict['QUIET_WISDOM_COLLECTION_' + key] || '';
  };

  const root = el('div', 'qwc-collection');
  const panel = el('section', 'qwc-panel');
  panel.setAttribute('aria-labelledby', prefix + '-title');

  /** @param {string} action @param {string} label @param {() => void} fn @param {boolean} [primary] @param {string} [id] */
  function button(action, label, fn, primary = false, id = '') {
    const b = el('button', primary ? 'qwc-primary' : 'qwc-secondary', label);
    b.setAttribute('type', 'button');
    b.type = 'button';
    b.setAttribute('data-action', action);
    b.setAttribute('data-focus', JSON.stringify([action, id]));
    b.addEventListener('click', (/** @type {any} */ event) => {
      if (closed || b.disabled) return;
      if (event?.defaultPrevented) return;
      fn();
    });
    return b;
  }

  function formatDate(iso) {
    try {
      const lang = locale();
      return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : lang, {
        year: 'numeric', month: 'long', day: 'numeric'
      }).format(new Date(iso));
    } catch {
      return '';
    }
  }

  /** @param {any} node @returns {any[]} */
  function buttons(node) {
    const out = [];
    for (const child of Array.from(node.children || /** @type {any} */ ([]))) {
      if (child.tagName === 'BUTTON') out.push(child);
      out.push(...buttons(child));
    }
    return out;
  }

  /** @param {string} action @param {string} [id] */
  function focusAction(action, id = '') {
    const key = JSON.stringify([action, id]);
    const target = buttons(panel).find((b) => b.getAttribute('data-focus') === key && !b.disabled);
    (target || buttons(panel).find((b) => b.getAttribute('data-action') === 'close'))?.focus?.();
  }

  /** @param {string} [focus] */
  function render(focus) {
    if (closed) return;
    const active = doc.activeElement;
    const previous = active && buttons(panel).includes(active) ? active.getAttribute('data-focus') : null;
    const bodyScroll = panel.querySelector?.('.qwc-body')?.scrollTop || 0;
    root.setAttribute('lang', locale());
    root.textContent = '';
    panel.textContent = '';
    const style = el('style', '', quietWisdomCollectionPanelCss());
    root.appendChild(style);
    root.appendChild(panel);

    const header = el('div', 'qwc-header');
    const title = el('h2', '', t('TITLE'));
    title.setAttribute('id', prefix + '-title');
    header.appendChild(title);
    header.appendChild(el('p', 'qwc-muted', t('PRIVACY')));
    panel.appendChild(header);

    const body = el('div', 'qwc-body');
    body.setAttribute('aria-busy', loading ? 'true' : 'false');
    if (loading) {
      const p = el('p', 'qwc-empty', t('LOADING'));
      p.setAttribute('role', 'status');
      body.appendChild(p);
    } else if (cards.length === 0) {
      body.appendChild(el('p', 'qwc-empty', t('EMPTY')));
    } else {
      const list = el('ul', 'qwc-list');
      cards.forEach((card, index) => {
        const item = el('li', 'qwc-card');
        const text = el('p', 'qwc-text', card.text);
        text.setAttribute('id', prefix + '-text-' + index);
        item.appendChild(text);
        const meta = el('div', 'qwc-meta');
        const time = el('time', 'qwc-muted', formatDate(card.createdAt));
        time.setAttribute('datetime', card.createdAt);
        meta.appendChild(time);
        if (typeof opts.onDelete === 'function' && confirming !== card.id) {
          const del = button('delete', t('DELETE'), () => {
            if (deleting !== null) return;
            confirming = card.id;
            statusKey = '';
            render();
            focusAction('keep', card.id);
          }, false, card.id);
          del.setAttribute('aria-describedby', prefix + '-text-' + index);
          del.disabled = deleting !== null;
          meta.appendChild(del);
        }
        item.appendChild(meta);
        if (typeof opts.onDelete === 'function' && confirming === card.id) {
          const confirm = el('div', 'qwc-confirm');
          confirm.appendChild(el('p', 'qwc-muted', t('DELETE_CONFIRM')));
          const actions = el('div', 'qwc-actions');
          const keep = button('keep', t('KEEP'), () => {
            confirming = null;
            render();
            focusAction('delete', card.id);
          }, true, card.id);
          const remove = button('confirm-delete', t('DELETE_YES'), () => {
            void deleteCard(card.id);
          }, false, card.id);
          keep.disabled = remove.disabled = deleting !== null;
          remove.setAttribute('aria-describedby', prefix + '-text-' + index);
          actions.appendChild(keep);
          actions.appendChild(remove);
          confirm.appendChild(actions);
          item.appendChild(confirm);
        }
        list.appendChild(item);
      });
      body.appendChild(list);
    }
    panel.appendChild(body);
    const footer = el('div', 'qwc-footer');
    const status = el('p', 'qwc-status', statusKey ? t(statusKey) : '');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    footer.appendChild(status);
    footer.appendChild(button('close', t('CLOSE'), () => close(), true));
    panel.appendChild(footer);
    body.scrollTop = bodyScroll;

    if (focus) {
      focusAction(focus);
    } else if (previous) {
      const target = buttons(panel).find((b) => b.getAttribute('data-focus') === previous && !b.disabled);
      if (target) target.focus?.();
      else focusAction('close');
    }
  }

  /** @param {unknown} raw */
  function accept(raw) {
    loading = false;
    cards = selectQuietWisdomCollectionCards(raw, {
      locale: locale(),
      ...(opts.checkCrisis !== undefined ? { checkCrisis: opts.checkCrisis } : {})
    });
    render();
  }

  function refresh() {
    if (closed) return Promise.resolve();
    generation += 1;
    const current = generation;
    cards = Object.freeze([]);
    confirming = null;
    try {
      if (typeof opts.readCollection !== 'function') {
        accept(null);
        return Promise.resolve();
      }
      const result = opts.readCollection();
      if (isThenable(result)) {
        loading = true;
        render();
        return Promise.resolve(result).then(
          (value) => { if (!closed && current === generation) accept(value); },
          () => { if (!closed && current === generation) accept(null); }
        );
      }
      accept(result);
    } catch {
      if (!closed && current === generation) accept(null);
    }
    return Promise.resolve();
  }

  /** @param {string} id */
  async function deleteCard(id) {
    if (closed || deleting !== null || confirming !== id) return;
    if (typeof opts.onDelete !== 'function' || !cards.some((card) => card.id === id)) return;
    deleting = id;
    statusKey = '';
    render();
    let ok = false;
    try {
      const result = await opts.onDelete(id);
      ok = result !== false && !(isObject(result) && result.ok === false);
    } catch {
      ok = false;
    }
    deleting = null;
    if (closed) return;
    if (ok) {
      // Re-read so the displayed collection always reflects the caller's data
      // and passes the safety checks again.
      statusKey = 'DELETED';
      await refresh();
      if (closed) return;
      // A stale reader must not bring back a card the caller just deleted.
      if (cards.some((card) => card.id === id)) {
        cards = Object.freeze(cards.filter((card) => card.id !== id));
        render();
      }
    } else {
      confirming = null;
      statusKey = 'DELETE_FAILED';
      render();
    }
    if (!closed) {
      if (!ok && cards.some((card) => card.id === id)) focusAction('delete', id);
      else focusAction('close');
    }
  }

  function dispose() {
    if (closed) return false;
    closed = true;
    generation += 1;
    cards = Object.freeze([]);
    confirming = null;
    panel.textContent = '';
    root.textContent = '';
    root.remove();
    return true;
  }

  function close() {
    if (closed) return;
    const callback = opts.onClose;
    dispose();
    opts = {};
    try {
      if (previousFocus && previousFocus !== doc.body && previousFocus.isConnected !== false) {
        previousFocus.focus?.();
      }
    } catch {
      /* The previous focus target may no longer be available. */
    }
    try {
      callback?.();
    } catch {
      /* Closing remains complete even if the caller callback fails. */
    }
  }

  if (container) container.appendChild(root);
  const ready = refresh();

  return {
    root,
    element: root,
    ready,
    refresh,
    close,
    /** @param {string | (() => string)} next */
    setLocale(next) {
      if (closed) return;
      localeSource = next;
      // Reapply safety checks for the newly selected language.
      cards = selectQuietWisdomCollectionCards(cards, {
        locale: locale(),
        ...(opts.checkCrisis !== undefined ? { checkCrisis: opts.checkCrisis } : {})
      });
      if (confirming && !cards.some((card) => card.id === confirming)) confirming = null;
      render();
    },
    destroy() {
      dispose();
      opts = {};
    },
    isClosed: () => closed
  };
}

export const mountQuietWisdomCollectionPanelUI = createQuietWisdomCollectionPanelUI;
