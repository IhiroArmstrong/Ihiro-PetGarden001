/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SessionCueController } from './SessionCueController.js';
import {
  canPlayAmbientTrack,
  listAmbientBuiltInTracksForPanel,
  resolvePlayableAmbientTrackId
} from './ambientEntitlement.js';

function makeTrackedAudio({ playImpl, throwOnSeek = false } = {}) {
  const listeners = new Map();
  let currentTimeVal = 0;
  return {
    src: '',
    preload: '',
    volume: 1,
    get currentTime() {
      return currentTimeVal;
    },
    set currentTime(v) {
      if (throwOnSeek) throw new Error('InvalidStateError');
      currentTimeVal = v;
    },
    getAttribute(k) {
      return k === 'src' ? this.src : null;
    },
    load() {},
    pause() {},
    play() {
      return playImpl ? playImpl(this) : Promise.resolve();
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type) {
      for (const fn of [...(listeners.get(type) || [])]) fn();
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    }
  };
}

describe('Wave 11-M audio cue & entitlement lifecycle boundaries', () => {
  it('SessionCueController survives SecurityError on default localStorage access', () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      }
    });
    try {
      const ctrl = new SessionCueController({ mountToDocument: false });
      assert.equal(typeof ctrl.isEnabled(), 'boolean');
    } finally {
      if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
      else delete globalThis.localStorage;
    }
  });

  it('SessionCueController detaches ended/error listeners on cancelPending and superseded plays', () => {
    const startEl = makeTrackedAudio();
    const intervalEl = makeTrackedAudio();
    const ctrl = new SessionCueController({
      storage: null,
      startAudio: startEl,
      intervalAudio: intervalEl,
      endAudio: makeTrackedAudio(),
      mountToDocument: false
    });

    ctrl.setEnabled(true);
    ctrl.playStart();
    assert.equal(startEl.listenerCount('ended'), 1);
    assert.equal(startEl.listenerCount('error'), 1);

    ctrl.cancelPending();
    assert.equal(startEl.listenerCount('ended'), 0);
    assert.equal(startEl.listenerCount('error'), 0);

    ctrl.playStart();
    ctrl.setIntervalMs(180_000);
    ctrl.playInterval();
    assert.equal(startEl.listenerCount('ended'), 0);
    assert.equal(startEl.listenerCount('error'), 0);
    assert.equal(intervalEl.listenerCount('ended'), 1);
    ctrl.cancelPending();
    assert.equal(intervalEl.listenerCount('ended'), 0);
  });

  it('SessionCueController fires onCueEnded and unduck at most once when error and rejected play both occur', async () => {
    let rejectPlay;
    const endEl = makeTrackedAudio({
      playImpl: () =>
        new Promise((_, reject) => {
          rejectPlay = reject;
        })
    });
    let endedCount = 0;
    const ctrl = new SessionCueController({
      storage: null,
      startAudio: makeTrackedAudio(),
      intervalAudio: makeTrackedAudio(),
      endAudio: endEl,
      mountToDocument: false
    });
    ctrl.setEnabled(true);
    ctrl.playEnd({
      onCueEnded: () => {
        endedCount += 1;
      }
    });
    endEl.emit('error');
    rejectPlay(new Error('NotAllowedError'));
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(endedCount, 1);
    assert.equal(endEl.listenerCount('ended'), 0);
    assert.equal(endEl.listenerCount('error'), 0);
  });

  it('SessionCueController handles synchronous play() and currentTime throws without leaving ambient ducked', () => {
    const startEl = makeTrackedAudio({
      throwOnSeek: true,
      playImpl: () => {
        throw new Error('NotAllowedError');
      }
    });
    let ducked = 0;
    let unducked = 0;
    const ambient = {
      isAudiblePlaying: () => true,
      duckTo: () => {
        ducked += 1;
      },
      unduck: () => {
        unducked += 1;
      }
    };
    const ctrl = new SessionCueController({
      storage: null,
      startAudio: startEl,
      intervalAudio: makeTrackedAudio(),
      endAudio: makeTrackedAudio(),
      mountToDocument: false
    });
    ctrl.setEnabled(true);
    assert.equal(ctrl.playStart({ ambient }), true);
    assert.equal(ducked, 1);
    assert.equal(unducked, 1);
    assert.equal(startEl.listenerCount('ended'), 0);
  });

  it('ambientEntitlement helpers survive SecurityError on default globalThis.localStorage', () => {
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      }
    });
    const tracks = [
      { id: 'morning-stillness', src: '/a.mp3', labelKey: 'a' },
      { id: 'deep-forest', src: '/b.mp3', labelKey: 'b' }
    ];
    try {
      assert.equal(canPlayAmbientTrack('deep-forest', { builtInTracks: tracks }), false);
      assert.equal(
        resolvePlayableAmbientTrackId('deep-forest', { builtInTracks: tracks }),
        'morning-stillness'
      );
      const list = listAmbientBuiltInTracksForPanel({ tracks });
      assert.equal(list.length, 2);
      assert.equal(list[1].locked, true);
    } finally {
      if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
      else delete globalThis.localStorage;
    }
  });
});
