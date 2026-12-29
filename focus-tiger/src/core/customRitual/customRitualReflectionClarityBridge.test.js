/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  inferClarityPracticeTypeForRitual,
  recordCustomRitualReflectionToClarityMoments
} from './customRitualReflectionClarityBridge.js';
import { listClarityMoments } from '../clarityMoments/clarityMomentsStore.js';
import { createCustomRitualPlaybackController } from './customRitualPlaybackController.js';

function memStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

test('T152-K2: inferClarityPracticeTypeForRitual maps grounding, breathing, and sit cleanly', () => {
  assert.equal(
    inferClarityPracticeTypeForRitual({ steps: [{ kind: 'grounding', durationSec: 60 }] }),
    'grounding'
  );
  assert.equal(
    inferClarityPracticeTypeForRitual({
      steps: [{ kind: 'breath', inhaleSec: 4, holdSec: 0, exhaleSec: 4, waitSec: 0, rounds: 3 }]
    }),
    'breathing'
  );
  assert.equal(
    inferClarityPracticeTypeForRitual({
      steps: [
        { kind: 'grounding', durationSec: 60 },
        { kind: 'silence', durationSec: 120 },
        { kind: 'reflection' }
      ]
    }),
    'sit'
  );
  assert.equal(inferClarityPracticeTypeForRitual(null), 'sit');
});

test('T152-K2: non-crisis reflection writes to clarityMomentsStore', () => {
  const storage = memStorage();
  const ritual = {
    id: 'crt_test_morning',
    steps: [
      { kind: 'grounding', durationSec: 60 },
      { kind: 'reflection', text: 'What feels clearer?' }
    ]
  };
  const res = recordCustomRitualReflectionToClarityMoments(
    {
      text: 'My shoulders softened and the next step feels simple.',
      skipped: false,
      completedAt: '2026-12-29T08:00:00.000Z',
      ritualId: ritual.id
    },
    { ritual, storage, locale: 'en' }
  );
  assert.equal(res.saved, true);
  assert.ok(res.moment);
  const rows = listClarityMoments({ storage, locale: 'en' });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].practiceType, 'grounding');
  assert.equal(rows[0].afterText, 'My shoulders softened and the next step feels simple.');
});

test('T152-K2: skipped or blank reflection does not write to clarityMomentsStore', () => {
  const storage = memStorage();
  const skipped = recordCustomRitualReflectionToClarityMoments(
    { text: 'Should not save', skipped: true },
    { storage, locale: 'en' }
  );
  assert.equal(skipped.saved, false);
  assert.equal(skipped.reason, 'skipped');

  const blank = recordCustomRitualReflectionToClarityMoments(
    { text: '   ', skipped: false },
    { storage, locale: 'en' }
  );
  assert.equal(blank.saved, false);
  assert.equal(blank.reason, 'empty');
  assert.equal(listClarityMoments({ storage, locale: 'en' }).length, 0);
});

test('T152-K2: crisis reflection is blocked fail-closed (both match and error)', () => {
  const storage = memStorage();
  const crisisRes = recordCustomRitualReflectionToClarityMoments(
    { text: 'I want to kill myself tonight', skipped: false },
    { storage, locale: 'en' }
  );
  assert.equal(crisisRes.saved, false);
  assert.equal(crisisRes.reason, 'crisis');
  assert.equal(listClarityMoments({ storage, locale: 'en' }).length, 0);

  const errRes = recordCustomRitualReflectionToClarityMoments(
    { text: 'A calm reflection', skipped: false },
    {
      storage,
      locale: 'en',
      crisisCheck: () => {
        throw new Error('crisis guard failure');
      }
    }
  );
  assert.equal(errRes.saved, false);
  assert.equal(errRes.reason, 'crisis');
  assert.equal(listClarityMoments({ storage, locale: 'en' }).length, 0);
});

test('T152-K2: throwing storage never throws or blocks ritual completion', () => {
  const brokenStorage = {
    getItem: () => {
      throw new Error('quota');
    },
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => {}
  };
  const res = recordCustomRitualReflectionToClarityMoments(
    { text: 'Clear and steady.', skipped: false },
    { storage: brokenStorage, locale: 'en' }
  );
  assert.equal(res.saved, false);
  assert.equal(res.reason, 'storage-unavailable');
});

test('T152-K2: playback controller with interactiveReflection:true writes reflection on submit and skips cleanly', () => {
  const storage = memStorage();
  let lastView = null;
  let finishedCount = 0;
  const hud = {
    open: false,
    show(v) {
      this.open = true;
      lastView = v;
    },
    hide() {
      this.open = false;
    },
    isOpen() {
      return this.open;
    }
  };
  const ritual = {
    id: 'crt_test_interactive',
    title: 'My Morning Ritual',
    locale: 'en',
    origin: 'user',
    ambientSoundId: null,
    steps: [
      { kind: 'grounding', durationSec: 2, text: 'Feel your feet.' },
      { kind: 'reflection', text: 'One quiet line.' }
    ]
  };
  const ctrl = createCustomRitualPlaybackController({
    hud,
    interactiveReflection: true,
    onReflectionSubmit: (payload) => {
      recordCustomRitualReflectionToClarityMoments(payload, {
        ritual,
        storage,
        locale: 'en'
      });
    },
    onFinished: () => {
      finishedCount += 1;
    },
    storage
  });

  const started = ctrl.start(ritual);
  assert.equal(started.ok, true);
  assert.equal(lastView.kind, 'grounding');
  ctrl.skipStep();
  assert.equal(lastView.kind, 'reflection');
  assert.equal(lastView.awaitingReflection, true);
  ctrl.submitReflection('Feeling steady before work.');
  assert.equal(finishedCount, 1);
  const rows = listClarityMoments({ storage, locale: 'en' });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].afterText, 'Feeling steady before work.');

  // Now verify skip completes without writing a second row.
  ctrl.start(ritual);
  ctrl.skipStep();
  ctrl.skipReflection();
  assert.equal(finishedCount, 2);
  assert.equal(listClarityMoments({ storage, locale: 'en' }).length, 1);
});
