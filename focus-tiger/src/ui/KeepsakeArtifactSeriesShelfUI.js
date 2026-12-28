/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Keepsake artifact series shelf (#27 display layer).
 *
 * Standalone frosted shelf, following the SupremeKeepsakeShelfUI (#26) pattern:
 *   - three practice imprint tier slots (600 / 3,000 / 10,800 minutes →
 *     artifacts 43 / 44 / 45), earned or in progress by cumulative real
 *     practice minutes (lifetimeMinutes);
 *   - the expandable continuation series: Sanctuary pool 01–21 (past score 42)
 *     and Tea / free pool 22–42 (past score 18 paid / 24 free), with a calm
 *     next-Keepsake preview so long-term practice never looks like a dead end.
 *
 * Artwork is shown in its own colours (filter: none) whether earned or not.
 * Purely derived and read-only: no storage key is written or renamed.
 *
 * Not yet mounted into FocusCoinsPanelUI: the one-line mount call in the
 * Practice imprints tab is a follow-up after T127-K2 merges. Call
 * `appendKeepsakeArtifactSeriesShelf(listEl, storage)` right after
 * `appendSupremeKeepsakeShelf(listEl)`.
 */

import { t } from '../locales/i18n.js';
import { resolvePracticeAggregateFromStorage } from '../core/practiceAggregate.js';
import { readTipStatus } from '../core/tipJarGate.js';
import {
  KEEPSAKE_ARTIFACT_CATALOG,
  KEEPSAKE_ARTIFACT_IMAGE_FILTER,
  KEEPSAKE_ARTIFACT_SCORE_STEP,
  KEEPSAKE_SERIES_TRACKS,
  PRACTICE_IMPRINT_KEEPSAKE_SLOTS,
  keepsakeSeriesScore,
  listKeepsakeContinuation
} from '../core/keepsakeArtifactSeries.js';

export const KEEPSAKE_ARTIFACT_SERIES_SHELF_TESTID = 'keepsake-artifact-series-shelf';
const STYLE_ID = 'keepsake-artifact-series-shelf-styles-v1';

export const KEEPSAKE_ARTIFACT_SERIES_COPY_KEYS = Object.freeze({
  sectionTitle: 'KEEPSAKE_SERIES_SECTION_TITLE',
  itemName: 'KEEPSAKE_SERIES_ITEM_NAME',
  continues: 'KEEPSAKE_SERIES_CONTINUES',
  imprintNote: 'KEEPSAKE_SERIES_IMPRINT_SLOT_NOTE',
  imprintSection: 'KEEPSAKE_SERIES_IMPRINT_SECTION_TITLE',
  imprintMinutes: 'KEEPSAKE_SERIES_IMPRINT_MINUTES',
  imprintProgress: 'KEEPSAKE_SERIES_IMPRINT_PROGRESS',
  earned: 'KEEPSAKE_SERIES_EARNED',
  inProgress: 'KEEPSAKE_SERIES_IN_PROGRESS',
  continuationSection: 'KEEPSAKE_SERIES_CONTINUATION_TITLE',
  practiceTrack: 'KEEPSAKE_SERIES_PRACTICE_TRACK',
  teaTrack: 'KEEPSAKE_SERIES_TEA_TRACK',
  nextPreview: 'KEEPSAKE_SERIES_NEXT_PREVIEW',
  allReceived: 'KEEPSAKE_SERIES_ALL_RECEIVED'
});

const K = KEEPSAKE_ARTIFACT_SERIES_COPY_KEYS;

function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function poolFor(track) {
  const cfg = KEEPSAKE_SERIES_TRACKS[track];
  if (!cfg) return [];
  return KEEPSAKE_ARTIFACT_CATALOG.slice(cfg.fromIndex - 1, cfg.toIndex);
}

/**
 * Score at which the next continuation Keepsake on a track is received.
 * @param {string} track
 * @param {number} earnedCount
 */
function nextKeepsakeScore(track, earnedCount) {
  const cfg = KEEPSAKE_SERIES_TRACKS[track];
  return cfg.ceilingScore + (earnedCount + 1) * KEEPSAKE_ARTIFACT_SCORE_STEP;
}

/**
 * @param {string} track
 * @param {object} summary
 */
function continuationView(track, summary) {
  const listed = listKeepsakeContinuation(track, summary);
  const pool = poolFor(track);
  const next = listed.exhausted ? null : pool[listed.count] ?? null;
  return {
    track,
    score: listed.score,
    ceilingScore: listed.ceilingScore,
    count: listed.count,
    earned: listed.artifacts,
    next,
    nextAtScore: next ? nextKeepsakeScore(track, listed.count) : null,
    beforeCeiling: listed.score <= listed.ceilingScore,
    exhausted: listed.exhausted
  };
}

/**
 * Read-only display model. Never writes, never throws.
 *
 * @param {Storage | null | undefined} storage
 * @param {{ tipMode?: 'paid' | 'free' }} [opts]
 */
export function resolveKeepsakeArtifactSeriesDisplay(storage, opts = {}) {
  let lifetimeMinutes = 0;
  let summary = { practiceDayCount: 0, lifetimeMinutes: 0, scoreEligibleLifetimeMinutes: 0 };
  try {
    const aggregate = resolvePracticeAggregateFromStorage(storage ?? null);
    lifetimeMinutes = safeNumber(aggregate?.lifetimeMinutes);
    summary = {
      practiceDayCount: safeNumber(aggregate?.practiceDayCount),
      lifetimeMinutes,
      scoreEligibleLifetimeMinutes:
        aggregate?.scoreEligibleLifetimeMinutes == null
          ? lifetimeMinutes
          : safeNumber(aggregate.scoreEligibleLifetimeMinutes)
    };
  } catch {
    lifetimeMinutes = 0;
  }

  let tipMode = opts?.tipMode;
  if (tipMode !== 'paid' && tipMode !== 'free') {
    let tipped = false;
    try {
      tipped = readTipStatus(storage ?? null).tipped === true;
    } catch {
      tipped = false;
    }
    tipMode = tipped ? 'paid' : 'free';
  }

  return buildKeepsakeArtifactSeriesDisplay({ ...summary, lifetimeMinutes }, { tipMode });
}

/**
 * Pure display model from a practice summary.
 *
 * @param {{ practiceDayCount?: unknown, lifetimeMinutes?: unknown, scoreEligibleLifetimeMinutes?: unknown }} [summary]
 * @param {{ tipMode?: 'paid' | 'free' }} [opts]
 */
export function buildKeepsakeArtifactSeriesDisplay(summary = {}, opts = {}) {
  const src = summary && typeof summary === 'object' ? summary : {};
  const lifetimeMinutes = safeNumber(src.lifetimeMinutes);
  const tipMode = opts?.tipMode === 'paid' ? 'paid' : 'free';
  const imprintSlots = PRACTICE_IMPRINT_KEEPSAKE_SLOTS.map((slot) => ({
    minutes: slot.minutes,
    catalogId: slot.catalogId,
    artifactIndex: slot.artifactIndex,
    artifactId: slot.artifactId,
    src: slot.src,
    filter: KEEPSAKE_ARTIFACT_IMAGE_FILTER,
    earned: lifetimeMinutes >= slot.minutes,
    minutesSoFar: Math.min(Math.floor(lifetimeMinutes), slot.minutes)
  }));
  return {
    lifetimeMinutes,
    score: keepsakeSeriesScore(src),
    tipMode,
    imprintSlots,
    practice: continuationView('sanctuary', src),
    tea: continuationView(tipMode === 'paid' ? 'tipPaid' : 'tipFree', src)
  };
}

function injectStyles(doc) {
  if (!doc || doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .keepsake-artifact-series-shelf {
      list-style: none;
      margin: 4px 0 10px;
      padding: 12px;
      border-radius: 14px;
      border: 1px solid rgba(139, 115, 85, 0.18);
      background: rgba(255, 252, 245, 0.62);
      box-sizing: border-box;
      max-width: 100%;
    }
    .keepsake-artifact-series-shelf__title {
      margin: 0 0 10px;
      font-size: 0.95rem;
      letter-spacing: 0.02em;
      color: rgba(58, 46, 32, 0.92);
    }
    .keepsake-artifact-series-shelf__subtitle {
      margin: 10px 0 6px;
      font-size: 0.84rem;
      color: rgba(58, 46, 32, 0.88);
    }
    .keepsake-artifact-series-shelf__grid {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: center;
      align-items: flex-start;
    }
    .keepsake-artifact-series-shelf__item {
      flex: 0 1 104px;
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
      text-align: center;
    }
    .keepsake-artifact-series-shelf__item--compact {
      flex-basis: 72px;
    }
    .keepsake-artifact-series-shelf__art {
      width: 96px;
      height: 96px;
      max-width: 100%;
      object-fit: contain;
      filter: none;
      opacity: 1;
    }
    .keepsake-artifact-series-shelf__item--compact .keepsake-artifact-series-shelf__art {
      width: 64px;
      height: 64px;
    }
    .keepsake-artifact-series-shelf__item[data-earned="false"] .keepsake-artifact-series-shelf__art,
    .keepsake-artifact-series-shelf__item[data-preview="true"] .keepsake-artifact-series-shelf__art {
      filter: none;
      opacity: 1;
    }
    .keepsake-artifact-series-shelf__name {
      margin: 6px 0 2px;
      font-size: 0.82rem;
      line-height: 1.35;
      color: rgba(58, 46, 32, 0.92);
      overflow-wrap: break-word;
      text-wrap: balance;
    }
    .keepsake-artifact-series-shelf__state,
    .keepsake-artifact-series-shelf__note {
      margin: 2px 0 0;
      font-size: 0.78rem;
      line-height: 1.5;
      color: rgba(84, 70, 52, 0.82);
      overflow-wrap: break-word;
      text-wrap: pretty;
    }
    /* Testie T40: the Practice imprints drawer is ~400px wide, so the old
       104px flex basis squeezed the milestone cards into narrow columns and
       their titles / captions broke into 1-2 word fragments. Lay each
       milestone card out as a full-width row with the artwork beside its
       text, so EN / JA captions get the whole drawer width and read in
       calm, even lines. */
    .keepsake-artifact-series-shelf__grid--milestones {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
      align-items: start;
      justify-content: stretch;
    }
    .keepsake-artifact-series-shelf__grid--milestones .keepsake-artifact-series-shelf__item {
      flex: none;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      column-gap: 12px;
      align-items: center;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
      padding: 4px 4px 6px;
      text-align: left;
    }
    .keepsake-artifact-series-shelf__grid--milestones .keepsake-artifact-series-shelf__art {
      display: block;
      grid-row: 1 / span 6;
      width: 72px;
      height: 72px;
      margin: 0;
    }
    .keepsake-artifact-series-shelf__grid--milestones .keepsake-artifact-series-shelf__name {
      margin-top: 0;
    }
  `;
  doc.head?.appendChild(style);
}

function fill(template, vars) {
  let out = String(template ?? '');
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function itemName(translate, index) {
  return fill(translate(K.itemName), { number: String(index).padStart(2, '0') });
}

/**
 * @param {Document} doc
 * @param {{ src: string, name: string, lines: string[], testid: string, earned: boolean, preview?: boolean, compact?: boolean, data?: Record<string, string> }} spec
 */
function itemEl(doc, spec) {
  const item = doc.createElement('div');
  item.className =
    'keepsake-artifact-series-shelf__item' +
    (spec.compact ? ' keepsake-artifact-series-shelf__item--compact' : '');
  item.dataset.testid = spec.testid;
  item.dataset.earned = spec.earned ? 'true' : 'false';
  if (spec.preview) item.dataset.preview = 'true';
  for (const [key, value] of Object.entries(spec.data ?? {})) item.dataset[key] = value;

  const img = doc.createElement('img');
  img.className = 'keepsake-artifact-series-shelf__art';
  img.src = spec.src;
  img.alt = spec.name;
  img.decoding = 'async';
  img.style.filter = KEEPSAKE_ARTIFACT_IMAGE_FILTER;
  img.dataset.testid = `${spec.testid}-art`;

  const nameEl = doc.createElement('p');
  nameEl.className = 'keepsake-artifact-series-shelf__name';
  nameEl.textContent = spec.name;

  item.append(img, nameEl);
  spec.lines.forEach((line, i) => {
    const p = doc.createElement('p');
    p.className = 'keepsake-artifact-series-shelf__state';
    if (i === 0) p.dataset.testid = `${spec.testid}-state`;
    p.textContent = line;
    item.append(p);
  });
  return item;
}

function subtitleEl(doc, text, testid) {
  const p = doc.createElement('p');
  p.className = 'keepsake-artifact-series-shelf__subtitle';
  p.dataset.testid = testid;
  p.textContent = text;
  return p;
}

function noteEl(doc, text, testid) {
  const p = doc.createElement('p');
  p.className = 'keepsake-artifact-series-shelf__note';
  p.dataset.testid = testid;
  p.textContent = text;
  return p;
}

function gridEl(doc) {
  const grid = doc.createElement('div');
  grid.className = 'keepsake-artifact-series-shelf__grid';
  return grid;
}

/**
 * @param {Document} doc
 * @param {HTMLLIElement} li
 * @param {ReturnType<typeof continuationView>} view
 * @param {'practice' | 'tea'} kind
 * @param {(key: string) => string} translate
 */
function appendTrack(doc, li, view, kind, translate) {
  li.append(subtitleEl(doc, translate(kind === 'tea' ? K.teaTrack : K.practiceTrack), `keepsake-series-${kind}-title`));
  const grid = gridEl(doc);
  grid.dataset.testid = `keepsake-series-${kind}-grid`;
  grid.dataset.count = String(view.count);
  grid.dataset.beforeCeiling = view.beforeCeiling ? 'true' : 'false';
  for (const art of view.earned) {
    grid.append(
      itemEl(doc, {
        src: art.src,
        name: itemName(translate, art.index),
        lines: [translate(K.earned)],
        testid: `keepsake-series-${kind}-${art.id}`,
        earned: true,
        compact: true,
        data: { artifactIndex: String(art.index) }
      })
    );
  }
  if (view.next) {
    grid.append(
      itemEl(doc, {
        src: view.next.src,
        name: itemName(translate, view.next.index),
        lines: [translate(K.nextPreview)],
        testid: `keepsake-series-${kind}-next`,
        earned: false,
        preview: true,
        compact: true,
        data: { artifactIndex: String(view.next.index) }
      })
    );
  }
  li.append(grid);
  if (view.exhausted) {
    li.append(noteEl(doc, translate(K.allReceived), `keepsake-series-${kind}-all`));
  } else {
    li.append(noteEl(doc, translate(K.continues), `keepsake-series-${kind}-continues`));
  }
}

/**
 * @param {Document} doc
 * @param {ReturnType<typeof buildKeepsakeArtifactSeriesDisplay>} model
 * @param {(key: string) => string} [translate]
 * @returns {HTMLLIElement}
 */
export function createKeepsakeArtifactSeriesShelf(doc, model, translate = t) {
  injectStyles(doc);
  const li = doc.createElement('li');
  li.className = 'keepsake-artifact-series-shelf';
  li.dataset.testid = KEEPSAKE_ARTIFACT_SERIES_SHELF_TESTID;
  li.dataset.tipMode = model.tipMode;
  li.setAttribute?.('aria-label', translate(K.sectionTitle));

  const title = doc.createElement('p');
  title.className = 'keepsake-artifact-series-shelf__title';
  title.textContent = translate(K.sectionTitle);
  li.append(title);

  li.append(subtitleEl(doc, translate(K.imprintSection), 'keepsake-series-imprint-title'));
  const imprintGrid = gridEl(doc);
  imprintGrid.className += ' keepsake-artifact-series-shelf__grid--milestones';
  imprintGrid.dataset.testid = 'keepsake-series-imprint-grid';
  for (const slot of model.imprintSlots) {
    const lines = [
      translate(slot.earned ? K.earned : K.inProgress),
      fill(translate(K.imprintMinutes), { minutes: slot.minutes.toLocaleString('en-US') })
    ];
    if (!slot.earned) {
      lines.push(
        fill(translate(K.imprintProgress), {
          minutes: String(slot.minutesSoFar),
          target: String(slot.minutes)
        })
      );
    }
    lines.push(translate(K.imprintNote));
    imprintGrid.append(
      itemEl(doc, {
        src: slot.src,
        name: itemName(translate, slot.artifactIndex),
        lines,
        testid: `keepsake-series-imprint-${slot.minutes}`,
        earned: slot.earned,
        data: { artifactIndex: String(slot.artifactIndex), minutes: String(slot.minutes) }
      })
    );
  }
  li.append(imprintGrid);

  li.append(subtitleEl(doc, translate(K.continuationSection), 'keepsake-series-continuation-title'));
  appendTrack(doc, li, model.practice, 'practice', translate);
  appendTrack(doc, li, model.tea, 'tea', translate);
  return li;
}

/** Alias kept for callers that prefer a "build" name. */
export const buildKeepsakeArtifactSeriesShelf = createKeepsakeArtifactSeriesShelf;

/**
 * Append the shelf to an imprints list. Read-only; failures never break the panel.
 *
 * @param {HTMLElement | null | undefined} listEl
 * @param {Storage | null | undefined} [storage]
 * @param {{ tipMode?: 'paid' | 'free' }} [opts]
 * @returns {HTMLLIElement | null}
 */
export function appendKeepsakeArtifactSeriesShelf(listEl, storage, opts = {}) {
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
    const shelf = createKeepsakeArtifactSeriesShelf(
      doc,
      resolveKeepsakeArtifactSeriesDisplay(store, opts)
    );
    listEl.append(shelf);
    return shelf;
  } catch {
    return null;
  }
}

/** Alias kept for callers that prefer a "mount" name. */
export const mountKeepsakeArtifactSeriesShelf = appendKeepsakeArtifactSeriesShelf;
