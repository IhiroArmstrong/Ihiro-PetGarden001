/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T146-K2 — Clarity Moments list for the full "Where you are" panel only.
 * Newest first. Crisis rows are already excluded by listClarityMoments.
 */

import {
  listClarityMoments,
  deleteClarityMoment,
  clearClarityMoments,
  getBeforeAfterPromptEnabled,
  setBeforeAfterPromptEnabled
} from '../core/clarityMoments/clarityMomentsStore.js';
import {
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { clarityWiringText } from './clarityMomentsPracticeWiring.js';

export const CLARITY_WHERE_STYLE_ID = 'ft-t146-k2-clarity-where-styles';
export const CLARITY_WHERE_TESTID = 't146-clarity-moments-panel';

function ensureStyles(doc) {
  if (!doc || doc.getElementById?.(CLARITY_WHERE_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = CLARITY_WHERE_STYLE_ID;
  style.textContent = `
    .t146-clarity-moments {
      box-sizing: border-box;
      margin-top: 14px;
      padding: 14px 16px;
      border-radius: 16px;
      border: 1px solid rgba(139, 115, 85, 0.22);
      background: rgba(255, 252, 245, 0.62);
      color: #3b2a1c;
    }
    .t146-clarity-moments__title {
      margin: 0 0 8px;
      font-size: 15px;
      font-weight: 650;
    }
    .t146-clarity-moments__empty {
      margin: 0 0 10px;
      font-size: 13px;
      line-height: 1.5;
      opacity: 0.78;
    }
    .t146-clarity-moments__list {
      list-style: none;
      margin: 0 0 10px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .t146-clarity-moments__item {
      box-sizing: border-box;
      padding: 8px 10px;
      border-radius: 12px;
      border: 1px solid rgba(139, 115, 85, 0.16);
      background: rgba(255, 252, 245, 0.72);
    }
    .t146-clarity-moments__meta {
      margin: 0 0 4px;
      font-size: 12px;
      opacity: 0.72;
    }
    .t146-clarity-moments__line {
      margin: 0;
      font-size: 13px;
      line-height: 1.45;
    }
    .t146-clarity-moments__row {
      display: flex;
      justify-content: flex-end;
      margin-top: 6px;
    }
    .t146-clarity-moments__btn {
      padding: 5px 12px;
      border-radius: 999px;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
      color: ${SECONDARY_BTN_TEXT};
      background: ${SECONDARY_BTN_BG};
      border: 1px solid ${SECONDARY_BTN_BORDER};
    }
    .t146-clarity-moments__toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
    .t146-clarity-moments__pref {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      line-height: 1.4;
    }
    .t146-clarity-moments :lang(ja),
    .t146-clarity-moments[lang|="ja"] {
      word-break: auto-phrase;
      line-break: strict;
    }
  `;
  (doc.head || doc.body || doc.documentElement)?.appendChild?.(style);
}

function typeLabel(practiceType) {
  if (practiceType === 'breathing') return clarityWiringText('T146_K2_TYPE_BREATHING');
  if (practiceType === 'grounding') return clarityWiringText('T146_K2_TYPE_GROUNDING');
  return clarityWiringText('T146_K2_TYPE_SIT');
}

function formatDate(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  try {
    return new Date(ms).toLocaleDateString();
  } catch {
    return '';
  }
}

/**
 * @param {HTMLElement} host
 * @param {{ storage?: Storage | null }} [opts]
 */
export function mountClarityMomentsWherePanel(host, opts = {}) {
  if (!host || typeof host.appendChild !== 'function') return null;
  const doc = host.ownerDocument || document;
  ensureStyles(doc);
  let root = host.querySelector?.('[data-testid="' + CLARITY_WHERE_TESTID + '"]');
  if (!root) {
    root = doc.createElement('section');
    root.className = 't146-clarity-moments';
    root.dataset.testid = CLARITY_WHERE_TESTID;
    host.appendChild(root);
  }

  const render = () => {
    root.replaceChildren();
    try {
      root.setAttribute('lang', document.documentElement?.lang || 'en');
    } catch {
      /* ignore */
    }
    const title = doc.createElement('p');
    title.className = 't146-clarity-moments__title';
    title.textContent = clarityWiringText('T146_K2_LIST_TITLE');
    root.appendChild(title);

    const moments = listClarityMoments({ storage: opts.storage });
    if (!moments.length) {
      const empty = doc.createElement('p');
      empty.className = 't146-clarity-moments__empty';
      empty.dataset.testid = 't146-clarity-moments-empty';
      empty.textContent = clarityWiringText('T146_K2_LIST_EMPTY');
      root.appendChild(empty);
    } else {
      const list = doc.createElement('ul');
      list.className = 't146-clarity-moments__list';
      list.dataset.testid = 't146-clarity-moments-list';
      for (const moment of moments) {
        const item = doc.createElement('li');
        item.className = 't146-clarity-moments__item';
        item.dataset.testid = 't146-clarity-moments-item';
        item.dataset.id = moment.id;
        const meta = doc.createElement('p');
        meta.className = 't146-clarity-moments__meta';
        meta.textContent = [typeLabel(moment.practiceType), formatDate(moment.createdAt)].filter(Boolean).join(' · ');
        item.appendChild(meta);
        if (moment.beforeText) {
          const before = doc.createElement('p');
          before.className = 't146-clarity-moments__line';
          before.textContent = clarityWiringText('T146_K2_LIST_BEFORE') + ': ' + moment.beforeText;
          item.appendChild(before);
        }
        if (moment.afterText) {
          const after = doc.createElement('p');
          after.className = 't146-clarity-moments__line';
          after.textContent = clarityWiringText('T146_K2_LIST_AFTER') + ': ' + moment.afterText;
          item.appendChild(after);
        }
        const row = doc.createElement('div');
        row.className = 't146-clarity-moments__row';
        const del = doc.createElement('button');
        del.type = 'button';
        del.className = 't146-clarity-moments__btn';
        del.dataset.testid = 't146-clarity-moments-delete';
        del.textContent = clarityWiringText('T146_K2_DELETE');
        del.addEventListener('click', () => {
          deleteClarityMoment(moment.id, { storage: opts.storage });
          render();
        });
        row.appendChild(del);
        item.appendChild(row);
        list.appendChild(item);
      }
      root.appendChild(list);
    }

    const toolbar = doc.createElement('div');
    toolbar.className = 't146-clarity-moments__toolbar';

    const pref = doc.createElement('label');
    pref.className = 't146-clarity-moments__pref';
    const toggle = doc.createElement('input');
    toggle.type = 'checkbox';
    toggle.dataset.testid = 't146-clarity-moments-pref';
    toggle.checked = getBeforeAfterPromptEnabled({ storage: opts.storage });
    toggle.addEventListener('change', () => {
      setBeforeAfterPromptEnabled(toggle.checked, { storage: opts.storage });
    });
    const prefText = doc.createElement('span');
    prefText.textContent = clarityWiringText('T146_K2_PREF_LABEL');
    pref.append(toggle, prefText);
    toolbar.appendChild(pref);

    if (moments.length) {
      const clear = doc.createElement('button');
      clear.type = 'button';
      clear.className = 't146-clarity-moments__btn';
      clear.dataset.testid = 't146-clarity-moments-clear';
      clear.textContent = clarityWiringText('T146_K2_CLEAR');
      clear.addEventListener('click', () => {
        if (clear.dataset.confirm === '1') {
          clearClarityMoments({ storage: opts.storage });
          render();
          return;
        }
        clear.dataset.confirm = '1';
        clear.textContent = clarityWiringText('T146_K2_CLEAR_CONFIRM');
      });
      toolbar.appendChild(clear);
    }
    root.appendChild(toolbar);
  };

  render();
  return { root, refresh: render };
}
