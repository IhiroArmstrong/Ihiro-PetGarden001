/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 10-Z: quota / write-failure boundaries for journey log and seen/shown gates.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  appendJourneyLogEntry,
  readJourneyLog,
  stampJourneyLogInsightSparkForDate,
  journeyLogDateKey
} from './journeyLogGate.js';
import {
  markBrandYinWayFirstReflectShown,
  readBrandYinWayFirstReflectState
} from './brandYinWayFirstReflectGate.js';
import {
  markColdStartGoalSeen,
  hasSeenColdStartGoalCard,
  markColdStartGoalOptionsVersionSeen,
  getSeenColdStartGoalOptionsVersion
} from './coldStartGoalGate.js';
import {
  markCollectionsArtBridgeSeen,
  hasSeenCollectionsArtBridge
} from './collectionsArtBridgeGate.js';
import {
  markFiveMomentsCompassSeen,
  hasSeenFiveMomentsCompass
} from './fiveMomentsCompassGate.js';
import {
  markIdleYinTapHintSeen,
  hasSeenIdleYinTapHint
} from './idleYinTapHintGate.js';
import {
  writeLandscapeSuggestDismissed,
  readLandscapeSuggestDismissed
} from './landscapeSuggestGate.js';
import {
  markContextualTeaTipShown,
  markContextualTeaTipDismissed,
  readContextualTeaTipState,
  shouldOfferContextualTeaTip
} from './contextualTeaTipGate.js';
import {
  FLOWER_WELCOME_STORAGE_KEY,
  touchFlowerWelcomeLastOpen,
  markFlowerWelcomeBubbleShown,
  readFlowerWelcomeState,
  resolveFlowerWelcomeForce
} from './flowerWelcomeGate.js';

/** Storage whose writes throw QuotaExceededError while failing, or silently drop them. */
function quotaStorage(seed = {}, mode = 'throw') {
  const m = new Map(Object.entries(seed));
  return {
    m,
    mode,
    failing: true,
    getItem(k) {
      return m.has(k) ? m.get(k) : null;
    },
    setItem(k, v) {
      if (this.failing) {
        if (this.mode === 'noop') return;
        const e = new Error('quota');
        e.name = 'QuotaExceededError';
        throw e;
      }
      m.set(k, String(v));
    },
    removeItem(k) {
      m.delete(k);
    }
  };
}

describe('Wave 10-Z journey log write-failure boundaries', () => {
  for (const mode of ['throw', 'noop']) {
    it(`keeps a failed append and persists it with the next successful append (${mode})`, () => {
      const s = quotaStorage({}, mode);
      s.failing = false;
      appendJourneyLogEntry(s, { at: '2026-12-10T10:00:00.000Z', minutes: 10 });
      s.failing = true;
      appendJourneyLogEntry(s, { at: '2026-12-11T10:00:00.000Z', minutes: 20 });
      assert.deepEqual(
        readJourneyLog(s).entries.map((e) => e.minutes),
        [10, 20]
      );
      s.failing = false;
      appendJourneyLogEntry(s, { at: '2026-12-12T10:00:00.000Z', minutes: 30 });
      assert.deepEqual(
        readJourneyLog(s).entries.map((e) => e.minutes),
        [10, 20, 30]
      );
      assert.deepEqual(
        JSON.parse(s.m.get('focus-tiger.journey-log.v1')).entries.map((e) => e.minutes),
        [10, 20, 30]
      );
    });
  }

  it('stamps insight spark on top of an unsaved append', () => {
    const s = quotaStorage();
    s.failing = false;
    appendJourneyLogEntry(s, { at: '2026-12-10T10:00:00.000Z', minutes: 10 });
    s.failing = true;
    const at = '2026-12-11T10:00:00.000Z';
    appendJourneyLogEntry(s, { at, minutes: 20 });
    stampJourneyLogInsightSparkForDate(s, journeyLogDateKey(at));
    const entries = readJourneyLog(s).entries;
    assert.equal(entries.length, 2);
    assert.equal(entries[1].insightSpark, true);
  });

  it('does not throw on corrupt JSON or array payloads', () => {
    const s = quotaStorage({ 'focus-tiger.journey-log.v1': '{bad' });
    s.failing = false;
    assert.deepEqual(readJourneyLog(s).entries, []);
    s.m.set('focus-tiger.journey-log.v1', '[1,2]');
    assert.deepEqual(readJourneyLog(s).entries, []);
  });
});

describe('Wave 10-Z seen/shown flag write-failure boundaries', () => {
  const flags = [
    ['brand', markBrandYinWayFirstReflectShown, (s) => readBrandYinWayFirstReflectState(s).shown],
    ['coldStart', markColdStartGoalSeen, hasSeenColdStartGoalCard],
    ['artBridge', markCollectionsArtBridgeSeen, hasSeenCollectionsArtBridge],
    ['compass', markFiveMomentsCompassSeen, hasSeenFiveMomentsCompass],
    ['idleHint', markIdleYinTapHintSeen, hasSeenIdleYinTapHint],
    ['landscape', writeLandscapeSuggestDismissed, readLandscapeSuggestDismissed]
  ];
  for (const [name, mark, read] of flags) {
    for (const mode of ['throw', 'noop']) {
      it(`${name}: failed mark still reads as seen for this session (${mode})`, () => {
        const s = quotaStorage({}, mode);
        assert.equal(read(s), false);
        assert.doesNotThrow(() => mark(s));
        assert.equal(read(s), true);
        // once storage accepts the flag again, a later successful mark persists it
        s.failing = false;
        mark(s);
        assert.equal(read(s), true);
      });
    }
  }

  it('coldStart: failed options-version mark does not re-offer the refresh banner', () => {
    const s = quotaStorage({ 'focus-tiger.cold-start-goal-seen.v1': '1' });
    markColdStartGoalOptionsVersionSeen(s, 2);
    assert.equal(getSeenColdStartGoalOptionsVersion(s), 2);
  });

  it('idleHint: null storage keeps the original not-seen result', () => {
    assert.equal(hasSeenIdleYinTapHint(null), false);
  });
});

describe('Wave 10-Z contextual tea tip and flower welcome write-failure boundaries', () => {
  it('tea tip shown mark that fails still suppresses the tip for the same day', () => {
    const s = quotaStorage();
    const morning = new Date(2026, 11, 18, 9);
    markContextualTeaTipShown(s, 'session-complete', { now: morning });
    assert.equal(
      shouldOfferContextualTeaTip(s, 'milestone', { now: new Date(2026, 11, 18, 15).getTime() }),
      false
    );
    markContextualTeaTipDismissed(s);
    assert.equal(readContextualTeaTipState(s).dismissedCount, 1);
    s.failing = false;
    markContextualTeaTipDismissed(s);
    assert.equal(readContextualTeaTipState(s).dismissedCount, 2);
    assert.equal(JSON.parse(s.m.get('focus-tiger.contextual-tea-tip.v1')).dismissedCount, 2);
  });

  it('flower welcome keeps a failed lastOpen touch and a later bubble mark keeps it', () => {
    const s = quotaStorage({
      [FLOWER_WELCOME_STORAGE_KEY]: JSON.stringify({
        lastOpenDateKey: '2026-12-01',
        firstBubbleDone: false,
        lastCopyKey: null
      })
    });
    const now = () => new Date(2026, 11, 18, 9);
    touchFlowerWelcomeLastOpen(s, { now });
    assert.deepEqual(resolveFlowerWelcomeForce({ storage: s, now, enabled: true }), {
      force: false,
      reason: 'ordinary',
      bilingual: false
    });
    markFlowerWelcomeBubbleShown(s, { copyKey: 'X' });
    const state = readFlowerWelcomeState(s);
    assert.equal(state.lastOpenDateKey, '2026-12-18');
    assert.equal(state.firstBubbleDone, true);
    s.failing = false;
    touchFlowerWelcomeLastOpen(s, { now });
    const stored = JSON.parse(s.m.get(FLOWER_WELCOME_STORAGE_KEY));
    assert.equal(stored.lastOpenDateKey, '2026-12-18');
    assert.equal(stored.firstBubbleDone, true);
  });
});
