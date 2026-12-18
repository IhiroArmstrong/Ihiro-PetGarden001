/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-Y regression: omitted storage must not throw SecurityError when
// localStorage access is blocked.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  summarizeIdleBadgeFacts,
  buildPracticeFactsReply
} from './confidePracticeFacts.js';

function withBlockedLocalStorage(fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('denied', 'SecurityError');
    }
  });
  try {
    return fn();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete globalThis.localStorage;
  }
}

describe('confide badge facts with blocked localStorage', () => {
  it('summarizeIdleBadgeFacts(undefined) does not throw SecurityError', () => {
    withBlockedLocalStorage(() => {
      assert.deepEqual(summarizeIdleBadgeFacts(undefined), { count: 0 });
    });
  });

  it('badge inventory reply with omitted storage does not throw', () => {
    withBlockedLocalStorage(() => {
      const text = buildPracticeFactsReply(null, undefined, (k) => k, 'How many badges do I have?');
      assert.equal(text, 'CONFIDE_PRACTICE_FACTS_BADGES_NONE');
    });
  });

  it('explicit null storage still returns zero', () => {
    assert.deepEqual(summarizeIdleBadgeFacts(null), { count: 0 });
  });
});
