/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 「阿寅眼中的我」 — standalone, mountable inline transparency card.
 *
 * Embedded inline block (no fixed overlay, no z-index) so any host panel can
 * mount it later. NOT mounted anywhere yet: Home, Settings and main.js are
 * untouched for the first release.
 *
 * Tone follows the C-11 companion contract: gentle, understated observation of
 * what this device remembers. No exaggerated "understands you" claims.
 *
 * Copy lives in the already-registered slice locales/slices/growth-state.json,
 * imported directly.
 */

import slice from '../locales/slices/growth-state.json' with { type: 'json' };
import {
  readYinTransparencyModel,
  setYinTransparencyCompanionStyle,
  resetYinTransparencyOrientation,
  restoreYinTransparencyOrientation,
  resetYinTransparencyAdaptation,
  restoreYinTransparencyAdaptation,
  YIN_TRANSPARENCY_COMPANION_STYLES
} from '../core/yinTransparencyModel.js';

export const YIN_TRANSPARENCY_CARD_SLICE = slice;
export const YIN_TRANSPARENCY_CARD_TESTID = 'yin-transparency-card';

const STYLE_ID = 'yin-transparency-card-styles-v1';

const CARD_CSS = `
.yin-transparency-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 14px;
  border: 1px solid rgba(112, 92, 68, 0.18);
  background: rgba(255, 252, 245, 0.72);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  color: #3a2f24;
  font-size: 13px;
  line-height: 1.5;
  box-sizing: border-box;
}
.yin-transparency-card__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.yin-transparency-card__lead,
.yin-transparency-card__empty,
.yin-transparency-card__note {
  margin: 0;
  font-size: 12px;
  color: rgba(58, 47, 36, 0.78);
}
.yin-transparency-card__rows {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.yin-transparency-card__row {
  font-size: 12.5px;
}
.yin-transparency-card__label {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: rgba(58, 47, 36, 0.86);
}
.yin-transparency-card__styles,
.yin-transparency-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.yin-transparency-card__pill,
.yin-transparency-card__action {
  appearance: none;
  border: 1px solid rgba(112, 92, 68, 0.28);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.62);
  color: #3a2f24;
  font-size: 12px;
  padding: 4px 12px;
  cursor: pointer;
}
.yin-transparency-card__pill[aria-pressed="true"] {
  background: rgba(140, 107, 69, 0.18);
  border-color: rgba(140, 107, 69, 0.55);
  font-weight: 600;
}
.yin-transparency-card__action[disabled] {
  opacity: 0.5;
  cursor: default;
}
.yin-transparency-card__status {
  margin: 0;
  min-height: 1em;
  font-size: 11.5px;
  color: rgba(58, 47, 36, 0.72);
}
`;

const ORIENTATION_KEY_BY_ID = Object.freeze({
  'study-work': 'YIN_TRANSPARENCY_ORIENT_STUDY_WORK',
  breath: 'YIN_TRANSPARENCY_ORIENT_BREATH',
  mindfulness: 'YIN_TRANSPARENCY_ORIENT_MINDFULNESS',
  confide: 'YIN_TRANSPARENCY_ORIENT_CONFIDE',
  browse: 'YIN_TRANSPARENCY_ORIENT_BROWSE',
  'growth-journey': 'YIN_TRANSPARENCY_ORIENT_GROWTH_JOURNEY'
});

/**
 * @param {unknown} locale
 * @returns {'en' | 'zh' | 'ja'}
 */
export function normalizeYinTransparencyLocale(locale) {
  const raw = typeof locale === 'string' ? locale.toLowerCase() : '';
  if (raw.startsWith('zh')) return 'zh';
  if (raw.startsWith('ja')) return 'ja';
  return 'en';
}

/**
 * @param {unknown} locale
 * @param {string} key
 * @param {Record<string, string | number>} [vars]
 */
export function yinTransparencyCopy(locale, key, vars) {
  const loc = normalizeYinTransparencyLocale(locale);
  const table = slice[loc] || slice.en;
  let text = table[key] ?? slice.en[key] ?? '';
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

function stageLabel(locale, stageId) {
  const id = typeof stageId === 'string' ? stageId.toUpperCase() : 'BEGIN';
  return yinTransparencyCopy(locale, `YIN_TRANSPARENCY_STAGE_${id}`);
}

/**
 * Build the observational rows for a model.
 * @param {ReturnType<typeof readYinTransparencyModel>} model
 * @param {unknown} locale
 * @returns {string[]}
 */
export function buildYinTransparencyRows(model, locale) {
  const rows = [];
  rows.push(
    yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_STAGE', {
      stage: stageLabel(locale, model.journey?.stageId)
    })
  );
  if (model.practiceExperience?.practicedDateCount > 0) {
    rows.push(
      yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_PRACTICE_DAYS', {
        count: model.practiceExperience.practicedDateCount
      })
    );
  }
  if (model.journey?.eligibleMinutes > 0) {
    rows.push(
      yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_MINUTES', {
        minutes: Math.round(model.journey.eligibleMinutes)
      })
    );
  }
  if (model.goals?.count > 0) {
    rows.push(
      yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_GOALS', { count: model.goals.count })
    );
  }
  rows.push(
    model.yourFocusStageId
      ? yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_YOUR_FOCUS', {
          stage: stageLabel(locale, model.yourFocusStageId)
        })
      : yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_YOUR_FOCUS_NONE')
  );
  const orientKey = model.orientation?.id ? ORIENTATION_KEY_BY_ID[model.orientation.id] : null;
  rows.push(
    orientKey
      ? yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_ORIENTATION', {
          orientation: yinTransparencyCopy(locale, orientKey)
        })
      : yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_ORIENTATION_NONE')
  );
  if (model.stablePrefs?.focusMinutes) {
    rows.push(
      yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_STABLE_FOCUS', {
        minutes: model.stablePrefs.focusMinutes
      })
    );
  }
  if (model.stablePrefs?.breathMinutes) {
    rows.push(
      yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_STABLE_BREATH', {
        minutes: model.stablePrefs.breathMinutes
      })
    );
  }
  if (model.adaptation?.present) {
    rows.push(
      model.adaptation.enabled
        ? yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_ADAPTATION', {
            count: model.adaptation.quietedRuleCount + model.adaptation.pausedKindCount
          })
        : yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_ROW_ADAPTATION_OFF')
    );
  }
  return rows;
}

function ensureStyles(doc) {
  if (!doc?.head || typeof doc.getElementById !== 'function') return;
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CARD_CSS;
  doc.head.appendChild(style);
}

function resolveDoc(opts) {
  if (opts?.doc) return opts.doc;
  if (opts?.container?.ownerDocument) return opts.container.ownerDocument;
  try {
    return globalThis.document ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {object} [opts]
 * @param {Element} [opts.container]
 * @param {Document} [opts.doc]
 * @param {Storage | null} [opts.storage]
 * @param {Storage | null} [opts.sessionStorage]
 * @param {string} [opts.locale]
 * @param {(event: { type: string, model: object }) => void} [opts.onChange]
 * @param {boolean} [opts.hideCompanionToneControls] When true, omit the
 *   「Companion tone」 label and Quiet / Balanced / Warm pills, for hosts that
 *   already render that control (the Settings 「Yin and me」 section). Default
 *   false: standalone behaviour is unchanged.
 */
export function createYinTransparencyCardUI(opts = {}) {
  const doc = resolveDoc(opts);
  if (!doc) throw new Error('YinTransparencyCardUI requires a document');
  const container = opts.container ?? null;
  const stores = {};
  if ('storage' in opts) stores.storage = opts.storage;
  if ('sessionStorage' in opts) stores.sessionStorage = opts.sessionStorage;
  const onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
  const hideCompanionToneControls = opts.hideCompanionToneControls === true;
  let locale = normalizeYinTransparencyLocale(opts.locale ?? 'en');
  let destroyed = false;
  let statusKey = null;
  /** @type {{ kind: 'orientation' | 'adaptation', token: object } | null} */
  let undo = null;
  /** @type {{ el: Element, fn: () => void }[]} */
  let listeners = [];

  ensureStyles(doc);

  const root = doc.createElement('section');
  root.className = 'yin-transparency-card';
  root.setAttribute('data-testid', YIN_TRANSPARENCY_CARD_TESTID);
  if (container) container.appendChild(root);

  function el(tag, className, testId) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (testId) node.setAttribute('data-testid', testId);
    return node;
  }

  function on(node, fn) {
    node.addEventListener('click', fn);
    listeners.push({ el: node, fn });
  }

  function detachListeners() {
    for (const { el: node, fn } of listeners) {
      try {
        node.removeEventListener('click', fn);
      } catch {
        /* ignore */
      }
    }
    listeners = [];
  }

  function clearChildren(node) {
    while (node.children && node.children.length) {
      node.removeChild(node.children[node.children.length - 1]);
    }
  }

  function readModel() {
    return readYinTransparencyModel(stores);
  }

  function notify(type, model) {
    if (!onChange) return;
    try {
      onChange({ type, model });
    } catch {
      /* host callback errors never break the card */
    }
  }

  function render() {
    if (destroyed) return;
    detachListeners();
    clearChildren(root);
    const model = readModel();
    root.setAttribute('lang', locale);
    root.setAttribute('data-empty', model.hasRememberedRhythm ? 'false' : 'true');
    root.setAttribute('aria-label', yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_TITLE'));

    const title = el('h3', 'yin-transparency-card__title', 'yin-transparency-title');
    title.textContent = yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_TITLE');
    root.appendChild(title);

    const lead = el('p', 'yin-transparency-card__lead', 'yin-transparency-lead');
    lead.textContent = yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_LEAD');
    root.appendChild(lead);

    if (!model.hasRememberedRhythm) {
      const empty = el('p', 'yin-transparency-card__empty', 'yin-transparency-empty');
      empty.textContent = yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_EMPTY');
      root.appendChild(empty);
    }

    const list = el('ul', 'yin-transparency-card__rows', 'yin-transparency-rows');
    for (const text of buildYinTransparencyRows(model, locale)) {
      const li = el('li', 'yin-transparency-card__row');
      li.textContent = text;
      list.appendChild(li);
    }
    root.appendChild(list);

    if (!hideCompanionToneControls) {
    const styleLabel = el('p', 'yin-transparency-card__label', 'yin-transparency-style-label');
    styleLabel.textContent = yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_STYLE_LABEL');
    root.appendChild(styleLabel);

    const styles = el('div', 'yin-transparency-card__styles', 'yin-transparency-styles');
    styles.setAttribute('role', 'group');
    styles.setAttribute('aria-label', yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_STYLE_LABEL'));
    for (const style of YIN_TRANSPARENCY_COMPANION_STYLES) {
      const pill = el('button', 'yin-transparency-card__pill', `yin-transparency-style-${style}`);
      pill.setAttribute('type', 'button');
      pill.setAttribute('data-style', style);
      pill.setAttribute('aria-pressed', model.companionStyle === style ? 'true' : 'false');
      pill.textContent = yinTransparencyCopy(locale, `YIN_TRANSPARENCY_STYLE_${style.toUpperCase()}`);
      on(pill, () => {
        if (destroyed) return;
        const result = setYinTransparencyCompanionStyle(
          'storage' in stores ? stores.storage : undefined,
          style
        );
        if (result.ok) statusKey = 'YIN_TRANSPARENCY_STATUS_STYLE';
        render();
        if (result.ok) notify('companion-style', readModel());
      });
      styles.appendChild(pill);
    }
    root.appendChild(styles);
    }

    const actions = el('div', 'yin-transparency-card__actions', 'yin-transparency-actions');
    const resetOrientation = el('button', 'yin-transparency-card__action', 'yin-transparency-reset-orientation');
    resetOrientation.setAttribute('type', 'button');
    resetOrientation.textContent = yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_RESET_ORIENTATION');
    if (!model.orientation?.id) resetOrientation.setAttribute('disabled', '');
    on(resetOrientation, () => {
      if (destroyed || !readModel().orientation?.id) return;
      const result = resetYinTransparencyOrientation(stores);
      if (result.ok && result.changed) {
        undo = { kind: 'orientation', token: result.token };
        statusKey = 'YIN_TRANSPARENCY_STATUS_ORIENTATION_CLEARED';
      }
      render();
      notify('orientation-reset', readModel());
    });
    actions.appendChild(resetOrientation);

    const adaptationRemembered =
      model.adaptation?.tuned || model.stablePrefs?.remembered || model.adaptation?.present;
    const resetAdaptation = el('button', 'yin-transparency-card__action', 'yin-transparency-reset-adaptation');
    resetAdaptation.setAttribute('type', 'button');
    resetAdaptation.textContent = yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_RESET_ADAPTATION');
    if (!adaptationRemembered) resetAdaptation.setAttribute('disabled', '');
    on(resetAdaptation, () => {
      if (destroyed) return;
      const result = resetYinTransparencyAdaptation(
        'storage' in stores ? stores.storage : undefined
      );
      if (result.ok && result.changed) {
        undo = { kind: 'adaptation', token: result.token };
        statusKey = 'YIN_TRANSPARENCY_STATUS_ADAPTATION_RESET';
      }
      render();
      notify('adaptation-reset', readModel());
    });
    actions.appendChild(resetAdaptation);

    if (undo) {
      const undoBtn = el('button', 'yin-transparency-card__action', 'yin-transparency-undo');
      undoBtn.setAttribute('type', 'button');
      undoBtn.textContent = yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_UNDO');
      on(undoBtn, () => {
        if (destroyed || !undo) return;
        const pending = undo;
        undo = null;
        const ok =
          pending.kind === 'orientation'
            ? restoreYinTransparencyOrientation(stores, pending.token)
            : restoreYinTransparencyAdaptation(
                'storage' in stores ? stores.storage : undefined,
                pending.token
              );
        statusKey = ok ? 'YIN_TRANSPARENCY_STATUS_RESTORED' : null;
        render();
        notify('undo', readModel());
      });
      actions.appendChild(undoBtn);
    }
    root.appendChild(actions);

    const status = el('p', 'yin-transparency-card__status', 'yin-transparency-status');
    status.setAttribute('role', 'status');
    status.textContent = statusKey ? yinTransparencyCopy(locale, statusKey) : '';
    root.appendChild(status);

    const note = el('p', 'yin-transparency-card__note', 'yin-transparency-note');
    note.textContent = yinTransparencyCopy(locale, 'YIN_TRANSPARENCY_LOCAL_NOTE');
    root.appendChild(note);
  }

  render();

  return {
    element: root,
    render,
    refresh() {
      render();
    },
    setLocale(nextLocale) {
      locale = normalizeYinTransparencyLocale(nextLocale);
      render();
    },
    getLocale() {
      return locale;
    },
    getModel() {
      return readModel();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      detachListeners();
      undo = null;
      if (root.parentNode) root.parentNode.removeChild(root);
      else if (container?.removeChild) {
        try {
          container.removeChild(root);
        } catch {
          /* ignore */
        }
      }
    }
  };
}
