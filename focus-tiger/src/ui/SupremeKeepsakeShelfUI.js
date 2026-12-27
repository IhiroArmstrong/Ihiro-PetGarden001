/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Supreme Keepsake shelf (#26) — gold keepsake plus its silver counterpart,
 * appended to the Practice imprints tab of Yin's Collections.
 * Artwork is shown in its own colours (no darkening filter).
 */

import { t } from '../locales/i18n.js';
import {
  SUPREME_KEEPSAKE_COPY_KEYS as K,
  SUPREME_KEEPSAKE_MIN_MINUTES,
  resolveSupremeKeepsake
} from '../core/supremeKeepsake.js';

export const SUPREME_KEEPSAKE_SHELF_TESTID = 'supreme-keepsake-shelf';
const STYLE_ID = 'supreme-keepsake-shelf-styles-v1';

function injectStyles(doc) {
  if (!doc || doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .supreme-keepsake-shelf {
      list-style: none;
      margin: 4px 0 10px;
      padding: 12px;
      border-radius: 14px;
      border: 1px solid rgba(139, 115, 85, 0.18);
      background: rgba(255, 252, 245, 0.62);
    }
    .supreme-keepsake-shelf__title {
      margin: 0 0 10px;
      font-size: 0.95rem;
      letter-spacing: 0.02em;
      color: rgba(58, 46, 32, 0.92);
    }
    .supreme-keepsake-shelf__pair {
      display: flex;
      gap: 12px;
      justify-content: center;
      align-items: flex-start;
    }
    .supreme-keepsake-shelf__item {
      flex: 1 1 0;
      min-width: 0;
      text-align: center;
    }
    .supreme-keepsake-shelf__art {
      width: 104px;
      height: 104px;
      max-width: 100%;
      object-fit: contain;
      filter: none;
      opacity: 1;
    }
    .supreme-keepsake-shelf__item[data-reached="false"] .supreme-keepsake-shelf__art {
      filter: none;
      opacity: 1;
    }
    .supreme-keepsake-shelf__name {
      margin: 6px 0 2px;
      font-size: 0.86rem;
      color: rgba(58, 46, 32, 0.92);
    }
    .supreme-keepsake-shelf__state,
    .supreme-keepsake-shelf__progress,
    .supreme-keepsake-shelf__stage {
      margin: 2px 0 0;
      font-size: 0.8rem;
      line-height: 1.4;
      color: rgba(84, 70, 52, 0.82);
    }
  `;
  doc.head?.appendChild(style);
}

/**
 * @param {Document} doc
 * @param {'gold' | 'silver'} tier
 * @param {string} src
 * @param {string} name
 * @param {string} state
 * @param {boolean} reached
 */
function tierEl(doc, tier, src, name, state, reached) {
  const item = doc.createElement('div');
  item.className = `supreme-keepsake-shelf__item supreme-keepsake-shelf__item--${tier}`;
  item.dataset.testid = `supreme-keepsake-${tier}`;
  item.dataset.reached = reached ? 'true' : 'false';

  const img = doc.createElement('img');
  img.className = 'supreme-keepsake-shelf__art';
  img.src = src;
  img.alt = name;
  img.decoding = 'async';
  img.dataset.testid = `supreme-keepsake-${tier}-art`;

  const nameEl = doc.createElement('p');
  nameEl.className = 'supreme-keepsake-shelf__name';
  nameEl.textContent = name;

  const stateEl = doc.createElement('p');
  stateEl.className = 'supreme-keepsake-shelf__state';
  stateEl.dataset.testid = `supreme-keepsake-${tier}-state`;
  stateEl.textContent = state;

  item.append(img, nameEl, stateEl);
  return item;
}

/**
 * @param {Document} doc
 * @param {ReturnType<typeof resolveSupremeKeepsake>} evaluation
 * @param {(key: string) => string} [translate]
 * @returns {HTMLLIElement}
 */
export function createSupremeKeepsakeShelf(doc, evaluation, translate = t) {
  injectStyles(doc);
  const li = doc.createElement('li');
  li.className = 'supreme-keepsake-shelf';
  li.dataset.testid = SUPREME_KEEPSAKE_SHELF_TESTID;
  li.dataset.goldEarned = evaluation.goldEarned ? 'true' : 'false';
  li.dataset.silverPresented = evaluation.silverPresented ? 'true' : 'false';

  const title = doc.createElement('p');
  title.className = 'supreme-keepsake-shelf__title';
  title.textContent = translate(K.sectionTitle);

  const pair = doc.createElement('div');
  pair.className = 'supreme-keepsake-shelf__pair';
  const silverName = translate(K.silverName);
  const goldName = translate(K.goldName);
  pair.append(
    tierEl(
      doc,
      'silver',
      evaluation.silverSrc,
      silverName,
      translate(evaluation.silverPresented ? K.silverReached : K.silverNotYet),
      evaluation.silverPresented
    ),
    tierEl(
      doc,
      'gold',
      evaluation.goldSrc,
      goldName,
      translate(evaluation.goldEarned ? K.goldEarned : K.goldNotYet),
      evaluation.goldEarned
    )
  );
  li.append(title, pair);

  if (!evaluation.goldEarned) {
    const progress = doc.createElement('p');
    progress.className = 'supreme-keepsake-shelf__progress';
    progress.dataset.testid = 'supreme-keepsake-progress';
    progress.textContent = translate(K.progress)
      .replaceAll('{minutes}', String(Math.floor(evaluation.totalPracticeMinutes)))
      .replaceAll('{target}', String(SUPREME_KEEPSAKE_MIN_MINUTES));
    li.append(progress);
    if (evaluation.minutesMet && !evaluation.stageMet) {
      const stage = doc.createElement('p');
      stage.className = 'supreme-keepsake-shelf__stage';
      stage.dataset.testid = 'supreme-keepsake-stage-needed';
      stage.textContent = translate(K.stageNeeded);
      li.append(stage);
    }
  }
  return li;
}

/**
 * Append the shelf to the imprints list. Read-only; failures never break the panel.
 *
 * @param {HTMLElement | null | undefined} listEl
 * @param {Storage | null | undefined} [storage]
 * @returns {HTMLLIElement | null}
 */
export function appendSupremeKeepsakeShelf(listEl, storage) {
  if (!listEl || typeof listEl.append !== 'function') return null;
  try {
    const doc = listEl.ownerDocument ?? globalThis.document;
    const store =
      storage ??
      (() => {
        try {
          return globalThis.localStorage ?? null;
        } catch {
          return null;
        }
      })();
    const shelf = createSupremeKeepsakeShelf(doc, resolveSupremeKeepsake(store));
    listEl.append(shelf);
    return shelf;
  } catch {
    return null;
  }
}
