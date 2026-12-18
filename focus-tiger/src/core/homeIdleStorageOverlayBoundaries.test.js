/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';

import {
  recordLastHomePracticeFromDefaultStorage,
  wrapGroundExerciseOnSelect,
  openFiveMomentsWithLastPractice
} from './homeLayoutV2PracticeHooks.js';
import { listHomeMemorabiliaPreview } from './homeMemorabiliaPreview.js';
import { PRACTICE_IMPRINT_STORAGE_KEY } from './practiceImprint.js';
import {
  markIdleCompanionPipUsed,
  normalizeIdleCompanionPipState
} from './idleCompanionPipGate.js';
import { isPrestigiousBadgeEntitled } from './idlePracticeBadges.js';
import { sanitizeInputRhythmLine } from './inputRhythmProtocol.js';
import {
  LAST_HOME_PRACTICE_STORAGE_KEY,
  readLastHomePracticeKind,
  beginPracticeLabelForKind,
  resolveAvailableLastHomePracticeKind,
  dispatchLastHomePracticeKind,
  consumePendingLastHomePracticeWrite,
  setPendingLastHomePracticeWrite
} from './lastHomePractice.js';
import { clearAllFocusTigerLocalState } from './localStateKeys.js';
import {
  normalizeMembershipDeviceCredential,
  writeMembershipDeviceCredential,
  persistMembershipDeviceCredentialFromBody
} from './membershipDeviceCredential.js';
import {
  normalizeOpenEndedNudgePreference,
  setOpenEndedNudgeEnabled
} from './openEndedNudgePreference.js';
import * as overlayEscapeStack from './overlayEscapeStack.js';
const {
  dispatchOverlayEscape,
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} = overlayEscapeStack;

function withThrowingLocalStorage(fn) {
  const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('Blocked by sandbox', 'SecurityError');
    }
  });
  try {
    return fn();
  } finally {
    if (prevDesc) {
      Object.defineProperty(globalThis, 'localStorage', prevDesc);
    } else {
      delete globalThis.localStorage;
    }
  }
}

describe('Wave 11-I home/idle/storage/overlay P1 boundaries', () => {
  beforeEach(() => {
    setPendingLastHomePracticeWrite(null);
    resetOverlayEscapeStackForTests();
  });

  afterEach(() => {
    setPendingLastHomePracticeWrite(null);
    resetOverlayEscapeStackForTests();
  });

  it('homeLayoutV2PracticeHooks: survives SecurityError on default localStorage getter', () => {
    withThrowingLocalStorage(() => {
      assert.doesNotThrow(() =>
        recordLastHomePracticeFromDefaultStorage('ground-exercise')
      );
      let selected = null;
      wrapGroundExerciseOnSelect((r) => {
        selected = r;
      })('breath');
      assert.equal(selected, 'breath');

      let opened = null;
      openFiveMomentsWithLastPractice({
        open(opts) {
          opened = opts;
        }
      });
      assert.deepEqual(opened, { markSeenOnOpen: true });
    });
  });

  it('homeMemorabiliaPreview: respects explicit null storage instead of leaking globalThis.localStorage and survives null deps', () => {
    const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const seeded = new Map([
      [
        PRACTICE_IMPRINT_STORAGE_KEY,
        JSON.stringify({
          awardedIds: ['imprint-minutes-600'],
          revealedIds: ['imprint-minutes-600'],
          awardedAt: { 'imprint-minutes-600': '2026-06-01T00:00:00.000Z' }
        })
      ]
    ]);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k) => (seeded.has(k) ? seeded.get(k) : null)
      }
    });
    try {
      const explicitNull = listHomeMemorabiliaPreview({ storage: null });
      assert.equal(explicitNull.count, 0);
      assert.equal(explicitNull.latest, null);

      const nullDeps = listHomeMemorabiliaPreview(/** @type {any} */ (null));
      assert.equal(nullDeps.count, 1);
    } finally {
      if (prevDesc) Object.defineProperty(globalThis, 'localStorage', prevDesc);
      else delete globalThis.localStorage;
    }
  });

  it('idleCompanionPipGate: rejects array state and survives SecurityError on default localStorage', () => {
    const arr = [];
    arr.used = true;
    arr.usedAt = 12345;
    assert.deepEqual(normalizeIdleCompanionPipState(arr), {
      used: false,
      usedAt: null
    });

    withThrowingLocalStorage(() => {
      assert.doesNotThrow(() => markIdleCompanionPipUsed());
    });
  });

  it('idlePracticeBadges: isPrestigiousBadgeEntitled survives SecurityError on default localStorage', () => {
    withThrowingLocalStorage(() => {
      assert.equal(isPrestigiousBadgeEntitled(), false);
    });
  });

  it('inputRhythmProtocol: clamps non-finite Infinity/-Infinity counters to 0', () => {
    const clean = sanitizeInputRhythmLine({
      ok: true,
      t: Infinity,
      keys: Infinity,
      backs: -Infinity,
      switches: Number.POSITIVE_INFINITY
    });
    assert.deepEqual(clean, {
      ok: true,
      t: 0,
      keys: 0,
      backs: 0,
      switches: 0,
      error: null
    });

    const errRow = sanitizeInputRhythmLine({
      ok: false,
      t: -Infinity,
      error: 'denied'
    });
    assert.equal(errRow?.t, 0);
  });

  it('lastHomePractice: guards missing document, rejects array JSON, and restores pointerEvents on click throw without stale pending write', () => {
    const arrStorage = {
      getItem: (k) =>
        k === LAST_HOME_PRACTICE_STORAGE_KEY ? JSON.stringify(['quickstart']) : null
    };
    assert.equal(readLastHomePracticeKind(arrStorage), 'sit');

    // No document in Node: must not throw ReferenceError
    assert.equal(typeof beginPracticeLabelForKind('sit'), 'string');
    assert.equal(resolveAvailableLastHomePracticeKind('quickstart'), 'sit');
    assert.equal(dispatchLastHomePracticeKind('sit', {}), false);
    // Failed sit dispatch must not leave stale pendingWriteKind
    assert.equal(consumePendingLastHomePracticeWrite('micro-ritual'), 'micro-ritual');

    // Mock document where #btn-focus click throws: pointerEvents must still restore
    const fakeBtn = {
      disabled: false,
      hidden: false,
      style: { pointerEvents: 'none' },
      click() {
        throw new Error('click boom');
      }
    };
    const prevDoc = globalThis.document;
    globalThis.document = /** @type {any} */ ({
      getElementById: (id) => (id === 'btn-focus' ? fakeBtn : null),
      querySelector: () => null
    });
    try {
      assert.throws(() => dispatchLastHomePracticeKind('sit', {}), /click boom/);
      assert.equal(fakeBtn.style.pointerEvents, 'none');
    } finally {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  });

  it('localStateKeys: clearAllFocusTigerLocalState survives SecurityError on default localStorage', () => {
    withThrowingLocalStorage(() => {
      assert.deepEqual(clearAllFocusTigerLocalState(), []);
    });
  });

  it('membershipDeviceCredential: rejects arrays and reports false when storage missing, throws QuotaExceededError, or silently drops write', () => {
    const arrCred = [];
    arrCred.email = 'a@b.com';
    arrCred.deviceToken = 'tok_1234567890123456';
    assert.equal(normalizeMembershipDeviceCredential(arrCred), null);

    const validBody = {
      email: 'user@example.com',
      deviceToken: 'tok_1234567890123456'
    };
    assert.equal(persistMembershipDeviceCredentialFromBody(null, validBody), false);

    const throwingStorage = {
      getItem: () => null,
      setItem() {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      }
    };
    assert.equal(writeMembershipDeviceCredential(throwingStorage, validBody), false);
    assert.equal(
      persistMembershipDeviceCredentialFromBody(throwingStorage, validBody),
      false
    );

    const silentDropStorage = {
      getItem: () => null,
      setItem() {
        /* silently dropped */
      }
    };
    assert.equal(
      persistMembershipDeviceCredentialFromBody(silentDropStorage, validBody),
      false
    );
  });

  it('openEndedNudgePreference: rejects array JSON and reports saved:false on silent drop', () => {
    const arr = [];
    arr.enabled = false;
    assert.deepEqual(normalizeOpenEndedNudgePreference(arr), { enabled: true });

    const silentDropStorage = {
      getItem: () => null,
      setItem() {
        /* silently dropped */
      }
    };
    assert.deepEqual(setOpenEndedNudgeEnabled(silentDropStorage, false), {
      enabled: false,
      saved: false
    });
  });

  it('overlayEscapeStack: isolates throwing dismiss handler, deduplicates same-id pushes, and supports detaching listener', () => {
    assert.equal(dispatchOverlayEscape(null), false);

    // Duplicate id push should not leak multiple entries
    let calls = 0;
    const pop1 = pushOverlayEscapeLayer({
      id: 'menu',
      dismiss: () => {
        calls += 1;
      }
    });
    const pop2 = pushOverlayEscapeLayer({
      id: 'menu',
      dismiss: () => {
        calls += 10;
      }
    });
    assert.deepEqual(peekOverlayEscapeStackIds(), ['menu']);
    pop1(); // stale pop must not remove newer layer
    assert.deepEqual(peekOverlayEscapeStackIds(), ['menu']);
    pop2();
    assert.deepEqual(peekOverlayEscapeStackIds(), []);

    // Throwing dismiss handler must still preventDefault/stopImmediatePropagation and un-wedge stack
    let prevented = false;
    let stopped = false;
    let lowerClosed = false;
    pushOverlayEscapeLayer({
      id: 'lower',
      dismiss: () => {
        lowerClosed = true;
      }
    });
    pushOverlayEscapeLayer({
      id: 'broken',
      dismiss: () => {
        throw new Error('dismiss failed');
      }
    });
    const ev = {
      key: 'Escape',
      preventDefault() {
        prevented = true;
      },
      stopImmediatePropagation() {
        stopped = true;
      }
    };
    assert.equal(dispatchOverlayEscape(ev), true);
    assert.equal(prevented, true);
    assert.equal(stopped, true);
    assert.deepEqual(peekOverlayEscapeStackIds(), ['lower']);
    assert.equal(dispatchOverlayEscape(ev), true);
    assert.equal(lowerClosed, true);

    // Listener attach & detach lifecycle
    let added = 0;
    let removed = 0;
    const prevDoc = globalThis.document;
    globalThis.document = /** @type {any} */ ({
      addEventListener(type, fn, capture) {
        if (type === 'keydown' && fn === dispatchOverlayEscape && capture === true) {
          added += 1;
        }
      },
      removeEventListener(type, fn, capture) {
        if (type === 'keydown' && fn === dispatchOverlayEscape && capture === true) {
          removed += 1;
        }
      }
    });
    try {
      ensureOverlayEscapeListener();
      ensureOverlayEscapeListener();
      assert.equal(added, 1);
      assert.equal(typeof overlayEscapeStack.detachOverlayEscapeListener, 'function');
      overlayEscapeStack.detachOverlayEscapeListener();
      assert.equal(removed, 1);
      ensureOverlayEscapeListener();
      assert.equal(added, 2);
      resetOverlayEscapeStackForTests();
      assert.equal(removed, 2);
    } finally {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  });
});
