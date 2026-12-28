/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Kokoro-82M neural TTS · Slice 2e: renderer 24 kHz PCM player + lip-sync clock sync.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NEURAL_TTS_SAMPLE_RATE,
  applyGentleEdgeFade,
  clampNeuralTtsVolume,
  createNeuralTtsPcmPlayer,
  extractLipSyncEnvelopeFromPcm,
  toNeuralTtsFloat32Pcm
} from './neuralTtsPcmPlayer.js';
import {
  buildYinLipSyncEnvelope,
  sampleYinLipSyncEnvelopeAtMs
} from '../character/yinLipSyncEnvelope.js';

const SR = DEFAULT_NEURAL_TTS_SAMPLE_RATE;

function tone(ms, amplitude, sampleRate = SR) {
  const n = Math.round((sampleRate * ms) / 1000);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) out[i] = amplitude * Math.sin((2 * Math.PI * 220 * i) / sampleRate);
  return out;
}

function createMockAudio() {
  const sources = [];
  const gains = [];
  const ctx = {
    currentTime: 0,
    state: 'running',
    destination: { id: 'destination' },
    closed: false,
    resumeCalls: 0,
    buffers: [],
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      const buf = {
        channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        copyToChannel(arr) {
          data.set(arr);
        },
        getChannelData() {
          return data;
        }
      };
      ctx.buffers.push(buf);
      return buf;
    },
    createBufferSource() {
      const node = {
        buffer: null,
        onended: null,
        started: false,
        stopped: false,
        stopCalls: 0,
        connectedTo: null,
        disconnected: false,
        connect(target) {
          node.connectedTo = target;
        },
        disconnect() {
          node.disconnected = true;
        },
        start() {
          node.started = true;
        },
        stop() {
          node.stopCalls += 1;
          node.stopped = true;
        }
      };
      sources.push(node);
      return node;
    },
    createGain() {
      const node = {
        gain: { value: 1 },
        connectedTo: null,
        disconnected: false,
        connect(target) {
          node.connectedTo = target;
        },
        disconnect() {
          node.disconnected = true;
        }
      };
      gains.push(node);
      return node;
    },
    resume() {
      ctx.resumeCalls += 1;
      ctx.state = 'running';
      return Promise.resolve();
    },
    close() {
      ctx.closed = true;
      return Promise.resolve();
    }
  };
  return { ctx, sources, gains };
}

function createPump() {
  let queue = [];
  let nextId = 1;
  const cancelled = [];
  return {
    requestFrame(cb) {
      const id = nextId++;
      queue.push({ id, cb });
      return id;
    },
    cancelFrame(id) {
      cancelled.push(id);
      queue = queue.filter((q) => q.id !== id);
    },
    pump() {
      const batch = queue;
      queue = [];
      for (const q of batch) q.cb();
    },
    pending() {
      return queue.length;
    },
    cancelled
  };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function setup(extra = {}) {
  const audio = createMockAudio();
  const pump = createPump();
  const mouths = [];
  const ends = [];
  const player = createNeuralTtsPcmPlayer({
    createAudioContext: () => audio.ctx,
    requestFrame: pump.requestFrame,
    cancelFrame: pump.cancelFrame,
    onMouthFrame: (shape, ms) => mouths.push({ shape, ms }),
    onEnd: (info) => ends.push(info),
    ...extra
  });
  return { audio, pump, mouths, ends, player };
}

describe('neuralTtsPcmPlayer helpers', () => {
  it('defaults to 24 kHz', () => {
    assert.equal(DEFAULT_NEURAL_TTS_SAMPLE_RATE, 24000);
  });

  it('applies gentle head/tail fade without mutating caller buffer', () => {
    const pcm = tone(500, 0.5);
    const before = Float32Array.from(pcm);
    const faded = applyGentleEdgeFade(pcm, SR, 8);
    assert.notEqual(faded, pcm);
    assert.deepEqual(Array.from(pcm), Array.from(before));
    assert.equal(faded.length, pcm.length);
    assert.ok(Math.abs(faded[0]) < 1e-6);
    assert.ok(Math.abs(faded[faded.length - 1]) < 1e-6);
    const fadeSamples = Math.round((SR * 8) / 1000);
    assert.ok(Math.abs(faded[1]) < Math.abs(pcm[1]) + 1e-9 || Math.abs(pcm[1]) < 1e-3);
    const mid = Math.floor(pcm.length / 2);
    assert.ok(Math.abs(faded[mid] - pcm[mid]) < 1e-6);
    assert.ok(Math.abs(faded[fadeSamples] - pcm[fadeSamples]) < 1e-6 || fadeSamples >= pcm.length / 2);
    for (const v of faded) assert.ok(v >= -1 && v <= 1);
  });

  it('handles short clips and clamps out-of-range samples', () => {
    const short = new Float32Array([2, -3, 0.5]);
    const faded = applyGentleEdgeFade(short, SR, 8);
    assert.equal(faded.length, 3);
    for (const v of faded) assert.ok(Number.isFinite(v) && v >= -1 && v <= 1);
    assert.deepEqual(Array.from(short), [2, -3, 0.5]);
    const one = applyGentleEdgeFade(new Float32Array([0.7]), SR, 8);
    assert.equal(one.length, 1);
    assert.equal(applyGentleEdgeFade(null).length, 0);
  });

  it('converts PCM inputs and rejects empty / non-finite-only', () => {
    assert.equal(toNeuralTtsFloat32Pcm(null), null);
    assert.equal(toNeuralTtsFloat32Pcm(new Float32Array(0)), null);
    assert.equal(toNeuralTtsFloat32Pcm(new Float32Array([NaN, Infinity])), null);
    const fromArray = toNeuralTtsFloat32Pcm([0.1, 0.2]);
    assert.ok(fromArray instanceof Float32Array);
    assert.equal(fromArray.length, 2);
    const buf = new Float32Array([0.3, 0.4]).buffer;
    assert.equal(toNeuralTtsFloat32Pcm(buf).length, 2);
  });

  it('extracts envelope in yinLipSyncEnvelope format', () => {
    const pcm = tone(300, 0.4);
    const env = extractLipSyncEnvelopeFromPcm(pcm, SR);
    const ref = buildYinLipSyncEnvelope(pcm, { sampleRate: SR });
    assert.equal(env.sampleRate, SR);
    assert.equal(env.frames.length, ref.frames.length);
    assert.deepEqual(
      env.frames.map((f) => f.shape),
      ref.frames.map((f) => f.shape)
    );
    assert.equal(sampleYinLipSyncEnvelopeAtMs(env, env.durationMs + 1), 'closed');
  });

  it('clamps volume helper', () => {
    assert.equal(clampNeuralTtsVolume(2), 1);
    assert.equal(clampNeuralTtsVolume(-1), 0);
    assert.equal(clampNeuralTtsVolume(0.4), 0.4);
  });
});

describe('createNeuralTtsPcmPlayer playback', () => {
  it('plays PCM through source -> gain -> destination and syncs mouth to real clock', async () => {
    const { audio, pump, mouths, ends, player } = setup();
    const pcm = tone(400, 0.5);
    const done = player.play(pcm);
    await flush();
    assert.equal(audio.sources.length, 1);
    assert.equal(audio.sources[0].started, true);
    assert.equal(audio.sources[0].connectedTo, audio.gains[0]);
    assert.equal(audio.gains[0].connectedTo, audio.ctx.destination);
    const written = audio.ctx.buffers[0].getChannelData();
    assert.ok(Math.abs(written[0]) < 1e-6, 'fade-in starts near 0');

    const env = extractLipSyncEnvelopeFromPcm(applyGentleEdgeFade(pcm, SR, 8), SR);
    const seen = new Set();
    for (const t of [0.05, 0.1, 0.2, 0.3]) {
      audio.ctx.currentTime = t;
      pump.pump();
      const expected = sampleYinLipSyncEnvelopeAtMs(env, t * 1000);
      const last = mouths[mouths.length - 1];
      assert.equal(last.shape, expected, 'mouth at ' + t);
      seen.add(expected);
    }
    assert.ok(seen.has('half') || seen.has('slight'));

    audio.ctx.currentTime = 0.45;
    pump.pump();
    const result = await done;
    assert.equal(result.played, true);
    assert.equal(result.completed, true);
    assert.equal(result.stopped, false);
    assert.equal(mouths[mouths.length - 1].shape, 'closed');
    assert.equal(ends.length, 1);
    assert.equal(ends[0].completed, true);
    assert.equal(player.isPlaying(), false);
    assert.equal(pump.pending(), 0);
  });

  it('scales volume and clamps setVolume to [0, 1]', async () => {
    const { audio, player } = setup({ volume: 0.5 });
    player.play(tone(200, 0.4));
    await flush();
    assert.equal(audio.gains[0].gain.value, 0.5);
    assert.equal(player.setVolume(3), 1);
    assert.equal(audio.gains[0].gain.value, 1);
    assert.equal(player.setVolume(-2), 0);
    assert.equal(audio.gains[0].gain.value, 0);
    assert.equal(player.setVolume(0.25), 0.25);
    assert.equal(player.getVolume(), 0.25);
  });

  it('stop() stops source, clears frames, closes mouth and clears queue', async () => {
    const { audio, pump, mouths, player } = setup();
    const first = player.play(tone(500, 0.5));
    await flush();
    const second = player.enqueue(tone(300, 0.5));
    await flush();
    assert.equal(player.getQueueLength(), 1);
    audio.ctx.currentTime = 0.1;
    pump.pump();
    const stopped = player.stop();
    assert.equal(stopped.stopped, true);
    assert.equal(audio.sources[0].stopped, true);
    assert.equal(audio.sources[0].disconnected, true);
    assert.equal(pump.pending(), 0);
    assert.equal(player.getQueueLength(), 0);
    assert.equal(mouths[mouths.length - 1].shape, 'closed');
    const r1 = await first;
    const r2 = await second;
    assert.equal(r1.stopped, true);
    assert.equal(r1.completed, false);
    assert.equal(r2.played, false);
    assert.equal(audio.sources.length, 1, 'queued segment never started');
  });

  it('play() preempts the active segment and clears queued segments', async () => {
    const { audio, ends, player } = setup();
    const a = player.play(tone(500, 0.5));
    await flush();
    player.enqueue(tone(300, 0.4));
    await flush();
    const c = player.play(tone(200, 0.6));
    await flush();
    const ra = await a;
    assert.equal(ra.stopped, true);
    assert.equal(ra.reason, 'preempted');
    assert.equal(audio.sources[0].stopped, true);
    assert.equal(audio.sources.length, 2);
    assert.equal(audio.sources[1].started, true);
    assert.equal(player.getQueueLength(), 0);
    assert.ok(ends.some((e) => e.reason === 'preempted'));
    player.stop();
    await c;
  });

  it('enqueue plays segments back-to-back and closes mouth at the end', async () => {
    const { audio, pump, mouths, ends, player } = setup();
    const s1 = player.enqueue(tone(200, 0.5));
    await flush();
    const s2 = player.enqueue(tone(200, 0.5));
    await flush();
    assert.equal(audio.sources.length, 1);
    assert.equal(player.getQueueLength(), 1);

    audio.ctx.currentTime = 0.25;
    pump.pump();
    const r1 = await s1;
    assert.equal(r1.completed, true);
    await flush();
    assert.equal(audio.sources.length, 2, 'second segment started');
    assert.equal(audio.sources[1].started, true);
    assert.equal(player.isPlaying(), true);

    audio.ctx.currentTime = 0.5;
    pump.pump();
    const r2 = await s2;
    assert.equal(r2.completed, true);
    assert.equal(player.isPlaying(), false);
    assert.equal(mouths[mouths.length - 1].shape, 'closed');
    assert.equal(ends.filter((e) => e.completed).length, 2);
  });

  it('resumes a suspended AudioContext', async () => {
    const { audio, player } = setup();
    audio.ctx.state = 'suspended';
    player.play(tone(100, 0.4));
    await flush();
    assert.equal(audio.ctx.resumeCalls, 1);
    assert.equal(audio.sources[0].started, true);
  });

  it('destroy stops playback and closes owned context', async () => {
    const { audio, pump, player } = setup();
    player.play(tone(300, 0.4));
    await flush();
    player.destroy();
    assert.equal(audio.sources[0].stopped, true);
    assert.equal(pump.pending(), 0);
    assert.equal(audio.ctx.closed, true);
    const after = await player.play(tone(100, 0.4));
    assert.equal(after.played, false);
    assert.equal(after.reason, 'destroyed');
  });
});

describe('createNeuralTtsPcmPlayer graceful degradation', () => {
  it('returns no-audio-context when AudioContext is missing', async () => {
    const player = createNeuralTtsPcmPlayer({ createAudioContext: () => null });
    const r = await player.play(tone(100, 0.4));
    assert.deepEqual(r, { played: false, reason: 'no-audio-context' });
  });

  it('returns audio-context-error when factory throws', async () => {
    const player = createNeuralTtsPcmPlayer({
      createAudioContext: () => {
        throw new Error('boom');
      }
    });
    const r = await player.play(tone(100, 0.4));
    assert.deepEqual(r, { played: false, reason: 'audio-context-error' });
  });

  it('returns empty-pcm for empty / null / non-finite PCM', async () => {
    const { player } = setup();
    assert.equal((await player.play(null)).reason, 'empty-pcm');
    assert.equal((await player.play(new Float32Array(0))).reason, 'empty-pcm');
    assert.equal((await player.play(new Float32Array([NaN]))).reason, 'empty-pcm');
    assert.equal((await player.enqueue(undefined)).reason, 'empty-pcm');
  });

  it('returns invalid-sample-rate for bad sample rates', async () => {
    const { player } = setup();
    assert.equal((await player.play(tone(50, 0.3), { sampleRate: 0 })).reason, 'invalid-sample-rate');
    assert.equal((await player.play(tone(50, 0.3), { sampleRate: -24000 })).reason, 'invalid-sample-rate');
    assert.equal((await player.play({ pcm: tone(50, 0.3), sampleRate: NaN })).reason, 'invalid-sample-rate');
  });

  it('does not throw when no AudioContext exists globally', async () => {
    const prevA = globalThis.AudioContext;
    const prevW = globalThis.webkitAudioContext;
    try {
      delete globalThis.AudioContext;
      delete globalThis.webkitAudioContext;
      const player = createNeuralTtsPcmPlayer();
      const r = await player.play(tone(50, 0.3));
      assert.equal(r.played, false);
      assert.equal(r.reason, 'no-audio-context');
    } finally {
      if (prevA) globalThis.AudioContext = prevA;
      if (prevW) globalThis.webkitAudioContext = prevW;
    }
  });
});
