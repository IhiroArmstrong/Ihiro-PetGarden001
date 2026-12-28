/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createNeuralTtsRendererAdapter,
  decodePcmPayload,
  normalizeMouthFrame
} from './neuralTtsRendererAdapter.js';

function makeBridge() {
  const listeners = new Set();
  let unsubscribed = 0;
  return {
    listeners,
    get unsubscribed() {
      return unsubscribed;
    },
    onNeuralTtsAudio(cb) {
      listeners.add(cb);
      return () => {
        unsubscribed += 1;
        listeners.delete(cb);
      };
    },
    emit(payload) {
      for (const cb of [...listeners]) cb(payload);
    }
  };
}

function makePlayer() {
  const plays = [];
  let stops = 0;
  return {
    plays,
    get stops() {
      return stops;
    },
    play(input) {
      plays.push(input);
      return new Promise(() => {});
    },
    stop() {
      stops += 1;
    }
  };
}

function float32Base64(values) {
  const buf = Buffer.alloc(values.length * 4);
  values.forEach((v, i) => buf.writeFloatLE(v, i * 4));
  return buf.toString('base64');
}

const tick = () => new Promise((r) => setTimeout(r, 0));

test('helpers: normalizeMouthFrame and decodePcmPayload', () => {
  assert.equal(normalizeMouthFrame('closed'), 'closed');
  assert.equal(normalizeMouthFrame('slight'), 'half');
  assert.equal(normalizeMouthFrame('half'), 'half');
  assert.equal(normalizeMouthFrame('OPEN'), 'open');
  assert.equal(normalizeMouthFrame({ shape: 'open' }), 'open');
  assert.equal(normalizeMouthFrame('bogus'), null);
  assert.equal(normalizeMouthFrame(3), null);

  const f = new Float32Array([0.1, -0.2]);
  assert.equal(decodePcmPayload({ pcm: f }).pcm, f);
  const ab = f.buffer.slice(0);
  const fromAb = decodePcmPayload({ pcm: ab });
  assert.ok(fromAb.pcm instanceof Float32Array);
  assert.equal(fromAb.pcm.length, 2);
  assert.ok(Math.abs(fromAb.pcm[1] + 0.2) < 1e-6);
  assert.deepEqual([...decodePcmPayload({ pcm: [1, 2, 3] }).pcm], [1, 2, 3]);
  assert.deepEqual([...decodePcmPayload({ pcm: new Int16Array([1, 2]) }).pcm], [1, 2]);
  const b = decodePcmPayload({ pcmBase64: float32Base64([0.5, 0.25]) });
  assert.ok(Math.abs(b.pcm[0] - 0.5) < 1e-6);
  assert.equal(decodePcmPayload({ pcmBase64: '!!!not base64' }).invalid, true);
  assert.equal(decodePcmPayload({ pcm: 'abc' }).invalid, true);
  assert.deepEqual(decodePcmPayload({ done: true }), { pcm: null, invalid: false });
});

test('no bridge / web: safe no-op and controls still work', () => {
  for (const bridge of [undefined, null, {}, { onNeuralTtsAudio: 1 }]) {
    const a = createNeuralTtsRendererAdapter({ bridge });
    assert.deepEqual(a.getState(), { status: 'idle', activeUtteranceId: null, mouthFrame: 'closed', hasBridge: false });
    a.stop();
    a.dispose();
    a.dispose();
    assert.equal(a.getState().status, 'disposed');
  }
  const throwing = {
    onNeuralTtsAudio() {
      throw new Error('nope');
    }
  };
  const a = createNeuralTtsRendererAdapter({ bridge: throwing });
  assert.equal(a.getState().hasBridge, false);
  a.stop();
  a.dispose();
});

test('normal playback from Float32Array and pcmBase64 with 3 mouth frames, ends closed/idle', async () => {
  const bridge = makeBridge();
  const player = makePlayer();
  const mouths = [];
  const states = [];
  const a = createNeuralTtsRendererAdapter({
    bridge,
    player,
    onMouthFrame: (f) => mouths.push(f),
    onStateChange: (s) => states.push(s.status)
  });
  assert.equal(a.getState().hasBridge, true);

  bridge.emit({ utteranceId: 'u1', pcm: new Float32Array([0, 0.3, 0.6]), sampleRate: 24000, rmsEnvelope: { frames: [] } });
  assert.equal(player.plays.length, 1);
  assert.equal(player.plays[0].utteranceId, 'u1');
  assert.equal(player.plays[0].sampleRate, 24000);
  assert.deepEqual(player.plays[0].rmsEnvelope, { frames: [] });
  assert.equal(a.getState().status, 'playing');
  assert.equal(a.getState().activeUtteranceId, 'u1');

  player.plays[0].onMouthFrame('closed');
  player.plays[0].onMouthFrame('slight');
  player.plays[0].onMouthFrame('open');
  player.plays[0].onMouthFrame('weird');
  assert.deepEqual(mouths, ['closed', 'half', 'open']);
  assert.equal(a.getState().mouthFrame, 'open');

  player.plays[0].onEnded();
  assert.equal(a.getState().status, 'idle');
  assert.equal(a.getState().mouthFrame, 'closed');
  assert.equal(mouths.at(-1), 'closed');

  bridge.emit({ utteranceId: 'u2', pcmBase64: float32Base64([0.2, 0.4]) });
  assert.equal(player.plays.length, 2);
  assert.ok(player.plays[1].pcm instanceof Float32Array);
  assert.ok(Math.abs(player.plays[1].pcm[1] - 0.4) < 1e-6);
  assert.equal(player.plays[1].sampleRate, 24000);
  player.plays[1].onMouthFrame('half');
  player.plays[1].onEnd();
  assert.equal(a.getState().status, 'idle');
  assert.equal(a.getState().mouthFrame, 'closed');
  assert.ok(states.includes('playing'));
  a.dispose();
});

test('promise resolution from player.play finishes playback', async () => {
  const bridge = makeBridge();
  let resolvePlay;
  const player = {
    play() {
      return new Promise((r) => {
        resolvePlay = r;
      });
    },
    stop() {}
  };
  const a = createNeuralTtsRendererAdapter({ bridge, player });
  bridge.emit({ utteranceId: 'p1', pcm: [0.1, 0.2] });
  assert.equal(a.getState().status, 'playing');
  resolvePlay({ played: true });
  await tick();
  assert.equal(a.getState().status, 'idle');
  assert.equal(a.getState().mouthFrame, 'closed');
});

test('new utteranceId preempts old one; late callbacks of old are ignored', () => {
  const bridge = makeBridge();
  const player = makePlayer();
  const mouths = [];
  const a = createNeuralTtsRendererAdapter({ bridge, player, onMouthFrame: (f) => mouths.push(f) });

  bridge.emit({ utteranceId: 'old', pcm: [0.1] });
  const oldPlay = player.plays[0];
  oldPlay.onMouthFrame('open');
  bridge.emit({ utteranceId: 'new', pcm: [0.2] });
  assert.equal(player.plays.length, 2);
  assert.ok(player.stops >= 1);
  assert.equal(a.getState().activeUtteranceId, 'new');
  assert.equal(mouths.at(-1), 'closed');

  const before = mouths.length;
  oldPlay.onMouthFrame('open');
  oldPlay.onEnded();
  bridge.emit({ utteranceId: 'old', pcm: [0.3] });
  bridge.emit({ utteranceId: 'old', done: true });
  assert.equal(mouths.length, before);
  assert.equal(player.plays.length, 2);
  assert.equal(a.getState().status, 'playing');
  assert.equal(a.getState().activeUtteranceId, 'new');

  player.plays[1].onMouthFrame('half');
  assert.equal(mouths.at(-1), 'half');
});

test('cancelled and done semantics', () => {
  const bridge = makeBridge();
  const player = makePlayer();
  const a = createNeuralTtsRendererAdapter({ bridge, player });

  bridge.emit({ utteranceId: 'c1', pcm: [0.1] });
  bridge.emit({ utteranceId: 'other', cancelled: true });
  assert.equal(a.getState().status, 'playing');
  bridge.emit({ utteranceId: 'c1', cancelled: true });
  assert.equal(a.getState().status, 'idle');
  assert.equal(a.getState().mouthFrame, 'closed');

  bridge.emit({ utteranceId: 'c2', pcm: [0.1] });
  bridge.emit({ cancelled: true });
  assert.equal(a.getState().status, 'idle');

  bridge.emit({ utteranceId: 'd1', pcm: [0.1] });
  bridge.emit({ utteranceId: 'zzz', done: true });
  assert.equal(a.getState().status, 'playing');
  bridge.emit({ utteranceId: 'd1', done: true });
  assert.equal(a.getState().status, 'idle');
  assert.equal(a.getState().mouthFrame, 'closed');
});

test('bad payloads and throwing collaborators are swallowed', async () => {
  const bridge = makeBridge();
  const player = makePlayer();
  const a = createNeuralTtsRendererAdapter({
    bridge,
    player,
    onMouthFrame() {
      throw new Error('mouth');
    },
    onStateChange() {
      throw new Error('state');
    }
  });
  for (const bad of [null, undefined, 42, 'x', [], { pcmBase64: '@@@' }, { utteranceId: 'b' }, { utteranceId: 'b', pcm: [] }, { utteranceId: 'b', pcm: [0.1], sampleRate: -1 }, { utteranceId: 'b', pcm: [0.1], sampleRate: 'nan' }]) {
    assert.doesNotThrow(() => bridge.emit(bad));
  }
  assert.equal(player.plays.length, 0);
  assert.equal(a.getState().status, 'idle');

  assert.doesNotThrow(() => bridge.emit({ utteranceId: 'ok', pcm: [0.2] }));
  assert.equal(a.getState().status, 'playing');
  assert.doesNotThrow(() => player.plays[0].onMouthFrame('open'));
  assert.equal(a.getState().mouthFrame, 'closed');

  const syncThrow = {
    play() {
      throw new Error('sync');
    },
    stop() {
      throw new Error('stop');
    }
  };
  const b2 = makeBridge();
  const a2 = createNeuralTtsRendererAdapter({ bridge: b2, player: syncThrow });
  assert.doesNotThrow(() => b2.emit({ utteranceId: 's', pcm: [0.1] }));
  assert.equal(a2.getState().status, 'idle');
  assert.equal(a2.getState().mouthFrame, 'closed');
  assert.doesNotThrow(() => a2.stop());

  const b3 = makeBridge();
  const a3 = createNeuralTtsRendererAdapter({
    bridge: b3,
    player: { play: () => Promise.reject(new Error('async')), stop() {} }
  });
  b3.emit({ utteranceId: 'a', pcm: [0.1] });
  await tick();
  assert.equal(a3.getState().status, 'idle');
  assert.equal(a3.getState().mouthFrame, 'closed');
});

test('stop and dispose unsubscribe, close mouth, ignore later payloads, idempotent', () => {
  const bridge = makeBridge();
  const player = makePlayer();
  const mouths = [];
  const a = createNeuralTtsRendererAdapter({ bridge, player, onMouthFrame: (f) => mouths.push(f) });
  bridge.emit({ utteranceId: 'x', pcm: [0.1] });
  player.plays[0].onMouthFrame('open');
  a.stop();
  assert.equal(a.getState().status, 'idle');
  assert.equal(mouths.at(-1), 'closed');
  player.plays[0].onMouthFrame('open');
  assert.equal(mouths.at(-1), 'closed');
  a.stop();

  bridge.emit({ utteranceId: 'y', pcm: [0.1] });
  assert.equal(a.getState().status, 'playing');
  a.dispose();
  assert.equal(bridge.unsubscribed, 1);
  assert.equal(bridge.listeners.size, 0);
  assert.equal(a.getState().status, 'disposed');
  assert.equal(a.getState().mouthFrame, 'closed');
  const playsBefore = player.plays.length;
  a.handlePayload({ utteranceId: 'z', pcm: [0.1] });
  a.stop();
  a.dispose();
  assert.equal(player.plays.length, playsBefore);
  assert.equal(a.getState().status, 'disposed');
  assert.equal(bridge.unsubscribed, 1);
});
