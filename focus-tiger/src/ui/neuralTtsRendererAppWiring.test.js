/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  resolveNeuralAudioBridge,
  wireNeuralTtsRendererPlayback
} from './neuralTtsRendererAppWiring.js';
import { createYinLipSyncController } from '../character/yinLipSyncController.js';

const here = dirname(fileURLToPath(import.meta.url));

function makeBridge(method = 'onNeuralTtsAudio') {
  const listeners = new Set();
  const bridge = {
    [method](cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    emit(payload) {
      for (const cb of [...listeners]) cb(payload);
    },
    count() {
      return listeners.size;
    }
  };
  return bridge;
}

function makePlayer() {
  const calls = [];
  let pending = null;
  const player = {
    calls,
    destroyed: 0,
    stopped: 0,
    play(input) {
      calls.push(input);
      return new Promise((resolve) => {
        pending = { input, resolve };
      });
    },
    mouth(shape) {
      pending?.input?.onMouthFrame?.(shape, 0);
    },
    finish() {
      const current = pending;
      pending = null;
      current?.input?.onMouthFrame?.('closed', 0);
      current?.resolve?.({ played: true, completed: true });
    },
    stop() {
      player.stopped += 1;
      const current = pending;
      pending = null;
      current?.input?.onMouthFrame?.('closed', 0);
      current?.resolve?.({ played: true, stopped: true });
    },
    destroy() {
      player.destroyed += 1;
    }
  };
  return player;
}

function makeLipSync() {
  const frames = [];
  let released = 0;
  return {
    frames,
    get released() {
      return released;
    },
    applyExternalMouthShape(shape) {
      frames.push(shape);
      return shape;
    },
    releaseExternalMouth() {
      released += 1;
      frames.push('static-closed');
    }
  };
}

function pcm() {
  return new Float32Array([0, 0.2, -0.3, 0.1]);
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('wireNeuralTtsRendererPlayback', () => {
  it('plays pushed 24 kHz PCM and drives slight/half mouth frames, then returns to static closed', async () => {
    const bridge = makeBridge();
    const player = makePlayer();
    const lipSync = makeLipSync();
    const handle = wireNeuralTtsRendererPlayback({
      bridge,
      lipSync,
      createPlayer: () => player,
      subscribeLifecycle: () => () => {},
      subscribeMute: () => () => {},
      getSpeechBridge: () => null,
      globalObj: { addEventListener() {}, removeEventListener() {} }
    });

    assert.equal(handle.wired, true);
    assert.equal(bridge.count(), 1);
    bridge.emit({
      utteranceId: 'neural-1',
      pcm: pcm(),
      sampleRate: 24000,
      rmsEnvelope: [0.01, 0.2, 0.5],
      done: true
    });
    assert.equal(player.calls.length, 1);
    assert.equal(player.calls[0].sampleRate, 24000);
    assert.equal(player.calls[0].pcm.length, 4);

    player.mouth('slight');
    player.mouth('half');
    player.mouth('closed');
    assert.deepEqual(lipSync.frames, ['slight', 'half', 'closed']);

    player.finish();
    await flush();
    assert.equal(lipSync.frames.at(-1), 'static-closed');
    assert.ok(lipSync.released >= 1);
    handle.dispose();
  });

  it('accepts the onNeuralAudio alias', () => {
    const bridge = makeBridge('onNeuralAudio');
    const resolved = resolveNeuralAudioBridge(bridge);
    assert.equal(resolved.name, 'onNeuralAudio');
    const player = makePlayer();
    const handle = wireNeuralTtsRendererPlayback({
      bridge,
      lipSync: makeLipSync(),
      createPlayer: () => player,
      subscribeLifecycle: () => () => {},
      subscribeMute: () => () => {},
      getSpeechBridge: () => null,
      globalObj: {}
    });
    assert.equal(handle.wired, true);
    bridge.emit({ utteranceId: 'a', pcm: pcm(), sampleRate: 24000 });
    assert.equal(player.calls.length, 1);
    handle.dispose();
  });

  it('stops playback and returns to static closed on system stop and on mute', async () => {
    const bridge = makeBridge();
    const player = makePlayer();
    const lipSync = makeLipSync();
    let lifecycle = null;
    let mute = null;
    let statusCb = null;
    const handle = wireNeuralTtsRendererPlayback({
      bridge,
      lipSync,
      createPlayer: () => player,
      subscribeLifecycle: (fn) => {
        lifecycle = fn;
        return () => {
          lifecycle = null;
        };
      },
      subscribeMute: (fn) => {
        mute = fn;
        return () => {
          mute = null;
        };
      },
      getSpeechBridge: () => ({
        onStatus(cb) {
          statusCb = cb;
          return () => {
            statusCb = null;
          };
        }
      }),
      globalObj: {}
    });

    bridge.emit({ utteranceId: 'neural-2', pcm: pcm(), sampleRate: 24000 });
    player.mouth('half');
    lifecycle({ type: 'stopped', utteranceId: 1 });
    await flush();
    assert.equal(player.stopped, 1);
    assert.equal(lipSync.frames.at(-1), 'static-closed');

    bridge.emit({ utteranceId: 'neural-3', pcm: pcm(), sampleRate: 24000 });
    player.mouth('slight');
    mute(false);
    await flush();
    assert.equal(player.stopped, 2);
    assert.equal(lipSync.frames.at(-1), 'static-closed');

    bridge.emit({ utteranceId: 'neural-4', pcm: pcm(), sampleRate: 24000 });
    statusCb({ status: 'stopped' });
    await flush();
    assert.equal(player.stopped, 3);

    // Natural completion must not be treated as a stop request before audio ends.
    const before = player.stopped;
    lifecycle({ type: 'done', utteranceId: 2 });
    statusCb({ status: 'done' });
    assert.equal(player.stopped, before);
    handle.dispose();
  });

  it('disposes on pagehide, unsubscribes, destroys the player, and is idempotent', async () => {
    const bridge = makeBridge();
    const player = makePlayer();
    const lipSync = makeLipSync();
    const listeners = new Map();
    const globalObj = {
      addEventListener(type, fn) {
        listeners.set(type, fn);
      },
      removeEventListener(type, fn) {
        if (listeners.get(type) === fn) listeners.delete(type);
      }
    };
    let lifecycleOff = 0;
    const handle = wireNeuralTtsRendererPlayback({
      bridge,
      lipSync,
      createPlayer: () => player,
      subscribeLifecycle: () => () => {
        lifecycleOff += 1;
      },
      subscribeMute: () => () => {},
      getSpeechBridge: () => null,
      globalObj
    });
    bridge.emit({ utteranceId: 'neural-5', pcm: pcm(), sampleRate: 24000 });
    player.mouth('half');
    assert.equal(typeof listeners.get('pagehide'), 'function');
    assert.equal(typeof listeners.get('beforeunload'), 'function');
    listeners.get('pagehide')();
    await flush();
    assert.equal(bridge.count(), 0);
    assert.equal(player.destroyed, 1);
    assert.equal(lifecycleOff, 1);
    assert.equal(lipSync.frames.at(-1), 'static-closed');
    handle.dispose();
    handle.dispose();
    assert.equal(player.destroyed, 1);
    assert.equal(lifecycleOff, 1);
  });

  it('is a silent no-op without a desktop neural audio bridge', () => {
    let created = 0;
    const handle = wireNeuralTtsRendererPlayback({
      globalObj: {},
      bridge: null,
      createPlayer: () => {
        created += 1;
        return makePlayer();
      }
    });
    assert.equal(handle.wired, false);
    assert.equal(created, 0);
    handle.stop();
    handle.dispose();

    const missingMethod = wireNeuralTtsRendererPlayback({
      bridge: { speak() {} },
      createPlayer: () => {
        created += 1;
        return makePlayer();
      }
    });
    assert.equal(missingMethod.wired, false);
    assert.equal(created, 0);
  });

  it('maps player frames onto the real overlay vocabulary and survives lifecycle done', () => {
    const shapes = [];
    const overlay = {
      attrs: {},
      parentNode: null, style: {},
      setAttribute(name, value) {
        this.attrs[name] = value;
      },
      getAttribute(name) {
        return this.attrs[name];
      }
    };
    const stage = {
      children: [],
      classList: { add() {}, remove() {} },
      appendChild(node) {
        node.parentNode = stage;
        stage.children.push(node);
      },
      removeChild(node) {
        node.parentNode = null;
        stage.children = stage.children.filter((n) => n !== node);
      }
    };
    const doc = {
      head: { appendChild() {} },
      getElementById(id) {
        return id === 'sprite-stage' ? stage : null;
      },
      createElement() {
        return overlay;
      }
    };
    let lifecycle = null;
    const controller = createYinLipSyncController({
      documentObj: doc,
      globalObj: {},
      getBridge: () => null,
      subscribeLifecycle: (fn) => {
        lifecycle = fn;
        return () => {};
      },
      preload: false
    });
    controller.start();

    const bridge = makeBridge();
    const player = makePlayer();
    const handle = wireNeuralTtsRendererPlayback({
      bridge,
      lipSync: controller,
      createPlayer: () => player,
      subscribeLifecycle: () => () => {},
      subscribeMute: () => () => {},
      getSpeechBridge: () => null,
      globalObj: {}
    });

    lifecycle?.({ type: 'speaking', utteranceId: 1 });
    bridge.emit({ utteranceId: 'neural-6', pcm: pcm(), sampleRate: 24000 });
    player.mouth('slight');
    assert.equal(overlay.attrs['data-mouth-shape'], 'slight');
    player.mouth('half');
    assert.equal(overlay.attrs['data-mouth-shape'], 'half');
    player.mouth('open');
    assert.equal(overlay.attrs['data-mouth-shape'], 'half');
    lifecycle?.({ type: 'done', utteranceId: 1 });
    assert.equal(controller.getState().mounted, true);
    assert.equal(overlay.attrs['data-mouth-shape'], 'half');
    shapes.push(controller.getState().mouthShape);
    controller.releaseExternalMouth();
    assert.equal(controller.getState().mounted, false);
    assert.equal(controller.getState().mouthShape, 'closed');
    handle.dispose();
    controller.dispose();
    assert.deepEqual(shapes, ['half']);
  });

  it('is mounted from the product lip-sync bootstrap loaded by index.html', () => {
    const bootstrap = readFileSync(join(here, '../character/yinLipSyncBootstrap.js'), 'utf8');
    const html = readFileSync(join(here, '../../index.html'), 'utf8');
    assert.match(bootstrap, /wireNeuralTtsRendererPlayback/);
    assert.match(bootstrap, /neuralTtsRendererAppWiring\.js/);
    assert.match(html, /src="\/src\/character\/yinLipSyncBootstrap\.js"/);
  });
});
