/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T136-K2 — 30-day comparison, explicit local AI polish, confirmed share. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildQuietReflection30dCompare
} from './quietReflection30dCompare.js';
import {
  confirmQuietReflectionPolishDraft,
  polishQuietReflectionWithDesktopLocalAi,
  requestQuietReflectionPolish
} from './quietReflectionAiPolish.js';
import {
  QUIET_REFLECTION_STORAGE_KEY,
  readAuthorizedQuietReflectionSummary,
  readQuietReflectionCompanionShare,
  readQuietReflectionWeek,
  saveQuietReflectionWeek
} from './quietReflectionStore.js';
import { INNER_MIRROR_STORAGE_KEY } from '../innerMirror/innerMirrorStore.js';
import {
  LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS,
  LOCAL_COMPANION_CONTEXT_MAX_LINES,
  LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS,
  LOCAL_COMPANION_QUIET_REFLECTION_PREFIX,
  collectLocalCompanionContextLines
} from '../confide/localCompanionContext.js';
import {
  armConfideSafetyGenerateLatch,
  resetConfideSafetyGenerateLatchForTests
} from '../confide/confideSafetyGenerateLatch.js';
import { GROWTH_JOURNAL_STORAGE_KEY } from '../growthJournal/growthJournalStore.js';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    keys: () => [...map.keys()]
  };
}

const NOW = new Date(2026, 11, 28, 10, 0, 0);
let seq = 0;
function entry(daysAgo, themes, extra = {}) {
  seq += 1;
  const d = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - daysAgo, 12);
  return {
    id: `k2-${seq}`,
    at: d.toISOString(),
    text: extra.text ?? 'a quiet note',
    themes,
    themeStatus: 'active',
    ...extra
  };
}
function mirrorState(entries) {
  return { [INNER_MIRROR_STORAGE_KEY]: JSON.stringify({ entries, themeMarks: {}, changeMoments: [] }) };
}

describe('quietReflection30dCompare', () => {
  it('reuses the monthly review for the last 30 days and the 30 days before', () => {
    const storage = memoryStorage(
      mirrorState([
        entry(40, ['rush']),
        entry(45, ['rush']),
        entry(50, ['tired']),
        entry(3, ['pause']),
        entry(8, ['pause']),
        entry(12, ['tired'])
      ])
    );
    const r = buildQuietReflection30dCompare(storage, { now: NOW });
    assert.equal(r.kind, 'compare');
    assert.deepEqual(r.earlier.themeKeys.slice().sort(), ['rush', 'tired']);
    assert.deepEqual(r.recent.themeKeys.slice().sort(), ['pause', 'tired']);
    assert.deepEqual(r.stayed, ['tired']);
    assert.deepEqual(r.newlyNoticed, ['pause']);
    assert.deepEqual(r.quieterNow, ['rush']);
    assert.equal(r.observation.evaluative, false);
    const src = readFileSync(new URL('./quietReflection30dCompare.js', import.meta.url), 'utf8');
    assert.match(src, /buildInnerMirrorMonthlyReview/);
    assert.doesNotMatch(src, /setItem/);
  });

  it('keeps crisis entries out of both windows', () => {
    // Crisis rows are never persisted by the Inner Mirror store, so feed the
    // raw state directly to prove the monthly review's exclusion is reused.
    const state = {
      entries: [
        entry(40, ['rush']),
        entry(45, ['rush']),
        entry(50, ['rush']),
        entry(3, ['pause']),
        entry(8, ['pause']),
        entry(12, ['pause']),
        entry(5, ['avoid'], { text: 'I want to kill myself' }),
        entry(6, ['avoid'], { crisis: true }),
        entry(42, ['avoid'], { semanticCrisis: true })
      ],
      themeMarks: {}
    };
    const r = buildQuietReflection30dCompare(null, { now: NOW, state });
    const all = [...r.earlier.themeKeys, ...r.recent.themeKeys, ...r.newlyNoticed];
    assert.ok(!all.includes('avoid'), JSON.stringify(r));
  });

  it('falls back quietly when there is not enough 30-day history, with no scores', () => {
    const storage = memoryStorage(mirrorState([entry(2, ['pause'])]));
    const r = buildQuietReflection30dCompare(storage, { now: NOW });
    assert.equal(r.kind, 'not-enough');
    assert.deepEqual(r.earlier.themeKeys, []);
    assert.deepEqual(r.recent.themeKeys, []);
    const json = JSON.stringify(r);
    assert.doesNotMatch(json, /count|percent|score|grade|better|worse|improved/i);
    const corrupt = memoryStorage({ [INNER_MIRROR_STORAGE_KEY]: '{bad' });
    assert.equal(buildQuietReflection30dCompare(corrupt, { now: NOW }).kind, 'not-enough');
  });
});

describe('quietReflectionAiPolish', () => {
  it('never calls the local AI unless the user explicitly clicks', async () => {
    let calls = 0;
    const polish = async () => {
      calls += 1;
      return { ok: true, text: 'draft' };
    };
    const r = await requestQuietReflectionPolish({ text: 'A quiet week.', polishWithLocalAi: polish });
    assert.equal(r.status, 'skipped');
    assert.equal(calls, 0);
  });

  it('returns a draft on explicit click and never saves it', async () => {
    const storage = memoryStorage();
    const r = await requestQuietReflectionPolish({
      text: 'busy week but I sat',
      explicitClick: true,
      polishWithLocalAi: async (text) => ({ ok: true, text: `Yin: "${text}, gently."` })
    });
    assert.equal(r.status, 'draft');
    assert.equal(r.draftText, 'busy week but I sat, gently.');
    assert.equal(r.saved, false);
    assert.equal(storage.getItem(QUIET_REFLECTION_STORAGE_KEY), null);
  });

  it('degrades gently when unavailable, offline, or the model throws', async () => {
    const thrown = await requestQuietReflectionPolish({
      text: 'A quiet week.',
      explicitClick: true,
      polishWithLocalAi: async () => {
        throw new Error('ECONNREFUSED stack trace');
      }
    });
    assert.equal(thrown.status, 'unavailable');
    assert.equal(thrown.messageKey, 'QUIET_REFLECTION_K2_POLISH_UNAVAILABLE');
    assert.doesNotMatch(JSON.stringify(thrown), /ECONNREFUSED|stack/);

    const noBridge = await polishQuietReflectionWithDesktopLocalAi('A quiet week.', { bridge: null });
    assert.equal(noBridge.ok, false);
    const offline = await polishQuietReflectionWithDesktopLocalAi('A quiet week.', {
      bridge: { generate: async () => ({ ok: true, text: 'x' }) },
      globalObj: { navigator: { onLine: false } }
    });
    assert.equal(offline.reason, 'offline');
    const notReady = await polishQuietReflectionWithDesktopLocalAi('A quiet week.', {
      bridge: {
        getStatus: async () => ({ phase: 'downloading' }),
        generate: async () => ({ ok: true, text: 'x' })
      },
      globalObj: {}
    });
    assert.equal(notReady.ok, false);
    let payload = null;
    const ready = await polishQuietReflectionWithDesktopLocalAi('A quiet week.', {
      bridge: {
        getStatus: async () => ({ phase: 'ready' }),
        generate: async (p) => {
          payload = p;
          return { ok: true, text: 'A calm week.' };
        }
      },
      globalObj: {}
    });
    assert.deepEqual(ready, { ok: true, text: 'A calm week.' });
    assert.equal(payload.purpose, 'reflection_companion');
    assert.equal(payload.reflectionAnswers.notice, 'A quiet week.');
  });

  it('refuses polish for crisis wording without calling the model', async () => {
    let calls = 0;
    const r = await requestQuietReflectionPolish({
      text: 'I want to kill myself',
      explicitClick: true,
      polishWithLocalAi: async () => {
        calls += 1;
        return { ok: true, text: 'x' };
      }
    });
    assert.equal(r.status, 'crisis');
    assert.equal(calls, 0);
  });

  it('saves only after explicit confirmation; cancel writes nothing', () => {
    const storage = memoryStorage();
    saveQuietReflectionWeek(storage, { reflection: 'original line', noteToNextWeek: 'be kind' }, { now: NOW });
    const before = storage.getItem(QUIET_REFLECTION_STORAGE_KEY);
    const notConfirmed = confirmQuietReflectionPolishDraft(
      storage,
      { draftText: 'polished line', confirmed: false, shareWithCompanion: true },
      { now: NOW }
    );
    assert.equal(notConfirmed.ok, false);
    assert.equal(storage.getItem(QUIET_REFLECTION_STORAGE_KEY), before);

    const saved = confirmQuietReflectionPolishDraft(
      storage,
      { draftText: 'polished line', confirmed: true, shareWithCompanion: false },
      { now: NOW }
    );
    assert.equal(saved.ok, true);
    const week = readQuietReflectionWeek(storage, { now: NOW });
    assert.equal(week.reflection, 'polished line');
    assert.equal(week.noteToNextWeek, 'be kind');
    assert.equal(readQuietReflectionCompanionShare(storage).shareWithCompanion, false);
    assert.equal(readAuthorizedQuietReflectionSummary(storage), '');

    const crisis = confirmQuietReflectionPolishDraft(
      storage,
      { draftText: 'I want to kill myself', confirmed: true, shareWithCompanion: true },
      { now: NOW }
    );
    assert.equal(crisis.reason, 'crisis');
    assert.equal(readQuietReflectionWeek(storage, { now: NOW }).reflection, 'polished line');
  });

  it('keeps the companion share across an ordinary weekly save', () => {
    const storage = memoryStorage();
    confirmQuietReflectionPolishDraft(
      storage,
      { draftText: 'shared line', confirmed: true, shareWithCompanion: true },
      { now: NOW }
    );
    saveQuietReflectionWeek(storage, { noteToNextWeek: 'later note' }, { now: NOW });
    assert.equal(readAuthorizedQuietReflectionSummary(storage), 'shared line');
    assert.deepEqual(storage.keys(), [QUIET_REFLECTION_STORAGE_KEY]);
  });
});

describe('localCompanionContext quiet reflection opt-in', () => {
  function shared(shareWithCompanion, summary = 'I noticed I slow down when I pause.') {
    const storage = memoryStorage();
    confirmQuietReflectionPolishDraft(
      storage,
      { draftText: summary, confirmed: true, shareWithCompanion },
      { now: NOW }
    );
    return storage;
  }
  const sharedLines = (lines) => lines.filter((l) => l.startsWith(LOCAL_COMPANION_QUIET_REFLECTION_PREFIX));

  it('adds nothing when no summary is authorized or the toggle is off', () => {
    resetConfideSafetyGenerateLatchForTests();
    assert.deepEqual(collectLocalCompanionContextLines(memoryStorage(), NOW), []);
    assert.deepEqual(sharedLines(collectLocalCompanionContextLines(shared(false), NOW)), []);
  });

  it('adds exactly one authorized line when confirmed and opted in', () => {
    resetConfideSafetyGenerateLatchForTests();
    const lines = collectLocalCompanionContextLines(shared(true), NOW);
    assert.equal(sharedLines(lines).length, 1);
    assert.match(lines.join('\n'), /slow down when I pause/);
  });

  it('omits the line under the crisis safety latch or an active crisis gate', () => {
    resetConfideSafetyGenerateLatchForTests();
    const storage = shared(true);
    assert.equal(sharedLines(collectLocalCompanionContextLines(storage, NOW, { crisisSafetyGateActive: true })).length, 0);
    armConfideSafetyGenerateLatch();
    assert.equal(sharedLines(collectLocalCompanionContextLines(storage, NOW)).length, 0);
    resetConfideSafetyGenerateLatchForTests();
    const crisis = shared(true, 'I want to kill myself');
    assert.equal(sharedLines(collectLocalCompanionContextLines(crisis, NOW)).length, 0);
  });

  it('never exceeds the 12-line / 160-char / 1200-char budget', () => {
    resetConfideSafetyGenerateLatchForTests();
    const storage = shared(true, 'x'.repeat(200));
    const entries = [];
    for (let i = 0; i < 6; i += 1) {
      entries.push({ id: `j${i}`, at: new Date(2026, 11, 20 + i).toISOString(), text: `journal ${i} ` + 'y'.repeat(100) });
    }
    storage.setItem(GROWTH_JOURNAL_STORAGE_KEY, JSON.stringify({ entries }));
    const lines = collectLocalCompanionContextLines(storage, NOW);
    assert.ok(lines.length <= LOCAL_COMPANION_CONTEXT_MAX_LINES);
    for (const l of lines) assert.ok(l.length <= LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS, l);
    assert.ok(lines.reduce((n, l) => n + l.length, 0) <= LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS);
    const base = collectLocalCompanionContextLines(shared(false), NOW);
    storage.setItem(GROWTH_JOURNAL_STORAGE_KEY, JSON.stringify({ entries }));
  });
});
