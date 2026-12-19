/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { IdleChromeFacade } from './IdleChromeFacade.js';
import {
  createHintsSeenStore,
  selectExclusiveAutoHintIds
} from './OnboardingHintsStore.js';
import {
  calendarDaysBetween,
  RetentionFunnelStore,
  RETENTION_FUNNEL_STORAGE_KEY
} from './RetentionTelemetry.js';
import {
  recordIntention,
  trimIntentions
} from './SessionIntentionStore.js';
import {
  buildCoPracticeContractRows,
  CO_PRACTICE_CONTRACT_ROW_IDS,
  maxActiveInvitePauseUntil
} from './coPracticeContractSurface.js';
import { YIN_ADAPTATION_STORAGE_KEY } from './yinAdaptationStore.js';
import { buildWeeklyPayload } from './coPracticeResearchWeeklyPayload.js';
import { REMINDER_PREFERENCE_STORAGE_KEY } from './reminderPreference.js';
import { confirmCompanionAddonReturnQuery } from './companionAddonCheckout.js';
import { formatCompanionChannelLine } from './companionChannelCopyDisplay.js';
import {
  COMPANION_CHANNEL_RECENT_IDS_KEY,
  fillCompanionChannelSlots,
  pickCompanionChannelLineFromPool,
  readCompanionChannelRecentIds,
  rememberCompanionChannelTemplateId
} from './companionChannelCopyPicker.js';
import {
  isCompanionAddonActive,
  isCompanionEntitled,
  isLifetimeActiveForAddonOffer,
  isProSubscriptionActive,
  writeCompanionEntitlementCache
} from './companionEntitlement.js';
import {
  companionMerchPracticeMet,
  registerCompanionMerch
} from './companionMerch.js';

function withThrowingLocalStorage(fn) {
  const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      const err = new Error('Storage access denied');
      err.name = 'SecurityError';
      throw err;
    }
  });
  const restore = () => {
    if (prevDesc) {
      Object.defineProperty(globalThis, 'localStorage', prevDesc);
    } else {
      delete globalThis.localStorage;
    }
  };
  try {
    const out = fn();
    if (out && typeof out.then === 'function') {
      return out.finally(restore);
    }
    restore();
    return out;
  } catch (e) {
    restore();
    throw e;
  }
}

describe('Wave 11-G storage, lifecycle, prototype and numeric boundaries', () => {
  it('IdleChromeFacade: destroy is idempotent, suppresses post-destroy callbacks, and clearAllStageClasses tolerates null document.body', () => {
    let narrowDestroy = 0;
    let wideDestroy = 0;
    let wideReleased = 0;
    const adapter = (onDestroy, onRelease) => ({
      setHandlers() {},
      setIdle() {},
      setSuppressed() {},
      releaseInactivePresentation() {
        onRelease?.();
      },
      destroy() {
        onDestroy();
      }
    });

    const mqListeners = new Set();
    const mq = {
      matches: false,
      addEventListener(_e, fn) {
        mqListeners.add(fn);
      },
      removeEventListener(_e, fn) {
        mqListeners.delete(fn);
      }
    };
    const facade = new IdleChromeFacade({
      narrow: adapter(() => {
        narrowDestroy += 1;
      }),
      wide: adapter(
        () => {
          wideDestroy += 1;
        },
        () => {
          wideReleased += 1;
        }
      ),
      matchMedia: () => mq,
      resizeTarget: null
    });

    // Simulate document with null body
    const prevDoc = globalThis.document;
    globalThis.document = /** @type {any} */ ({ body: null });
    try {
      assert.doesNotThrow(() => facade.clearAllStageClasses());
    } finally {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }

    facade.destroy();
    facade.destroy();
    assert.equal(narrowDestroy, 1);
    assert.equal(wideDestroy, 1);

    // Post-destroy stray breakpoint change must be ignored
    mq.matches = true;
    facade._handleBreakpointChange();
    assert.equal(wideReleased, 0);
  });

  it('OnboardingHintsStore: blocks prototype key lookup and trims hasTouchFirstToast', () => {
    const store = createHintsSeenStore(
      () => ({}),
      () => {}
    );
    assert.equal(store.getAck('constructor'), null);
    assert.equal(store.getAck('toString'), null);
    assert.equal(store.consumeTouchFirstToast(' sit '), true);
    assert.equal(store.hasTouchFirstToast(' sit '), true);

    const selected = selectExclusiveAutoHintIds(['constructor', 'sit-button'], {
      maxConcurrent: 1
    });
    assert.deepEqual(selected, ['sit-button']);
  });

  it('RetentionTelemetry: rejects malformed/rollover date keys and handles missing detail or corrupt emitted array', () => {
    assert.equal(calendarDaysBetween('2026--01', '2026-01-02'), -1);
    assert.equal(calendarDaysBetween('2026-02-30', '2026-03-05'), -1);
    assert.equal(calendarDaysBetween('2026-02-28', '2026-03-01'), 1);

    const raw = JSON.stringify({
      firstOpenAt: 1000,
      firstOpenDateKey: '2026-01-01',
      firstSessionCompleteAt: null,
      emitted: ['bad-array']
    });
    const store = new RetentionFunnelStore({
      storage: /** @type {any} */ ({
        getItem: (k) => (k === RETENTION_FUNNEL_STORAGE_KEY ? raw : null),
        setItem() {}
      }),
      track() {}
    });
    assert.deepEqual(store.getState().emitted, {});
    assert.equal(store.noteSessionComplete(undefined), false);
    assert.equal(store.noteSessionComplete(null), false);
  });

  it('SessionIntentionStore: guards localStorage SecurityError, invalid now(), and non-positive/NaN trimIntentions maxEntries', () => {
    assert.deepEqual(
      trimIntentions([{ text: 'a', timestamp: 1 }], { text: 'b', timestamp: 2 }, 0),
      []
    );
    assert.deepEqual(
      trimIntentions([{ text: 'a', timestamp: 1 }], { text: 'b', timestamp: 2 }, -3),
      []
    );
    assert.equal(
      trimIntentions(
        Array.from({ length: 10 }, (_, i) => ({ text: String(i), timestamp: i })),
        { text: 'x', timestamp: 11 },
        Number.NaN
      ).length,
      5
    );

    withThrowingLocalStorage(() => {
      const entry = recordIntention('stay calm', { now: () => Number.NaN });
      assert.ok(entry);
      assert.equal(entry.text, 'stay calm');
      assert.equal(Number.isFinite(entry.timestamp), true);
    });
  });

  it('coPracticeContractSurface: corrupt explicit storage does not leak global localStorage and non-finite now falls back to Date.now()', () => {
    const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem(key) {
          if (key === YIN_ADAPTATION_STORAGE_KEY) {
            return JSON.stringify({ enabled: false });
          }
          return null;
        }
      }
    });
    try {
      const corruptStorage = /** @type {any} */ ({
        getItem(key) {
          if (key === YIN_ADAPTATION_STORAGE_KEY) return '{bad-json';
          return null;
        }
      });
      const rows = buildCoPracticeContractRows({ storage: corruptStorage, now: Date.now() });
      const adapt = rows.find((r) => r.id === CO_PRACTICE_CONTRACT_ROW_IDS.ADAPTATION);
      assert.equal(adapt?.status.key, 'CO_PRACTICE_CONTRACT_STATUS_ON');
    } finally {
      if (prevDesc) Object.defineProperty(globalThis, 'localStorage', prevDesc);
      else delete globalThis.localStorage;
    }

    const futurePause = Date.now() + 86_400_000 * 3;
    const pausedStorage = /** @type {any} */ ({
      getItem(key) {
        if (key === YIN_ADAPTATION_STORAGE_KEY) {
          return JSON.stringify({
            enabled: true,
            kindState: { away: { pausedUntil: futurePause } }
          });
        }
        return null;
      }
    });
    const rows = buildCoPracticeContractRows({
      storage: pausedStorage,
      now: Number.POSITIVE_INFINITY
    });
    const invite = rows.find((r) => r.id === CO_PRACTICE_CONTRACT_ROW_IDS.FOCUS_INVITE);
    assert.equal(invite?.status.key, 'CO_PRACTICE_CONTRACT_STATUS_PAUSED');
    assert.equal(maxActiveInvitePauseUntil(Number.NaN, pausedStorage), null);
  });

  it('coPracticeResearchWeeklyPayload: clamps non-finite consent.v and rejects array reminder storage', () => {
    const storage = /** @type {any} */ ({
      getItem(key) {
        if (key === REMINDER_PREFERENCE_STORAGE_KEY) return '[]';
        return null;
      }
    });
    const payload = buildWeeklyPayload({
      studyId: '00000000-0000-4000-8000-000000000000',
      consent: { v: Number.POSITIVE_INFINITY, tier2: false },
      locale: 'en',
      platform: 'web',
      storage,
      now: () => new Date(2026, 9, 28)
    });
    assert.equal(payload.consent.v, 1);
    assert.equal(payload.t1.flags.reminders, false);
  });

  it('companionAddonCheckout: tolerates localStorage SecurityError, non-string getSearch, and blank itemId', async () => {
    const res1 = await withThrowingLocalStorage(() =>
      confirmCompanionAddonReturnQuery({
        getSearch: () => /** @type {any} */ (null)
      })
    );
    assert.equal(res1.consumed, false);

    const written = {};
    const storage = /** @type {any} */ ({
      getItem: (k) => written[k] ?? null,
      setItem: (k, v) => {
        written[k] = v;
      }
    });
    const res2 = await confirmCompanionAddonReturnQuery({
      storage,
      getSearch: () => '?companion_addon_session=cs_test_123',
      replaceUrl() {},
      postJson: async () => ({ unlocked: true, itemId: '   ' })
    });
    assert.equal(res2.unlocked, true);
    assert.equal(isCompanionAddonActive({ storage }), true);
  });

  it('companionChannelCopyDisplay: tolerates localStorage SecurityError', () => {
    withThrowingLocalStorage(() => {
      const line = formatCompanionChannelLine({
        channelId: 'awaken-invite',
        subtypeId: 'pause',
        locale: 'en'
      });
      assert.equal(typeof line, 'string');
    });
  });

  it('companionChannelCopyPicker: handles NaN random, null slots, prototype keys, and NaN keep', () => {
    assert.equal(fillCompanionChannelSlots('hi {minutes}', null), 'hi {minutes}');
    const makeLine = (id) => ({
      id,
      text: 'quiet line ' + id,
      reviewed: true,
      reviewer: 'qa',
      reviewerType: 'human',
      reviewedOn: '2026-10-01',
      contentHash: 'h-' + id
    });
    const picked = pickCompanionChannelLineFromPool({
      lines: [makeLine('a'), makeLine('b')],
      random: () => Number.NaN
    });
    assert.ok(picked && (picked.id === 'a' || picked.id === 'b'));

    const map = {};
    const storage = /** @type {any} */ ({
      getItem: (k) => map[k] ?? null,
      setItem: (k, v) => {
        map[k] = v;
      }
    });
    assert.deepEqual(
      readCompanionChannelRecentIds(storage, 'constructor', 'toString', 'en'),
      []
    );
    map[COMPANION_CHANNEL_RECENT_IDS_KEY] = JSON.stringify({
      refocus: { acknowledge: { en: ['1', '2', '3', '4', '5'] } }
    });
    rememberCompanionChannelTemplateId(
      storage,
      'refocus',
      'acknowledge',
      'en',
      '6',
      Number.NaN
    );
    const saved = readCompanionChannelRecentIds(storage, 'refocus', 'acknowledge', 'en');
    assert.equal(saved.length <= 4, true);
    assert.equal(saved.at(-1), '6');
  });

  it('companionEntitlement: guards localStorage SecurityError, setItem QuotaExceededError, and invalid now()', () => {
    withThrowingLocalStorage(() => {
      assert.equal(isProSubscriptionActive({ qaHarnessAllowed: false }), false);
      assert.equal(isCompanionAddonActive(), false);
      assert.equal(isCompanionEntitled({ qaHarnessAllowed: false }), false);
      assert.equal(isLifetimeActiveForAddonOffer(), false);
    });

    const quotaStorage = /** @type {any} */ ({
      getItem: () => null,
      setItem() {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
    });
    const cached = writeCompanionEntitlementCache(
      quotaStorage,
      { active: true, via: 'payment' },
      () => new Date(Number.NaN)
    );
    assert.equal(cached.active, true);
    assert.equal(typeof cached.unlockedAt, 'string');
  });

  it('companionMerch: rejects Infinity gate bypass and handles setItem QuotaExceededError / invalid now', () => {
    assert.equal(
      companionMerchPracticeMet({
        lifetimeMinutes: Number.POSITIVE_INFINITY,
        score: Number.POSITIVE_INFINITY,
        practiceDayCount: Number.POSITIVE_INFINITY,
        revealedCaseIds: ['hero-not-pond']
      }),
      false
    );

    const quotaStorage = /** @type {any} */ ({
      getItem: () => null,
      setItem() {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
    });
    const res = registerCompanionMerch(quotaStorage, {
      lifetimeMinutes: 6000,
      email: 'yin@example.com',
      contactLater: true,
      now: new Date(Number.NaN)
    });
    assert.deepEqual(res, { ok: false, reason: 'storage-error' });
  });
});
