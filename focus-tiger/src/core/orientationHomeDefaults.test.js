/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ORIENTATION_HOME_DEFAULTS,
  getOrientationHomeDefaults,
  hasStoredAmbientPreference,
  readPersistedOrientationChoice,
  resolveOrientationAmbientSuggestion,
  resolveOrientationDefaultAmbientId,
  resolveOrientationDefaultFocusMinutes
} from './orientationHomeDefaults.js';
import {
  FOCUS_DURATION_DEFAULT_MINUTES,
  FOCUS_DURATION_STORAGE_KEY,
  savePreferredFocusDurationMinutes,
  hasStoredFocusDurationPreference
} from './focusDuration.js';
import {
  COLD_START_GOAL_CHOICE_LOCAL_KEY,
  COLD_START_GOAL_SESSION_KEY
} from './coldStartGoalGate.js';
import { resolveHighlightFocusMinutes, resolvePrefStateReadModel } from './prefStateResolver.js';
import { ORIENTATION_AMBIENT_PREF_STORAGE_KEY } from './orientationHomeDefaults.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    snapshot() {
      return Object.fromEntries(map.entries());
    }
  };
}

function throwingStorage() {
  return {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    }
  };
}

test('D1–D4 mapping uses valid focus chips and keeps ambient suggestion gentle', () => {
  assert.equal(ORIENTATION_HOME_DEFAULTS['study-work'].focusMinutes, 25);
  assert.equal(ORIENTATION_HOME_DEFAULTS.breath.focusMinutes, 10);
  assert.equal(ORIENTATION_HOME_DEFAULTS.mindfulness.focusMinutes, 15);
  assert.equal(ORIENTATION_HOME_DEFAULTS.confide.focusMinutes, 10);
  assert.equal(resolveOrientationDefaultFocusMinutes('study-work', 10), 25);
  assert.equal(resolveOrientationDefaultFocusMinutes('breath', 10), 10);
  assert.equal(resolveOrientationDefaultFocusMinutes('mindfulness', 10), 15);
  assert.equal(resolveOrientationDefaultFocusMinutes('confide', 10), 10);
  assert.equal(resolveOrientationDefaultAmbientId('breath', 'off'), 'morning-stillness');
  assert.equal(resolveOrientationDefaultAmbientId('study-work', 'off'), 'off');
  assert.equal(getOrientationHomeDefaults('browse'), null);
});

test('no orientation, browse, growth-journey, and unknown keep the existing default', () => {
  for (const orientation of [null, undefined, 'browse', 'growth-journey', 'focus', 'calm', 'nope', 25]) {
    assert.equal(
      resolveOrientationDefaultFocusMinutes(orientation, FOCUS_DURATION_DEFAULT_MINUTES),
      FOCUS_DURATION_DEFAULT_MINUTES
    );
    assert.equal(resolveOrientationDefaultAmbientId(orientation, null), null);
  }
});

test('highlight preselects D1 25 and D3 15 only when no duration preference is stored', () => {
  const d1 = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'study-work' });
  assert.equal(resolveHighlightFocusMinutes(d1), 25);
  assert.equal(resolvePrefStateReadModel(d1).highlightUsesProductDefault, true);
  assert.equal(d1.getItem(FOCUS_DURATION_STORAGE_KEY), null);

  const d3 = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'mindfulness' });
  assert.equal(resolveHighlightFocusMinutes(d3), 15);
  assert.equal(d3.getItem(FOCUS_DURATION_STORAGE_KEY), null);

  const d2 = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'breath' });
  assert.equal(resolveHighlightFocusMinutes(d2), 10);

  const d4 = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'confide' });
  assert.equal(resolveHighlightFocusMinutes(d4), 10);
});

test('no orientation, browse, and growth-journey keep highlight at 10', () => {
  assert.equal(resolveHighlightFocusMinutes(memoryStorage()), 10);
  assert.equal(
    resolveHighlightFocusMinutes(memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'browse' })),
    10
  );
  assert.equal(
    resolveHighlightFocusMinutes(
      memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'growth-journey' })
    ),
    10
  );
});

test('stored manual duration preference is never overwritten by orientation', () => {
  const store = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'study-work' });
  savePreferredFocusDurationMinutes(10, store);
  const before = store.getItem(FOCUS_DURATION_STORAGE_KEY);
  assert.equal(hasStoredFocusDurationPreference(store), true);
  assert.equal(resolveHighlightFocusMinutes(store), 10);
  assert.equal(resolvePrefStateReadModel(store).highlightUsesProductDefault, false);
  assert.equal(store.getItem(FOCUS_DURATION_STORAGE_KEY), before);

  savePreferredFocusDurationMinutes(45, store);
  assert.equal(resolveHighlightFocusMinutes(store), 45);
  assert.equal(JSON.parse(store.getItem(FOCUS_DURATION_STORAGE_KEY)).minutes, 45);
});

test('user changing duration later persists and wins over the orientation default', () => {
  const store = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'mindfulness' });
  assert.equal(resolveHighlightFocusMinutes(store), 15);
  savePreferredFocusDurationMinutes(25, store);
  assert.equal(resolveHighlightFocusMinutes(store), 25);
  savePreferredFocusDurationMinutes(10, store);
  assert.equal(resolveHighlightFocusMinutes(store), 10);
});

test('corrupt duration preference counts as stored and falls back to existing default', () => {
  const store = memoryStorage({
    [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'study-work',
    [FOCUS_DURATION_STORAGE_KEY]: '{not-json'
  });
  assert.equal(resolveHighlightFocusMinutes(store), 10);
});

test('corrupt or legacy orientation falls back to existing default', () => {
  const corrupt = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: '{bad' });
  assert.equal(resolveHighlightFocusMinutes(corrupt), 10);
  const legacy = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'focus' });
  assert.equal(readPersistedOrientationChoice(legacy), null);
  assert.equal(resolveHighlightFocusMinutes(legacy), 10);
});

test('storage exceptions fall back safely and do not throw', () => {
  const store = throwingStorage();
  assert.equal(readPersistedOrientationChoice(store), null);
  assert.equal(resolveHighlightFocusMinutes(store), 10);
  assert.equal(hasStoredAmbientPreference(store), true);
  assert.equal(
    resolveOrientationAmbientSuggestion({ localStorage: store, fallback: null }),
    null
  );
});

test('legacy session-only orientation is readable for the default mapping', () => {
  const local = memoryStorage();
  const session = memoryStorage({ [COLD_START_GOAL_SESSION_KEY]: 'study-work' });
  assert.equal(readPersistedOrientationChoice(local, session), 'study-work');
});

test('D2 ambient suggestion stays a suggestion and never writes ambient pref or enables sound', () => {
  const store = memoryStorage({ [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'breath' });
  assert.equal(
    resolveOrientationAmbientSuggestion({ localStorage: store, fallback: null }),
    'morning-stillness'
  );
  assert.equal(store.getItem(ORIENTATION_AMBIENT_PREF_STORAGE_KEY), null);

  const saved = memoryStorage({
    [COLD_START_GOAL_CHOICE_LOCAL_KEY]: 'breath',
    [ORIENTATION_AMBIENT_PREF_STORAGE_KEY]: JSON.stringify({ enabled: false, trackId: 'off' })
  });
  const before = saved.getItem(ORIENTATION_AMBIENT_PREF_STORAGE_KEY);
  assert.equal(
    resolveOrientationAmbientSuggestion({ localStorage: saved, fallback: null }),
    null
  );
  assert.equal(saved.getItem(ORIENTATION_AMBIENT_PREF_STORAGE_KEY), before);
});

test('orientation defaults do not mention or start a local model download', async () => {
  const src = await import('node:fs').then((fs) =>
    fs.readFileSync(new URL('./orientationHomeDefaults.js', import.meta.url), 'utf8')
  );
  assert.equal(/download|4\.22|localModel/i.test(src), false);
});
