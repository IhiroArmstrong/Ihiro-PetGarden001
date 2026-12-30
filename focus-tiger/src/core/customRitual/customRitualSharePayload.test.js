/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CUSTOM_RITUAL_SHARE_KIND,
  CUSTOM_RITUAL_SHARE_QUERY_PARAM,
  CUSTOM_RITUAL_SHARE_REJECT,
  CUSTOM_RITUAL_SHARE_VERSION,
  buildCustomRitualSharePayload,
  buildPracticeShareUrl,
  sharePayloadContainsAudioBytes,
  validateCustomRitualSharePayload
} from './customRitualSharePayload.js';

function sampleRitual(overrides = {}) {
  return {
    id: 'crt_keep_local',
    title: 'Evening close',
    locale: 'en',
    origin: 'user',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ambientSoundId: 'box-breathing-cadence',
    steps: [
      { kind: 'bell', role: 'open' },
      {
        kind: 'breath',
        inhaleSec: 4,
        holdSec: 0,
        exhaleSec: 6,
        waitSec: 0,
        rounds: 6
      },
      { kind: 'silence', durationSec: 300 },
      { kind: 'prompt', text: 'Notice one thing you can hear.' },
      { kind: 'bell', role: 'close' }
    ],
    ...overrides
  };
}

test('export builds §2.2 share JSON without id/origin/timestamps', () => {
  const result = buildCustomRitualSharePayload(sampleRitual());
  assert.equal(result.ok, true);
  assert.equal(result.payload.kind, CUSTOM_RITUAL_SHARE_KIND);
  assert.equal(result.payload.shareVersion, CUSTOM_RITUAL_SHARE_VERSION);
  assert.equal(result.payload.ritual.schemaVersion, 1);
  assert.equal(result.payload.ritual.title, 'Evening close');
  assert.equal(result.payload.ritual.locale, 'en');
  assert.equal(result.payload.ritual.ambientSoundId, 'box-breathing-cadence');
  assert.equal(result.payload.ritual.steps.length, 5);
  const json = JSON.stringify(result.payload);
  assert.equal(json.includes('"id"'), false);
  assert.equal(json.includes('crt_keep_local'), false);
  assert.equal(json.includes('"origin"'), false);
  assert.equal(json.includes('createdAt'), false);
  assert.equal(json.includes('updatedAt'), false);
  assert.equal(result.strippedUserAmbient, false);
});

test('export forces user-* ambient to null and flags UI hint', () => {
  const result = buildCustomRitualSharePayload(
    sampleRitual({ ambientSoundId: 'user-123-local-file' })
  );
  assert.equal(result.ok, true);
  assert.equal(result.payload.ritual.ambientSoundId, null);
  assert.equal(result.strippedUserAmbient, true);
  assert.ok(result.warnings.includes('stripped_user_ambient'));
});

test('export strips audio byte fields and rejects data:audio payloads', () => {
  const withBytes = buildCustomRitualSharePayload(
    sampleRitual({ audioBytes: 'AAAABBBB' })
  );
  assert.equal(withBytes.ok, false);
  assert.equal(withBytes.reason, CUSTOM_RITUAL_SHARE_REJECT.AUDIO_BYTES);

  const dataUrl = {
    kind: CUSTOM_RITUAL_SHARE_KIND,
    shareVersion: 1,
    ritual: {
      schemaVersion: 1,
      title: 'x',
      locale: 'en',
      ambientSoundId: null,
      steps: [{ kind: 'bell', role: 'open' }],
      clip: 'data:audio/mpeg;base64,AAAA'
    }
  };
  const validated = validateCustomRitualSharePayload(dataUrl);
  assert.equal(validated.ok, false);
  assert.equal(validated.reason, CUSTOM_RITUAL_SHARE_REJECT.AUDIO_BYTES);
  assert.equal(sharePayloadContainsAudioBytes(dataUrl), true);
});

test('client validate rejects recipe moments and future shareVersion', () => {
  const recipe = validateCustomRitualSharePayload({
    kind: CUSTOM_RITUAL_SHARE_KIND,
    shareVersion: 1,
    ritual: {
      schemaVersion: 1,
      title: 'x',
      locale: 'en',
      ambientSoundId: null,
      steps: [{ kind: 'bell', role: 'open' }]
    },
    moments: { arrive: {} }
  });
  assert.equal(recipe.ok, false);
  assert.equal(recipe.reason, CUSTOM_RITUAL_SHARE_REJECT.RECIPE);

  const version = validateCustomRitualSharePayload({
    kind: CUSTOM_RITUAL_SHARE_KIND,
    shareVersion: 2,
    ritual: {
      schemaVersion: 1,
      title: 'x',
      locale: 'en',
      ambientSoundId: null,
      steps: [{ kind: 'bell', role: 'open' }]
    }
  });
  assert.equal(version.ok, false);
  assert.equal(version.reason, CUSTOM_RITUAL_SHARE_REJECT.SHARE_VERSION);
});

test('client validate drops unknown fields and strips unknown ambient', () => {
  const result = validateCustomRitualSharePayload({
    kind: CUSTOM_RITUAL_SHARE_KIND,
    shareVersion: 1,
    extraTop: true,
    ritual: {
      schemaVersion: 1,
      title: 'Keep',
      locale: 'ja',
      ambientSoundId: 'not-a-track',
      steps: [{ kind: 'bell', role: 'open' }],
      mystery: 1
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.payload.ritual.locale, 'ja');
  assert.equal(result.payload.ritual.ambientSoundId, null);
  assert.ok(result.warnings.includes('dropped_unknown_field:extraTop'));
  assert.ok(result.warnings.includes('dropped_unknown_ritual_field:mystery'));
  assert.ok(result.warnings.includes('stripped_unknown_ambient'));
  assert.equal(result.payload.extraTop, undefined);
});

test('share URL uses practiceShare query (2c preview hook)', () => {
  assert.equal(
    buildPracticeShareUrl('AbC1234567', 'http://127.0.0.1:5174'),
    'http://127.0.0.1:5174/?product=1&practiceShare=AbC1234567'
  );
  assert.equal(CUSTOM_RITUAL_SHARE_QUERY_PARAM, 'practiceShare');
});

test('export/validate run on the production path (no DEV-only gate)', () => {
  const src = String(buildCustomRitualSharePayload);
  assert.equal(src.includes('import.meta.env.DEV'), false);
  const validated = validateCustomRitualSharePayload.toString();
  assert.equal(validated.includes('import.meta.env.DEV'), false);
});
