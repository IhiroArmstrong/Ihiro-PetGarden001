/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Growth Journey detail — read-only "what you noted on this device".
 * Shows the changes the user marked in Inner Mirror (changeMoments) and the
 * most recent Daily noticing notes. No analysis, no judgement, no generation,
 * and never used to decide a stage. Reads local storage fresh on every call,
 * so deleted records disappear on the next render.
 */

import { readInnerMirrorState } from './innerMirror/innerMirrorStore.js';
import { listLocalDiaryEntries } from './growthJournal/growthJournalStore.js';

export const GROWTH_JOURNEY_LOCAL_NOTES_DIARY_LIMIT = 3;

/**
 * @param {unknown} at ISO timestamp
 * @returns {string} YYYY-MM-DD or ''
 */
function dayOf(at) {
  const s = typeof at === 'string' ? at : '';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

/**
 * @param {unknown} storage
 * @param {{ diaryLimit?: number }} [opts]
 * @returns {{
 *   changes: { at: string, day: string, text: string }[],
 *   diary: { at: string, day: string, text: string }[],
 *   empty: boolean
 * }}
 */
export function growthJourneyLocalNotesModel(storage, opts = {}) {
  const limitRaw = Number(opts.diaryLimit);
  const limit =
    Number.isFinite(limitRaw) && limitRaw >= 0
      ? Math.floor(limitRaw)
      : GROWTH_JOURNEY_LOCAL_NOTES_DIARY_LIMIT;

  let moments = [];
  try {
    moments = readInnerMirrorState(storage).changeMoments || [];
  } catch {
    moments = [];
  }
  const changes = moments
    .filter((row) => row && typeof row.text === 'string' && row.text.trim())
    .slice()
    .sort((a, b) => (a.at === b.at ? 0 : a.at < b.at ? 1 : -1))
    .map((row) => ({ at: row.at, day: dayOf(row.at), text: row.text.trim() }));

  let diaryRows = [];
  try {
    diaryRows = listLocalDiaryEntries(storage) || [];
  } catch {
    diaryRows = [];
  }
  const diary = diaryRows
    .filter((row) => row && typeof row.text === 'string' && row.text.trim())
    .slice(0, limit)
    .map((row) => ({ at: row.at, day: dayOf(row.at), text: row.text.trim() }));

  return { changes, diary, empty: changes.length === 0 && diary.length === 0 };
}

/**
 * Rebuild the notes section from local storage. Hides the whole block when
 * there is nothing to show. User text is written with textContent only.
 *
 * @param {HTMLElement | null} section
 * @param {unknown} storage
 * @param {(key: string) => string} translate
 * @param {Document} [doc]
 * @returns {boolean} true when the block is shown
 */
export function paintGrowthJourneyLocalNotes(
  section,
  storage,
  translate,
  doc = section?.ownerDocument ?? globalThis.document
) {
  if (!section || !doc || typeof doc.createElement !== 'function') return false;
  const model = growthJourneyLocalNotesModel(storage);
  section.replaceChildren();
  if (model.empty) {
    section.hidden = true;
    return false;
  }
  section.hidden = false;

  const heading = doc.createElement('p');
  heading.className = 'growth-journey-detail__local-notes-title';
  heading.dataset.testid = 'growth-journey-local-notes-title';
  heading.textContent = translate('GROWTH_JOURNEY_LOCAL_NOTES_HEADING');
  section.appendChild(heading);

  const localNote = doc.createElement('p');
  localNote.className = 'growth-journey-detail__local-notes-local';
  localNote.dataset.testid = 'growth-journey-local-notes-local';
  localNote.textContent = translate('GROWTH_JOURNEY_LOCAL_NOTES_LOCAL_ONLY');
  section.appendChild(localNote);

  const addGroup = (kind, titleKey, rows) => {
    if (!rows.length) return;
    const group = doc.createElement('div');
    group.className = 'growth-journey-detail__local-notes-group';
    group.dataset.kind = kind;
    group.dataset.testid = `growth-journey-local-notes-${kind}`;
    const title = doc.createElement('p');
    title.className = 'growth-journey-detail__local-notes-group-title';
    title.textContent = translate(titleKey);
    group.appendChild(title);
    const list = doc.createElement('ul');
    list.className = 'growth-journey-detail__local-notes-list';
    for (const row of rows) {
      const li = doc.createElement('li');
      li.className = 'growth-journey-detail__local-notes-item';
      li.dataset.kind = kind;
      if (row.day) {
        const day = doc.createElement('span');
        day.className = 'growth-journey-detail__local-notes-day';
        day.textContent = row.day;
        li.appendChild(day);
      }
      const text = doc.createElement('span');
      text.className = 'growth-journey-detail__local-notes-text';
      text.textContent = row.text;
      li.appendChild(text);
      list.appendChild(li);
    }
    group.appendChild(list);
    section.appendChild(group);
  };

  addGroup('changes', 'GROWTH_JOURNEY_LOCAL_NOTES_CHANGES', model.changes);
  addGroup('diary', 'GROWTH_JOURNEY_LOCAL_NOTES_DIARY', model.diary);
  return true;
}
