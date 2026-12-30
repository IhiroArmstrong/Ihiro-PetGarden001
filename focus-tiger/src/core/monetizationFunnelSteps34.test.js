/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MONETIZATION_FUNNEL_EVENTS,
  MONETIZATION_FUNNEL_MILESTONE_EVENTS,
  MonetizationFunnelStore,
  isAllowedMonetizationFunnelCountKey,
  recordAppFirstLaunchOnce,
  recordFirstPracticeCompleteOnce,
  recordLocalAiTrialExhaustedOnce,
  recordLocalAiTrialUsed
} from './monetizationIntentFunnel.js';
import {
  buildMonetizationFunnelUploadPayload,
  flushMonetizationFunnelUpload,
  isAllowedMonetizationFunnelEventName,
  resetMonetizationFunnelUploadThrottleForTests,
  sanitizeMonetizationFunnelCounts,
  sanitizeMonetizationFunnelEvents
} from './monetizationFunnelUpload.js';
import { setMonetizationFunnelOptIn } from './monetizationFunnelOptIn.js';

const here = dirname(fileURLToPath(import.meta.url));
const STEP_EVENTS = [
  'app_first_launch',
  'first_practice_complete',
  'first_sit_complete',
  'local_ai_trial_used',
  'local_ai_trial_exhausted'
];

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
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

function makeStore(storage) {
  return new MonetizationFunnelStore({
    storage,
    now: () => new Date('2026-12-26T03:00:00Z'),
    track: () => {},
    afterRecord: () => {}
  });
}

describe('monetization funnel steps 3–4', () => {
  it('exports the four sanitized step 3–4 event names', () => {
    assert.equal(MONETIZATION_FUNNEL_EVENTS.APP_FIRST_LAUNCH, 'app_first_launch');
    assert.equal(
      MONETIZATION_FUNNEL_EVENTS.FIRST_PRACTICE_COMPLETE,
      'first_practice_complete'
    );
    assert.equal(
      MONETIZATION_FUNNEL_EVENTS.LOCAL_AI_TRIAL_USED,
      'local_ai_trial_used'
    );
    assert.equal(
      MONETIZATION_FUNNEL_EVENTS.LOCAL_AI_TRIAL_EXHAUSTED,
      'local_ai_trial_exhausted'
    );
    assert.deepEqual([...MONETIZATION_FUNNEL_MILESTONE_EVENTS], STEP_EVENTS);
    for (const name of STEP_EVENTS) {
      assert.equal(isAllowedMonetizationFunnelEventName(name), true);
      assert.equal(isAllowedMonetizationFunnelCountKey(name), true);
      assert.equal(isAllowedMonetizationFunnelCountKey(`${name}:tea`), false);
      assert.equal(isAllowedMonetizationFunnelCountKey(`${name}:tea-first`), false);
    }
    assert.equal(isAllowedMonetizationFunnelEventName('local_ai_trial_prompt'), false);
  });

  it('records milestones once and counts trial uses up to 3', () => {
    const store = makeStore(memoryStorage());
    assert.equal(recordAppFirstLaunchOnce(store), true);
    assert.equal(recordAppFirstLaunchOnce(store), false);
    assert.equal(recordFirstPracticeCompleteOnce(store), true);
    assert.equal(recordFirstPracticeCompleteOnce(store), false);
    assert.equal(recordLocalAiTrialUsed(store), true);
    assert.equal(recordLocalAiTrialUsed(store), true);
    assert.equal(recordLocalAiTrialUsed(store), true);
    assert.equal(recordLocalAiTrialUsed(store), false);
    assert.equal(recordLocalAiTrialExhaustedOnce(store), true);
    assert.equal(recordLocalAiTrialExhaustedOnce(store), false);
    const { counts, events } = store.read();
    assert.equal(counts.app_first_launch, 1);
    assert.equal(counts.first_practice_complete, 1);
    assert.equal(counts.local_ai_trial_used, 3);
    assert.equal(counts.local_ai_trial_exhausted, 1);
    assert.equal(events.length, 6);
  });

  it('stores zero PII: milestone rows keep only name + timestamp', () => {
    const store = makeStore(memoryStorage());
    store.record('app_first_launch', {
      track: 'tea',
      source: 'user typed secret text',
      layout: 'tea-first'
    });
    const [ev] = store.read().events;
    assert.deepEqual(ev, {
      at: '2026-12-26T03:00:00.000Z',
      name: 'app_first_launch',
      track: null,
      source: null,
      layout: null
    });
    assert.deepEqual(Object.keys(store.read().counts), ['app_first_launch']);
    assert.equal(store.recordMilestoneOnce('support_open'), false);
  });

  it('upload payload carries step 3–4 counts only when opted in', () => {
    const storage = memoryStorage();
    const store = makeStore(storage);
    recordAppFirstLaunchOnce(store);
    recordFirstPracticeCompleteOnce(store);
    recordLocalAiTrialUsed(store);
    assert.equal(buildMonetizationFunnelUploadPayload({ storage }), null);

    setMonetizationFunnelOptIn(storage, true);
    const payload = buildMonetizationFunnelUploadPayload({ storage });
    assert.ok(payload);
    assert.deepEqual(payload.counts, {
      app_first_launch: 1,
      first_practice_complete: 1,
      local_ai_trial_used: 1
    });
    assert.deepEqual(
      payload.events.map((e) => e.name),
      ['app_first_launch', 'first_practice_complete', 'local_ai_trial_used']
    );
    assert.deepEqual(Object.keys(payload).sort(), [
      'clientId',
      'consentedAt',
      'counts',
      'events',
      'schemaVersion',
      'uploadedAt'
    ]);
  });

  it('flush never posts step 3–4 events when opt-in is off', async () => {
    resetMonetizationFunnelUploadThrottleForTests();
    const storage = memoryStorage();
    const store = makeStore(storage);
    recordAppFirstLaunchOnce(store);
    recordLocalAiTrialExhaustedOnce(store);
    let posts = 0;
    const result = await flushMonetizationFunnelUpload({
      storage,
      force: true,
      postJson: async () => {
        posts += 1;
        return { ok: true };
      }
    });
    assert.equal(result.skipped, true);
    assert.equal(result.reason, 'opt_in_disabled');
    assert.equal(posts, 0);
  });

  it('flush posts sanitized step 3–4 payload when opted in', async () => {
    resetMonetizationFunnelUploadThrottleForTests();
    const storage = memoryStorage();
    setMonetizationFunnelOptIn(storage, true);
    const store = makeStore(storage);
    recordFirstPracticeCompleteOnce(store);
    recordLocalAiTrialUsed(store);
    recordLocalAiTrialExhaustedOnce(store);
    let body = null;
    const result = await flushMonetizationFunnelUpload({
      storage,
      force: true,
      getBaseUrl: () => 'http://127.0.0.1:8787',
      postJson: async (_path, init) => {
        body = JSON.parse(String(init.body || '{}'));
        return { ok: true };
      }
    });
    assert.equal(result.ok, true);
    assert.equal(body.counts.first_practice_complete, 1);
    assert.equal(body.counts.local_ai_trial_used, 1);
    assert.equal(body.counts.local_ai_trial_exhausted, 1);
  });

  it('sanitizers drop unknown names, dimensioned milestone keys and stray fields', () => {
    assert.deepEqual(
      sanitizeMonetizationFunnelCounts({
        app_first_launch: 1,
        'local_ai_trial_used:pro': 2,
        local_ai_trial_prompt: 4
      }),
      { app_first_launch: 1 }
    );
    const out = sanitizeMonetizationFunnelEvents([
      {
        at: '2026-12-26T00:00:00Z',
        name: 'local_ai_trial_used',
        track: 'tea',
        source: 'fab',
        layout: 'tea-first',
        text: 'private thought'
      },
      { at: '2026-12-26T00:00:01Z', name: 'unknown_event' }
    ]);
    assert.deepEqual(out, [
      {
        at: '2026-12-26T00:00:00Z',
        name: 'local_ai_trial_used',
        track: null,
        source: null,
        layout: null
      }
    ]);
  });

  it('frontend and cloud whitelists list the same event names', () => {
    const kv = readFileSync(
      join(here, '../../cloud/src/lib/monetizationFunnelKv.ts'),
      'utf8'
    );
    const block = kv.match(/FUNNEL_EVENT_NAMES = \[([\s\S]*?)\] as const/);
    assert.ok(block);
    const cloudNames = [...block[1].matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    assert.deepEqual(
      cloudNames.sort(),
      Object.values(MONETIZATION_FUNNEL_EVENTS).sort()
    );
    const ms = kv.match(
      /FUNNEL_MILESTONE_EVENT_NAMES = \[([\s\S]*?)\] as const/
    );
    assert.ok(ms);
    const cloudMilestones = [...ms[1].matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
    assert.deepEqual(cloudMilestones, [...MONETIZATION_FUNNEL_MILESTONE_EVENTS]);
  });
});
