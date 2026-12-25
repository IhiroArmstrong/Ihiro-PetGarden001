/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Growth Journey detail local notes: read-only Inner Mirror change moments and
// the latest 3 daily noticing notes; deleted records disappear on re-render.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  GROWTH_JOURNEY_LOCAL_NOTES_DIARY_LIMIT,
  growthJourneyLocalNotesModel,
  paintGrowthJourneyLocalNotes
} from './growthJourneyLocalNotes.js';
import {
  INNER_MIRROR_STORAGE_KEY,
  addInnerMirrorChangeMoment,
  forgetInnerMirror
} from './innerMirror/innerMirrorStore.js';
import {
  appendGrowthJournalEntry,
  clearGrowthJournalEntries
} from './growthJournal/growthJournalStore.js';
import slice from '../locales/slices/growth-journey-your-focus.json' with { type: 'json' };

const t = (key) => slice.en[key] ?? key;

function memStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

/** Minimal element good enough for the painter (no jsdom in unit tests). */
function fakeDoc() {
  const make = (tag) => {
    const el = {
      tagName: tag,
      children: [],
      dataset: {},
      className: '',
      hidden: false,
      textContent: '',
      appendChild(c) {
        this.children.push(c);
        return c;
      },
      replaceChildren(...c) {
        this.children = [...c];
      }
    };
    return el;
  };
  return { createElement: make };
}

function allText(el) {
  return [el.textContent, ...el.children.flatMap((c) => allText(c))].join(' | ');
}

function items(section, kind) {
  const out = [];
  const walk = (el) => {
    if (el.tagName === 'li' && el.dataset.kind === kind) out.push(el);
    el.children.forEach(walk);
  };
  walk(section);
  return out;
}

describe('growth journey local notes', () => {
  it('is empty with no records', () => {
    const m = growthJourneyLocalNotesModel(memStorage());
    assert.equal(m.empty, true);
    assert.deepEqual(m.changes, []);
    assert.deepEqual(m.diary, []);
  });

  it('shows change moments newest first and only the latest 3 diary notes', () => {
    const s = memStorage();
    addInnerMirrorChangeMoment(s, { text: 'I pause before reacting', now: '2026-12-01T08:00:00.000Z' });
    addInnerMirrorChangeMoment(s, { text: 'Sleep comes easier', now: '2026-12-05T08:00:00.000Z' });
    for (let d = 1; d <= 5; d += 1) {
      appendGrowthJournalEntry(s, {
        text: `note ${d}`,
        source: 'diary',
        at: `2026-12-0${d}T09:00:00.000Z`
      });
    }
    appendGrowthJournalEntry(s, { text: 'confide line', source: 'confide', at: '2026-12-06T09:00:00.000Z' });
    const m = growthJourneyLocalNotesModel(s);
    assert.equal(m.empty, false);
    assert.deepEqual(m.changes.map((r) => r.text), ['Sleep comes easier', 'I pause before reacting']);
    assert.equal(GROWTH_JOURNEY_LOCAL_NOTES_DIARY_LIMIT, 3);
    assert.deepEqual(m.diary.map((r) => r.text), ['note 5', 'note 4', 'note 3']);
    assert.equal(m.diary[0].day, '2026-12-05');
  });

  it('renders, then hides deleted records on the next render', () => {
    const s = memStorage();
    const doc = fakeDoc();
    const section = doc.createElement('section');
    addInnerMirrorChangeMoment(s, { text: 'More patient at work', now: '2026-12-02T08:00:00.000Z' });
    appendGrowthJournalEntry(s, { text: 'Noticed the breath', source: 'diary', at: '2026-12-03T09:00:00.000Z' });

    assert.equal(paintGrowthJourneyLocalNotes(section, s, t, doc), true);
    assert.equal(section.hidden, false);
    assert.equal(items(section, 'changes').length, 1);
    assert.equal(items(section, 'diary').length, 1);
    assert.match(allText(section), /More patient at work/);
    assert.match(allText(section), /Noticed the breath/);

    // Delete the diary notes only: diary group goes, change stays.
    clearGrowthJournalEntries(s);
    paintGrowthJourneyLocalNotes(section, s, t, doc);
    assert.equal(section.hidden, false);
    assert.equal(items(section, 'diary').length, 0);
    assert.equal(items(section, 'changes').length, 1);
    assert.doesNotMatch(allText(section), /Noticed the breath/);

    // Delete everything in Inner Mirror: the whole block disappears.
    forgetInnerMirror(s);
    s.removeItem(INNER_MIRROR_STORAGE_KEY);
    paintGrowthJourneyLocalNotes(section, s, t, doc);
    assert.equal(section.hidden, true);
    assert.equal(section.children.length, 0);
    assert.equal(items(section, 'changes').length, 0);
  });

  it('hides the block when nothing was ever recorded', () => {
    const doc = fakeDoc();
    const section = doc.createElement('section');
    assert.equal(paintGrowthJourneyLocalNotes(section, memStorage(), t, doc), false);
    assert.equal(section.hidden, true);
  });

  it('headings exist in en / zh / ja with local-only tone', () => {
    for (const loc of ['en', 'zh', 'ja']) {
      const t = (key) => slice[loc][key];
      for (const key of [
        'GROWTH_JOURNEY_LOCAL_NOTES_HEADING',
        'GROWTH_JOURNEY_LOCAL_NOTES_LOCAL_ONLY',
        'GROWTH_JOURNEY_LOCAL_NOTES_CHANGES',
        'GROWTH_JOURNEY_LOCAL_NOTES_DIARY'
      ]) {
        const v = t(key);
        assert.ok(v && v !== key, `${loc} ${key}`);
      }
    }
    assert.match(slice.en.GROWTH_JOURNEY_LOCAL_NOTES_LOCAL_ONLY, /this device/);
    assert.match(slice.zh.GROWTH_JOURNEY_LOCAL_NOTES_LOCAL_ONLY, /本机/);
    assert.match(slice.ja.GROWTH_JOURNEY_LOCAL_NOTES_LOCAL_ONLY, /この端末/);
  });

  it('detail UI re-reads the notes on every refresh', () => {
    const ui = readFileSync(
      fileURLToPath(new URL('../ui/GrowthJourneyDetailUI.js', import.meta.url)),
      'utf8'
    );
    const refresh = ui.slice(ui.indexOf('  _refresh() {'));
    assert.match(refresh.slice(0, refresh.indexOf('\n  }\n')), /paintGrowthJourneyLocalNotes\(this\.localNotesEl, this\._storage\(\), t/);
  });
});
