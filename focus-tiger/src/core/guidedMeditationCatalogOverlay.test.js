/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { GUIDED_MEDITATION_SCRIPT_LESSONS } from './guidedMeditationScriptCatalog.js';
import { GUIDED_MEDITATION_LESSONS } from './guidedMeditationLessons.js';
import {
  GUIDED_MEDITATION_CATALOG_STORAGE_KEY,
  applyGuidedMeditationCatalogOverlay,
  clearGuidedMeditationCatalogOverlay,
  findActiveGuidedMeditationScriptLesson,
  getActiveGuidedMeditationMediaLessons,
  getActiveGuidedMeditationScriptLessons,
  getGuidedMeditationCatalogOverlay,
  normalizeGuidedMeditationMediaRef,
  hydrateGuidedMeditationCatalogOverlay,
  onGuidedMeditationCatalogChange,
  parseGuidedMeditationCatalogOverlay,
  resetGuidedMeditationCatalogOverlayForTests,
  resolveGuidedMeditationLessonText
} from './guidedMeditationCatalogOverlay.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from './localStateKeys.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map
  };
}

const ids = (rows) => rows.map((r) => r.id);

beforeEach(() => {
  resetGuidedMeditationCatalogOverlayForTests();
});

describe('guidedMeditationCatalogOverlay validation', () => {
  it('built-in snapshot (freeze shape) yields no overlay', () => {
    const payload = {
      schemaVersion: 1,
      source: 'freeze',
      scriptLessons: JSON.parse(JSON.stringify(GUIDED_MEDITATION_SCRIPT_LESSONS)),
      mediaLessons: JSON.parse(JSON.stringify(GUIDED_MEDITATION_LESSONS))
    };
    assert.equal(parseGuidedMeditationCatalogOverlay(payload), null);
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
  });

  it('rejects unusable envelopes', () => {
    for (const bad of [null, [], 'x', {}, { schemaVersion: 2, scriptLessons: [] }, { schemaVersion: 1, scriptLessons: 'nope' }]) {
      assert.equal(parseGuidedMeditationCatalogOverlay(bad), null);
    }
  });

  it('drops malformed and unknown entries but keeps valid ones', () => {
    const overlay = parseGuidedMeditationCatalogOverlay({
      schemaVersion: 1,
      scriptLessons: [
        { id: 'body-scan-relaxation', nominalMinutes: 7 },
        { id: 'not-a-built-in-lesson', nominalMinutes: 4 },
        { id: 'breath-anchor-beginner', nominalMinutes: -3 },
        { id: 'thoughts-letting-go', titles: { zh: '只有中文' } },
        { id: 'thoughts-letting-go', titles: { en: 'dup ok?' } }
      ]
    });
    assert.deepEqual(overlay.scriptLessons, [
      { id: 'body-scan-relaxation', nominalMinutes: 7 },
      { id: 'thoughts-letting-go', titles: { en: 'dup ok?' } }
    ]);
  });

  it('never takes script steps from remote', () => {
    applyGuidedMeditationCatalogOverlay({
      schemaVersion: 1,
      scriptLessons: [
        {
          id: 'breath-anchor-beginner',
          titles: { en: 'Remote title' },
          steps: [{ id: 'evil', pauseSec: 0, sentences: ['remote sentence'] }]
        }
      ]
    }, { persist: false });
    const lesson = findActiveGuidedMeditationScriptLesson('breath-anchor-beginner');
    assert.equal(lesson.steps, GUIDED_MEDITATION_SCRIPT_LESSONS[0].steps);
    assert.deepEqual(lesson.titles, { en: 'Remote title' });
  });

  it('validates media refs: https on the delivery host or relative keys only', () => {
    assert.equal(
      normalizeGuidedMeditationMediaRef('https://media.twinsology.com/v1/a.mp4'),
      'https://media.twinsology.com/v1/a.mp4'
    );
    assert.equal(
      normalizeGuidedMeditationMediaRef('v1/a.mp4'),
      'https://media.twinsology.com/v1/a.mp4'
    );
    for (const bad of [
      'http://media.twinsology.com/v1/a.mp4',
      'javascript:alert(1)',
      '//evil.example/a.mp4',
      'https://evil.example/a.mp4',
      'https://user:pw@media.twinsology.com/a.mp4',
      'v1/../../etc',
      ''
    ]) {
      assert.equal(normalizeGuidedMeditationMediaRef(bad), null, bad);
    }
    const overlay = parseGuidedMeditationCatalogOverlay({
      schemaVersion: 1,
      mediaLessons: [
        { id: 'concepts-habits-intro', nominalMinutes: 6, videoUrl: 'https://evil.example/x.mp4' },
        { id: 'what-is-zen-ancient-wisdom', durationSec: 1200, videoUrl: 'v1/what-is-zen-ancient-wisdom.mp4' }
      ]
    });
    assert.deepEqual(overlay.mediaLessons, [{ id: 'what-is-zen-ancient-wisdom', durationSec: 1200 }]);
  });

  it('media URL / hash overrides are ignored; built-in integrity fields stay', () => {
    applyGuidedMeditationCatalogOverlay({
      schemaVersion: 1,
      mediaLessons: [
        {
          id: 'concepts-habits-intro',
          durationSec: 300,
          videoUrl: 'https://media.twinsology.com/v2/other.mp4',
          deliverySha256: 'f'.repeat(64)
        }
      ]
    }, { persist: false });
    const [first] = getActiveGuidedMeditationMediaLessons();
    assert.equal(first.durationSec, 300);
    assert.equal(first.videoUrl, GUIDED_MEDITATION_LESSONS[0].videoUrl);
    assert.equal(first.deliverySha256, GUIDED_MEDITATION_LESSONS[0].deliverySha256);
  });
});

describe('guidedMeditationCatalogOverlay active catalog', () => {
  it('hides, reorders and retitles built-in script lessons', () => {
    applyGuidedMeditationCatalogOverlay({
      schemaVersion: 1,
      scriptLessons: [
        { id: 'thoughts-letting-go', titles: { en: 'Letting go', ja: '手放す' } },
        { id: 'body-scan-relaxation', enabled: false },
        { id: 'breath-anchor-beginner' }
      ]
    }, { persist: false });
    const active = getActiveGuidedMeditationScriptLessons();
    assert.deepEqual(ids(active), ['thoughts-letting-go', 'breath-anchor-beginner']);
    const t = (key) => 'i18n:' + key;
    assert.equal(resolveGuidedMeditationLessonText(active[0], 'title', 'ja', t), '手放す');
    assert.equal(resolveGuidedMeditationLessonText(active[0], 'title', 'zh', t), 'Letting go');
    assert.equal(
      resolveGuidedMeditationLessonText(active[1], 'title', 'en', t),
      'i18n:GUIDED_MEDITATION_SCRIPT_BREATH_TITLE'
    );
    // Hidden lesson still resolvable for an in-flight session / credit.
    assert.equal(findActiveGuidedMeditationScriptLesson('body-scan-relaxation')?.id, 'body-scan-relaxation');
  });

  it('partial lists do not reorder; explicit order does', () => {
    applyGuidedMeditationCatalogOverlay({
      schemaVersion: 1,
      scriptLessons: [{ id: 'thoughts-letting-go', nominalMinutes: 8 }]
    }, { persist: false });
    assert.deepEqual(ids(getActiveGuidedMeditationScriptLessons()), ids(GUIDED_MEDITATION_SCRIPT_LESSONS));
    applyGuidedMeditationCatalogOverlay({
      schemaVersion: 1,
      scriptLessons: [{ id: 'breath-anchor-beginner', order: 9 }]
    }, { persist: false });
    assert.deepEqual(ids(getActiveGuidedMeditationScriptLessons()), [
      'body-scan-relaxation',
      'thoughts-letting-go',
      'breath-anchor-beginner'
    ]);
  });

  it('never hides every lesson', () => {
    applyGuidedMeditationCatalogOverlay({
      schemaVersion: 1,
      scriptLessons: GUIDED_MEDITATION_SCRIPT_LESSONS.map((l) => ({ id: l.id, enabled: false }))
    }, { persist: false });
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
  });

  it('persists a normalized snapshot, rehydrates it, and clears back to built-in', () => {
    assert.ok(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(GUIDED_MEDITATION_CATALOG_STORAGE_KEY));
    const storage = memoryStorage();
    let changes = 0;
    onGuidedMeditationCatalogChange(() => changes++);
    assert.equal(
      applyGuidedMeditationCatalogOverlay({
        schemaVersion: 1,
        scriptLessons: [{ id: 'body-scan-relaxation', blurbs: { en: 'Remote blurb' } }]
      }, { storage }),
      true
    );
    assert.equal(changes, 1);
    const stored = JSON.parse(storage.getItem(GUIDED_MEDITATION_CATALOG_STORAGE_KEY));
    assert.deepEqual(stored, {
      schemaVersion: 1,
      scriptLessons: [{ id: 'body-scan-relaxation', blurbs: { en: 'Remote blurb' } }]
    });

    resetGuidedMeditationCatalogOverlayForTests();
    hydrateGuidedMeditationCatalogOverlay(storage);
    assert.deepEqual(getGuidedMeditationCatalogOverlay(), stored);

    clearGuidedMeditationCatalogOverlay({ storage });
    assert.equal(storage.getItem(GUIDED_MEDITATION_CATALOG_STORAGE_KEY), null);
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
  });

  it('corrupt cached snapshot falls back to built-in', () => {
    const storage = memoryStorage({ [GUIDED_MEDITATION_CATALOG_STORAGE_KEY]: '{not json' });
    hydrateGuidedMeditationCatalogOverlay(storage);
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
  });
});
