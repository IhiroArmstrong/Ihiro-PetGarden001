/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPCUT_DISSOLVE_MS,
  DEBUG_HOLD_POSE_EMOTION_KEYS,
  DORMANT_WAKE_CROSS_FADE_MS,
  EmotionController,
  LEAVE_DORMANT_WAKE_CROSS_FADE_MS,
  MILESTONE_GLOW_HOLD_MS,
  pickMilestoneGlowVariant,
  STREAK_7_MILESTONE_VISUALS
} from './EmotionController.js';

test('DEBUG_HOLD_POSE_EMOTION_KEYS covers celebrating / dormantWake / milestoneGlow', () => {
  assert.ok(DEBUG_HOLD_POSE_EMOTION_KEYS.has('celebrating'));
  assert.ok(DEBUG_HOLD_POSE_EMOTION_KEYS.has('dormantWake'));
  assert.ok(DEBUG_HOLD_POSE_EMOTION_KEYS.has('milestoneGlow'));
  assert.equal(DEBUG_HOLD_POSE_EMOTION_KEYS.has('idle'), false);
});

test('dormantWake cross-fades from sleeping into idle (no halo gold for now)', () => {
  const plays = [];
  const stops = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const bursts = [];
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    transitionFX: {
      playCelebrateBurst() {
        bursts.push(1);
      }
    },
    spritePlayer
  });
  let completed = 0;
  const previousWindow = globalThis.window;
  globalThis.window = {
    setTimeout(callback) {
      callback();
      return 1;
    }
  };

  try {
    controller.playEmotion('dormantWake', {
      cloakVariant: 'classic',
      onComplete: () => {
        completed += 1;
      }
    });

    assert.deepEqual(stops, [{ clear: false }]);
    assert.equal(plays[0].name, 'dormantWake');
    assert.equal(
      plays[0].options.crossFadeMs,
      DORMANT_WAKE_CROSS_FADE_MS
    );
    assert.equal(bursts.length, 0);

    plays[0].options.onComplete();

    assert.equal(plays[1].name, 'idleBreathing');
    assert.equal(completed, 1);
    assert.equal(controller.getCurrentEmotionKey(), 'idle');
  } finally {
    globalThis.window = previousWindow;
  }
});

test('pickMilestoneGlowVariant maps streak nodes; streak-7 is 50/50 butterfly vs parrot', () => {
  assert.deepEqual([...STREAK_7_MILESTONE_VISUALS], [
    'milestoneGlow',
    'parrotEarVisit'
  ]);
  assert.equal(pickMilestoneGlowVariant('streak-7', () => 0), 'milestoneGlow');
  assert.equal(
    pickMilestoneGlowVariant('streak-7', () => 0.5),
    'parrotEarVisit'
  );
  assert.equal(pickMilestoneGlowVariant('streak-21'), 'milestoneGlowStar');
  assert.equal(pickMilestoneGlowVariant('streak-100'), 'milestoneGlowStar');
  assert.equal(pickMilestoneGlowVariant(null), 'milestoneGlow');
  assert.equal(pickMilestoneGlowVariant(undefined), 'milestoneGlow');
});

test('milestoneGlow holds its last frame for a fixed duration then returns to idle', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });
  const previousSetTimeout = globalThis.setTimeout;
  const previousClearTimeout = globalThis.clearTimeout;
  let holdCallback = null;
  let delay = null;
  let completed = 0;
  globalThis.setTimeout = (callback, timeout) => {
    holdCallback = callback;
    delay = timeout;
    return 1;
  };
  globalThis.clearTimeout = () => {};

  try {
    controller.playEmotion('milestoneGlow', {
      onComplete: () => {
        completed += 1;
      }
    });

    assert.equal(plays[0].name, 'milestoneGlow');
    assert.equal(plays[0].options.loopMode, 'none');
    assert.equal(plays[0].options.holdLastFrame, true);
    assert.equal(controller.shouldSuppressRuntimeGlow(), true);

    plays[0].options.onComplete();

    assert.equal(plays.length, 1);
    assert.equal(completed, 0);
    assert.equal(delay, MILESTONE_GLOW_HOLD_MS);

    holdCallback();

    assert.equal(plays[1].name, 'idleBreathing');
    assert.equal(completed, 1);
    assert.equal(controller.getCurrentEmotionKey(), 'idle');
    assert.equal(controller.shouldSuppressRuntimeGlow(), false);
  } finally {
    globalThis.setTimeout = previousSetTimeout;
    globalThis.clearTimeout = previousClearTimeout;
  }
});

test('milestoneGlow picks star / streak-7 butterfly-or-parrot for nodes', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });
  const previousSetTimeout = globalThis.setTimeout;
  const previousClearTimeout = globalThis.clearTimeout;
  globalThis.setTimeout = (callback) => {
    callback();
    return 1;
  };
  globalThis.clearTimeout = () => {};

  try {
    controller.playEmotion('milestoneGlow', {
      milestoneNodeId: 'streak-7',
      random: () => 0
    });
    assert.equal(plays.at(-1).name, 'milestoneGlow');

    controller.playEmotion('milestoneGlow', {
      milestoneNodeId: 'streak-7',
      random: () => 0.9
    });
    assert.equal(plays.at(-1).name, 'parrotEarVisit');
    assert.equal(plays.at(-1).options.returnCrossFadeMs, CAPCUT_DISSOLVE_MS);

    controller.playEmotion('milestoneGlow', { milestoneNodeId: 'streak-21' });
    assert.equal(plays.at(-1).name, 'milestoneGlowStar');

    controller.playEmotion('milestoneGlow', { milestoneNodeId: 'streak-100' });
    assert.equal(plays.at(-1).name, 'milestoneGlowStar');

    controller.playEmotion('milestoneGlow', {
      sequenceName: 'milestoneGlowStar'
    });
    assert.equal(plays.at(-1).name, 'milestoneGlowStar');
  } finally {
    globalThis.setTimeout = previousSetTimeout;
    globalThis.clearTimeout = previousClearTimeout;
  }
});

test('sessionComplete and celebrating suppress runtime glow until idle resumes', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });

  controller.playEmotion('sessionComplete');
  assert.equal(controller.shouldSuppressRuntimeGlow(), true);
  assert.equal(plays[0].name, 'sessionComplete');
  assert.equal(plays[0].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
  plays[0].options.onComplete();
  assert.equal(controller.shouldSuppressRuntimeGlow(), false);

  controller.playEmotion('celebrating', { random: () => 0 });
  assert.equal(plays.at(-1).name, 'celebrateDance');
  assert.equal(controller.shouldSuppressRuntimeGlow(), true);
  plays.at(-1).options.onComplete();
  assert.equal(controller.shouldSuppressRuntimeGlow(), false);

  controller.playEmotion('celebrating', { random: () => 0.9 });
  assert.equal(plays.at(-1).name, 'celebrateDanceV2');
});

test('intentionSet plays intentionNod (16:9) then returns to idle', () => {
  const plays = [];
  const stops = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });
  let completed = 0;

  controller.playEmotion('intentionSet', {
    onComplete: () => {
      completed += 1;
    }
  });

  assert.deepEqual(stops[0], { clear: false });
  assert.equal(plays[0].name, 'intentionNod');
  assert.equal(plays[0].options.loopMode, 'pingpong');
  assert.equal(plays[0].options.maxCycles, 1);
  assert.equal(plays[0].options.returnCrossFadeMs, 1000);
  assert.equal(plays[0].options.crossFadeMs, 1000);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  assert.equal(plays[0].options.holdLastFrame, true);
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, 1000);
  assert.equal(plays[1].options.freezeUntilCrossFadeEnds, true);
  assert.equal(completed, 1);
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('smiling keeps overlay for CapCut (clear:false + freeze)', () => {
  const plays = [];
  const stops = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });

  controller.playEmotion('smiling', {
    fps: 4,
    crossFadeMs: CAPCUT_DISSOLVE_MS,
    freezeUntilCrossFadeEnds: true
  });

  assert.deepEqual(stops[0], { clear: false });
  assert.equal(plays[0].name, 'blinkSmile');
  assert.equal(plays[0].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  assert.equal(plays[0].options.fps, 4);
});

test('welcomeBack is parked: does not play old or new wave sequences', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });
  let completed = 0;

  controller.playEmotion('welcomeBack', {
    onComplete: () => {
      completed += 1;
    }
  });

  assert.equal(plays.length, 0);
  assert.equal(completed, 1);
  assert.equal(controller.getCurrentEmotionKey(), 'welcomeBack');
});

test('collectionsWaveHello plays in-catalog waveHello once then CapCut idle', () => {
  const plays = [];
  const stops = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator: {
      isActive() {
        return true;
      },
      stop(options) {
        stops.push(options);
      },
      start(options) {
        plays.push({ name: 'idleBreathing', options });
      }
    }
  });

  controller.playEmotion('collectionsWaveHello');

  assert.deepEqual(stops, [{ clear: false }]);
  assert.equal(plays[0].name, 'waveHello');
  assert.equal(plays[0].options.returnCrossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  assert.equal(plays[0].options.loop, false);
  assert.equal(plays[0].options.loopMode, 'none');
  assert.equal(plays[0].options.holdLastFrame, true);
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('magicBookReading plays once then CapCut idle (~1s)', () => {
  const plays = [];
  const stops = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator: {
      isActive() {
        return true;
      },
      stop(options) {
        stops.push(options);
      },
      start(options) {
        plays.push({ name: 'idleBreathing', options });
      }
    }
  });

  controller.playEmotion('magicBookReading');

  assert.deepEqual(stops, [{ clear: false }]);
  assert.equal(plays[0].name, 'magicBookReading');
  assert.equal(plays[0].options.returnCrossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  assert.equal(plays[0].options.loop, false);
  assert.equal(plays[0].options.loopMode, 'none');
  assert.equal(plays[0].options.holdLastFrame, true);
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[1].options.freezeUntilCrossFadeEnds, true);
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('earWiggleHeadTouch plays once then CapCut idle (~1s)', () => {
  const plays = [];
  const stops = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator: {
      isActive() {
        return true;
      },
      stop(options) {
        stops.push(options);
      },
      start(options) {
        plays.push({ name: 'idleBreathing', options });
      }
    }
  });

  controller.playEmotion('earWiggleHeadTouch');

  assert.deepEqual(stops, [{ clear: false }]);
  assert.equal(plays[0].name, 'earWiggleHeadTouch');
  assert.equal(plays[0].options.loop, false);
  assert.equal(plays[0].options.loopMode, 'none');
  assert.equal(plays[0].options.holdLastFrame, true);
  assert.equal(plays[0].options.returnCrossFadeMs, 1000);
  assert.equal(plays[0].options.crossFadeMs, 1000);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, 1000);
  assert.equal(plays[1].options.freezeUntilCrossFadeEnds, true);
});

test('finishOneShot restart skips idle early-return when orchestrator already live', () => {
  const plays = [];
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer: {
      play(name, options = {}) {
        plays.push({ name, options });
        return true;
      },
      stop() {}
    },
    idleOrchestrator: {
      isActive() {
        return true;
      },
      stop() {},
      start(options) {
        plays.push({ name: 'idleBreathing', options });
      }
    }
  });

  controller.playEmotion('idle');
  assert.equal(plays.length, 1);
  controller.playEmotion('earWiggleHeadTouch');
  assert.equal(plays[0].name, 'idleBreathing');
  assert.equal(plays[1].name, 'earWiggleHeadTouch');
  plays[1].options.onComplete();
  assert.equal(plays.length, 3);
  assert.equal(plays[2].name, 'idleBreathing');
  assert.equal(plays[2].options.crossFadeMs, 1000);
});

test('parrotEarVisit plays once then CapCut idle (~1s)', () => {
  const plays = [];
  const stops = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator: {
      isActive() {
        return true;
      },
      stop(options) {
        stops.push(options);
      },
      start(options) {
        plays.push({ name: 'idleBreathing', options });
      }
    }
  });

  controller.playEmotion('parrotEarVisit');

  assert.deepEqual(stops, [{ clear: false }]);
  assert.equal(plays[0].name, 'parrotEarVisit');
  assert.equal(plays[0].options.loop, false);
  assert.equal(plays[0].options.loopMode, 'none');
  assert.equal(plays[0].options.holdLastFrame, true);
  assert.equal(plays[0].options.returnCrossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  assert.equal(plays[0].options.holdLastFrame, true);
  assert.equal(controller.getCurrentEmotionKey(), 'parrotEarVisit');
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[1].options.freezeUntilCrossFadeEnds, true);
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('conjureFlowersBlowAway plays once then CapCut idle (~1s) — Lab only', () => {
  const plays = [];
  const stops = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator: {
      isActive() {
        return true;
      },
      stop(options) {
        stops.push(options);
      },
      start(options) {
        plays.push({ name: 'idleBreathing', options });
      }
    }
  });

  controller.playEmotion('conjureFlowersBlowAway');

  assert.deepEqual(stops, [{ clear: false }]);
  assert.equal(plays[0].name, 'conjureFlowersBlowAway');
  assert.equal(plays[0].options.loop, false);
  assert.equal(plays[0].options.loopMode, 'none');
  assert.equal(plays[0].options.holdLastFrame, true);
  assert.equal(plays[0].options.returnCrossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  assert.equal(controller.getCurrentEmotionKey(), 'conjureFlowersBlowAway');
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[1].options.freezeUntilCrossFadeEnds, true);
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('nodGreeting plays once forward (no reverse) then CapCut to idle', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });
  let completed = 0;

  controller.playEmotion('nodGreeting', {
    onComplete: () => {
      completed += 1;
    }
  });

  assert.equal(plays[0].name, 'nodGreeting');
  // 末帧已是坐姿泥印，与 Idle 差主要在睁/闭眼；倒放会多点一次头 → 不加 pingpong
  assert.notEqual(plays[0].options.loopMode, 'pingpong');
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, 1000);
  assert.equal(plays[1].options.freezeUntilCrossFadeEnds, true);
  assert.equal(completed, 1);
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('curiousTilt plays blinkSmile once and returns to idle breathing', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });
  let completed = 0;

  controller.playEmotion('curiousTilt', {
    onComplete: () => {
      completed += 1;
    }
  });

  assert.equal(plays[0].name, 'blinkSmile');
  assert.equal(plays[0].options.loopMode, 'none');
  assert.equal(plays[0].options.returnCrossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(plays[0].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(completed, 1);
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('confide listening baseline restores after mindfulAcknowledge oneshot', () => {
  const timingCalls = [];
  const idleOrchestrator = {
    _active: false,
    isActive() {
      return this._active;
    },
    stop() {
      this._active = false;
    },
    setTiming(timing) {
      timingCalls.push(timing);
    },
    start() {
      this._active = true;
    }
  };
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator
  });

  controller.enterConfideListeningBaseline({ crossFadeMs: 0 });
  assert.equal(controller.isConfideListeningBaselineActive(), true);
  controller.playEmotion('mindfulAcknowledge');
  plays.at(-1).options.onComplete();
  const lastTiming = timingCalls.at(-1);
  assert.equal(lastTiming.blinkPingpongCycles, 2);
  assert.equal(lastTiming.breathPingpongCycles, 1);
});

test('leaveConfideListeningBaseline uses hard cut back to default idle timing', () => {
  const timingCalls = [];
  const idleOrchestrator = {
    _active: true,
    isActive() {
      return this._active;
    },
    stop() {
      this._active = false;
    },
    setTiming(timing) {
      timingCalls.push(timing);
    },
    start(opts = {}) {
      this._active = true;
      this._lastStart = opts;
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer: { play: () => true, stop() {} },
    idleOrchestrator
  });
  controller.enterConfideListeningBaseline({ crossFadeMs: 0 });
  controller.leaveConfideListeningBaseline();
  assert.equal(controller.isConfideListeningBaselineActive(), false);
  assert.equal(timingCalls.at(-1).breathPingpongCycles, 2);
  assert.equal(idleOrchestrator._lastStart.crossFadeMs, 0);
});

test('mindfulAcknowledge plays nodBow pingpong once then CapCut idle', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });

  controller.playEmotion('mindfulAcknowledge', { subtype: 'refocus' });

  assert.equal(plays[0].name, 'nodBow');
  assert.equal(plays[0].options.subtype, 'refocus');
  assert.equal(plays[0].options.loopMode, 'pingpong');
  assert.equal(plays[0].options.maxCycles, 1);
  assert.equal(plays[0].options.returnCrossFadeMs, 1000);
  assert.equal(plays[0].options.crossFadeMs, 1000);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, 1000);
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('mindfulAcknowledge cooldown subtype plays truncated nodBowMicro then CapCut idle', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });

  controller.playEmotion('mindfulAcknowledge', {
    subtype: 'activeRecoverCooldown'
  });

  assert.equal(plays[0].name, 'nodBowMicro');
  assert.equal(plays[0].options.subtype, 'activeRecoverCooldown');
  assert.equal(plays[0].options.loopMode, 'pingpong');
  assert.equal(plays[0].options.maxCycles, 1);
  assert.equal(plays[0].options.freezeUntilCrossFadeEnds, true);
  assert.equal(plays[0].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(plays[1].options.crossFadeMs, CAPCUT_DISSOLVE_MS);
});

test('stretchReminder plays once and returns to idle breathing', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });

  controller.playEmotion('stretchReminder');

  assert.equal(plays[0].name, 'stretchReminder');
  assert.equal(plays[0].options.loopMode, 'none');
  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'idleBreathing');
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});


test('holdPose keeps last frame and does not auto-return to idle', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });
  let completed = 0;
  controller.playEmotion('nodGreeting', {
    holdPose: true,
    onComplete: () => {
      completed += 1;
    }
  });
  assert.equal(plays[0].name, 'nodGreeting');
  assert.equal(plays[0].options.holdLastFrame, true);
  plays[0].options.onComplete();
  assert.equal(completed, 1);
  assert.equal(plays.length, 1);
  assert.equal(controller.getCurrentEmotionKey(), 'nodGreeting');
});

test('leaving dormantWake injects a longer cross-fade into the next emotion', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });

  controller.playEmotion('dormantWake', {
    cloakVariant: 'classic',
    holdPose: true
  });
  assert.equal(controller.getCurrentEmotionKey(), 'dormantWake');

  controller.playEmotion('smiling');
  assert.equal(plays.at(-1).name, 'blinkSmile');
  assert.equal(
    plays.at(-1).options.crossFadeMs,
    LEAVE_DORMANT_WAKE_CROSS_FADE_MS
  );

  controller.playEmotion('dormantWake', { holdPose: true });
  controller.playEmotion('idle', { restart: true });
  const idlePlay = plays.filter((p) => p.name === 'idleBreathing').at(-1);
  assert.ok(idlePlay);
  assert.equal(idlePlay.options.crossFadeMs, LEAVE_DORMANT_WAKE_CROSS_FADE_MS);
});

test('riseStretchCasual plays once (no pingpong loop) for Rise transition', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });

  controller.playEmotion('riseStretchCasual', { holdPose: true });
  assert.equal(plays[0].name, 'riseStretchCasual');
  assert.equal(plays[0].options.loop, false);
  assert.equal(plays[0].options.loopMode, 'none');
  assert.equal(plays[0].options.holdLastFrame, true);
  assert.equal(controller.getCurrentEmotionKey(), 'riseStretchCasual');
});

test('riseStretchCasual one-shot without holdPose finishes back to idle', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator: {
      start() {},
      isActive() {
        return false;
      },
      stop() {}
    }
  });

  controller.playEmotion('riseStretchCasual');
  assert.equal(plays[0].options.loop, false);
  assert.equal(typeof plays[0].options.onComplete, 'function');
  plays[0].options.onComplete();
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('blinkBreathe still plays pingpong (debug retained)', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer
  });

  controller.playEmotion('blinkBreathe');
  assert.equal(plays[0].name, 'blinkBreathe');
  assert.equal(plays[0].options.loopMode, 'pingpong');
  assert.equal(controller.getCurrentEmotionKey(), 'blinkBreathe');
});

test('blinkBreathe maxCycles finishes back to idle', () => {
  const plays = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop() {}
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator: {
      start() {},
      isActive() {
        return false;
      },
      stop() {}
    }
  });

  controller.playEmotion('blinkBreathe', { maxCycles: 1 });
  assert.equal(plays[0].options.maxCycles, 1);
  assert.equal(typeof plays[0].options.onComplete, 'function');
  plays[0].options.onComplete();
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
});

test('gazeLookAround chain matches lab anti-flash contract then CapCut idle', () => {
  const plays = [];
  const stops = [];
  const idleStarts = [];
  const spritePlayer = {
    play(name, options = {}) {
      plays.push({ name, options });
      return true;
    },
    stop(options) {
      stops.push(options);
    }
  };
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer,
    idleOrchestrator: {
      isActive() {
        return true;
      },
      stop(options) {
        stops.push(options);
      },
      start(options) {
        idleStarts.push(options);
      }
    }
  });

  controller.playEmotion('gazeLookAround');

  assert.deepEqual(stops, [{ clear: false }]);
  assert.equal(plays.length, 1);
  assert.equal(plays[0].name, 'gazeP1CenterBlinkLeft');
  assert.equal(plays[0].options.crossFadeMs, 0);
  assert.equal(plays[0].options.holdLastFrame, false);

  plays[0].options.onComplete();
  assert.equal(plays[1].name, 'gazeP2LeftToUp');
  assert.equal(plays[1].options.crossFadeMs, 0);

  plays[1].options.onComplete();
  assert.equal(plays[2].name, 'gazeP3TowardRight');
  assert.equal(plays[2].options.crossFadeMs, 0);

  plays[2].options.onComplete();
  assert.equal(plays[3].name, 'gazeP4RightToDown');
  assert.equal(plays[3].options.crossFadeMs, 0);
  assert.equal(plays[3].options.holdLastFrame, true);

  plays[3].options.onComplete();
  assert.equal(controller.getCurrentEmotionKey(), 'idle');
  assert.equal(idleStarts.length, 1);
  assert.equal(idleStarts[0].crossFadeMs, CAPCUT_DISSOLVE_MS);
  assert.equal(idleStarts[0].freezeUntilCrossFadeEnds, true);
});

test('playEmotion does not overwrite _currentEmotionKey after synchronous fallback to idle', () => {
  const controller = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer: {
      play(name) {
        return name === 'idleBreathing';
      },
      stop() {}
    }
  });

  controller.playEmotion('celebrating');
  assert.equal(controller.getCurrentEmotionKey(), 'idle');

  const noSpriteController = new EmotionController({
    poseManager: { setPose() {}, setCanvasHidden() {} },
    dynamicMotion: { setBreathingEnabled() {} },
    incenseGreeting: {},
    spritePlayer: null
  });
  noSpriteController.playEmotion('haloBreathing');
  assert.equal(noSpriteController.getCurrentEmotionKey(), 'idle');

  noSpriteController.playEmotion('cloakSleep');
  assert.equal(noSpriteController.getCurrentEmotionKey(), 'sleeping');
});

test('playEmotion cancels stale fallback timeout from celebrating / dormantWake when interrupted', () => {
  const scheduled = [];
  const cleared = [];
  const prevSetTimeout = globalThis.setTimeout;
  const prevClearTimeout = globalThis.clearTimeout;
  const prevWindow = globalThis.window;
  globalThis.window = undefined;
  globalThis.setTimeout = (fn, ms) => {
    const id = scheduled.length + 1;
    scheduled.push({ id, fn, ms });
    return id;
  };
  globalThis.clearTimeout = (id) => {
    cleared.push(id);
  };

  try {
    const controller = new EmotionController({
      poseManager: { setPose() {}, setCanvasHidden() {} },
      dynamicMotion: { setBreathingEnabled() {} },
      incenseGreeting: {},
      spritePlayer: null
    });

    let celebrateDone = 0;
    controller.playEmotion('celebrating', {
      onComplete: () => {
        celebrateDone += 1;
      }
    });
    assert.equal(scheduled.length, 1);

    // Interrupt with sleeping before fallback timer fires
    controller.playEmotion('sleeping');
    assert.ok(cleared.includes(scheduled[0].id));
    assert.equal(controller.getCurrentEmotionKey(), 'sleeping');

    // Even if timer callback fires late, generation guard blocks ghost fallback
    scheduled[0].fn();
    assert.equal(celebrateDone, 0);
    assert.equal(controller.getCurrentEmotionKey(), 'sleeping');
  } finally {
    globalThis.setTimeout = prevSetTimeout;
    globalThis.clearTimeout = prevClearTimeout;
    globalThis.window = prevWindow;
  }
});
