/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isNotifiableJourneyMemory,
  wireJourneyMemoriesFromSync,
  wireSealUnlockIfCrossed
} from './inAppNotificationWiring.js';

function fakeService() {
  /** @type {string[]} */
  const ids = [];
  return {
    ids,
    enqueue(eventId, opts = {}) {
      ids.push(`${eventId}:${opts.dedupeKey || ''}`);
      return { eventId };
    }
  };
}

describe('inAppNotificationWiring remaining T113 hooks', () => {
  it('does not notify streak Journey memories', () => {
    assert.equal(
      isNotifiableJourneyMemory({ kind: 'milestone', id: 'streak-7' }),
      false
    );
    assert.equal(
      isNotifiableJourneyMemory({ kind: 'come-back', id: 'come-back' }),
      true
    );
    assert.equal(
      isNotifiableJourneyMemory({ kind: 'milestone', id: 'first-lotus' }),
      true
    );
  });

  it('enqueues Come Back and skips streak rows from a sync batch', () => {
    const service = fakeService();
    wireJourneyMemoriesFromSync(service, [
      { kind: 'milestone', id: 'streak-21', at: 't' },
      { kind: 'come-back', id: 'come-back', dateKey: '2026-12-08', at: 't' },
      { kind: 'milestone', id: 'first-practice', at: 't' }
    ]);
    assert.deepEqual(service.ids, [
      'JOURNEY-MEMORY:memory:come-back:2026-12-08',
      'JOURNEY-MEMORY:memory:milestone:first-practice'
    ]);
  });

  it('notifies seal unlock when the pending id changes', () => {
    const service = fakeService();
    wireSealUnlockIfCrossed(
      service,
      { unlocked: true, nextEntry: { id: 'ca-a' } },
      { unlocked: true, nextEntry: { id: 'ca-b' } }
    );
    assert.equal(service.ids.length, 1);
    assert.match(service.ids[0], /^SEAL-UNLOCK:seal:\d{4}-\d{2}-\d{2}$/);
  });

  it('notifies mustard seed when unlocked flips with the same pending case', () => {
    const service = fakeService();
    wireSealUnlockIfCrossed(
      service,
      { unlocked: false, nextCase: { id: 'mustard-seed-sumeru' } },
      { unlocked: true, nextCase: { id: 'mustard-seed-sumeru' } }
    );
    assert.equal(service.ids.length, 1);
    assert.match(service.ids[0], /^SEAL-UNLOCK:seal:\d{4}-\d{2}-\d{2}$/);
  });

  it('skips seal notify when nothing crossed', () => {
    const service = fakeService();
    wireSealUnlockIfCrossed(
      service,
      { unlocked: true, nextEntry: { id: 'ca-a' } },
      { unlocked: true, nextEntry: { id: 'ca-a' } }
    );
    assert.deepEqual(service.ids, []);
  });
});
