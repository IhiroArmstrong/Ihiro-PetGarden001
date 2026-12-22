/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: EmotionController / MoodController / Milestone / badgeAwardMoment /
// buildGlassGrowthOverlayCards / artChosenPieceCard boundary behaviour.
// Fully offline: fake sprite player, in-memory fakes, no network, no Chromium.

import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  EmotionController,
  MILESTONE_GLOW_HOLD_MS
} from './EmotionController.js';
import { MoodController } from './MoodController.js';
import { StateManager, STATES } from './StateManager.js';
import { Milestone } from './Milestone.js';
import {
  pickNewestAwardedId,
  resolveBadgeAwardPresentation
} from './badgeAwardMoment.js';
import { buildGlassGrowthOverlayCards } from './buildGlassGrowthOverlayCards.js';
import {
  artChosenPieceDay,
  artChosenPieceCardLines,
  loadArtChosenPieceImage,
  saveArtChosenPieceCard,
  IMAGE_LOAD_TIMEOUT_MS
} from './artChosenPieceCard.js';

const noop = () => {};
const pendingTimeouts = () =>
  process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length;

function makeSprite() {
  const plays = [];
  const sprite = {
    plays,
    last: null,
    play(name, options = {}) {
      plays.push(name);
      sprite.last = { name, options };
      return sprite.startResult;
    },
    startResult: true,
    stop() {},
    preload: async () => {}
  };
  return sprite;
}

function makeIdle() {
  return {
    active: false,
    starts: 0,
    isActive() {
      return this.active;
    },
    start() {
      this.active = true;
      this.starts += 1;
    },
    stop() {
      this.active = false;
    },
    setTiming: noop
  };
}

function makeEmotion({ sprite = makeSprite(), idle = makeIdle() } = {}) {
  const ec = new EmotionController({
    poseManager: { setPose: noop, setCanvasHidden: noop },
    dynamicMotion: { setBreathingEnabled: noop },
    spritePlayer: sprite,
    idleOrchestrator: idle
  });
  return { ec, sprite, idle };
}

describe('EmotionController edge guard', () => {
  it('ignores unknown, empty and non-string keys without throwing or changing the current key', () => {
    const { ec } = makeEmotion();
    assert.equal(ec.playEmotion('idle'), true);
    for (const k of ['nope', '', '   ', null, undefined, 42, {}, ['idle']]) {
      assert.equal(ec.playEmotion(k), false, String(k));
      assert.equal(ec.getCurrentEmotionKey(), 'idle');
    }
  });

  it('normalizes a capitalized key and repeated idle does not restart the idle orchestrator', () => {
    const { ec, idle } = makeEmotion();
    assert.equal(ec.playEmotion('Idle'), true);
    assert.equal(ec.getCurrentEmotionKey(), 'idle');
    const starts = idle.starts;
    ec.playEmotion('idle');
    ec.playEmotion('idle');
    assert.equal(idle.starts, starts);
    ec.playEmotion('idle', { restart: true });
    assert.equal(idle.starts, starts + 1);
  });

  it('OBSERVATION: prototype-chain keys are not treated as unknown (throw or run a non-implementation)', () => {
    const { ec } = makeEmotion();
    assert.throws(() => ec.playEmotion('__proto__'), TypeError);
    assert.throws(() => ec.playEmotion('hasOwnProperty'), TypeError);
    // All production callers pass catalog literals, so this is not reachable from product input.
  });

  it('celebrating fallback timer (no sprite) is cancelled by dispose and never calls onComplete', async () => {
    const ec = new EmotionController({
      poseManager: { setPose: noop, setCanvasHidden: noop },
      dynamicMotion: { setBreathingEnabled: noop }
    });
    let done = 0;
    const before = pendingTimeouts();
    ec.playEmotion('celebrating', { onComplete: () => (done += 1) });
    assert.equal(pendingTimeouts(), before + 1);
    ec.dispose();
    assert.equal(pendingTimeouts(), before);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(done, 0);
  });

  it('celebrating fallback timer is cancelled when another base emotion takes over', () => {
    const ec = new EmotionController({
      poseManager: { setPose: noop, setCanvasHidden: noop },
      dynamicMotion: { setBreathingEnabled: noop }
    });
    const before = pendingTimeouts();
    ec.playEmotion('dormantWake');
    assert.equal(pendingTimeouts(), before + 1);
    ec.playEmotion('idle');
    assert.equal(pendingTimeouts(), before);
    ec.dispose();
  });

  it('milestoneGlow hold timer is cancelled by the next emotion and by dispose', () => {
    const { ec, sprite } = makeEmotion();
    let done = 0;
    const before = pendingTimeouts();
    ec.playEmotion('milestoneGlow', {
      sequenceName: 'milestoneGlowButterfly',
      onComplete: () => (done += 1)
    });
    const complete = sprite.last.options.onComplete;
    if (typeof complete === 'function' && sprite.plays.length) {
      complete(sprite.last.name);
    }
    const scheduled = pendingTimeouts() - before;
    assert.ok(scheduled === 0 || scheduled === 1);
    ec.playEmotion('idle');
    assert.equal(pendingTimeouts(), before);
    ec.dispose();
    assert.equal(pendingTimeouts(), before);
    assert.equal(done, 0);
    assert.ok(MILESTONE_GLOW_HOLD_MS > 0);
  });

  it('overlay-only keys (breathing) do not replace the current base emotion key', () => {
    const { ec } = makeEmotion();
    ec.playEmotion('sleeping');
    assert.equal(ec.getCurrentEmotionKey(), 'sleeping');
    ec.playEmotion('breathing');
    assert.equal(ec.getCurrentEmotionKey(), 'sleeping');
  });
});

describe('MoodController edge guard', () => {
  function harness(onCelebrateComplete) {
    const calls = [];
    let key = null;
    const emotionController = {
      playEmotion(k, options = {}) {
        calls.push({ key: k, options });
        key = k;
        return true;
      },
      getCurrentEmotionKey: () => key,
      idleOrchestrator: null
    };
    const stateManager = new StateManager();
    const mood = new MoodController(stateManager, emotionController, {
      onCelebrateComplete
    });
    return { calls, stateManager, mood, emotionController };
  }

  it('ignores unknown / null / prototype-like states', () => {
    const { mood, calls } = harness();
    for (const s of [undefined, null, 'weird', {}, '__proto__', 'constructor']) {
      assert.doesNotThrow(() => mood.handleStateChange(s));
    }
    assert.equal(calls.length, 0);
  });

  it('a non-function onCelebrateComplete hook is dropped', () => {
    const { stateManager, calls } = harness('not a function');
    stateManager.setState(STATES.FOCUSING);
    stateManager.setState(STATES.CELEBRATE);
    const celebrate = calls.find((c) => c.key === 'celebrating');
    assert.ok(celebrate);
    assert.doesNotThrow(() => celebrate.options.onComplete());
  });

  it('FOCUSING maps to idle and DORMANT plays the cloak entry', () => {
    const { stateManager, calls } = harness();
    stateManager.setState(STATES.FOCUSING);
    assert.equal(calls.at(-1).key, 'idle');
    stateManager.setState(STATES.DORMANT);
    assert.equal(calls.at(-1).key, 'cloakSleep');
  });

  it('OBSERVATION: a throwing onCelebrateComplete propagates and skips the idle return in EmotionController', () => {
    const { ec, sprite, idle } = makeEmotion();
    const sm = new StateManager();
    new MoodController(sm, ec, {
      onCelebrateComplete: () => {
        throw new Error('bookkeeping failed');
      }
    });
    ec.playEmotion('idle');
    sm.setState(STATES.FOCUSING);
    sm.setState(STATES.CELEBRATE);
    assert.equal(ec.getCurrentEmotionKey(), 'celebrating');
    const finish = sprite.last.options.onComplete;
    assert.throws(() => finish(sprite.last.name), /bookkeeping failed/);
    assert.equal(ec.getCurrentEmotionKey(), 'celebrating');
    assert.equal(idle.active, false);
  });
});

describe('Milestone edge guard', () => {
  it('is an inert skeleton: getters return 0 and recordSession never touches storage', () => {
    const touched = [];
    const storage = new Proxy(
      {},
      {
        get(_t, prop) {
          touched.push(String(prop));
          return undefined;
        }
      }
    );
    const m = new Milestone(storage);
    for (const v of [undefined, null, NaN, Infinity, -5, '10', {}]) {
      assert.equal(m.recordSession(v), undefined);
    }
    assert.equal(m.getStreakDays(), 0);
    assert.equal(m.getTotalMinutes(), 0);
    assert.deepEqual(touched, []);
    assert.equal(new Milestone(null).getTotalMinutes(), 0);
  });
});

describe('badgeAwardMoment edge guard', () => {
  const open = {
    growthCardOpening: false,
    documentVisible: true,
    windowFocused: true,
    stripVisible: true,
    landingMeasurable: true
  };

  it('returns null for empty / null inputs', () => {
    assert.equal(pickNewestAwardedId(null, null), null);
    assert.equal(pickNewestAwardedId([], ['a']), null);
    assert.equal(pickNewestAwardedId(undefined, undefined), null);
    assert.deepEqual(resolveBadgeAwardPresentation(), {
      kind: 'silent',
      badgeId: null
    });
  });

  it('falls back to the last newly added id when none are in the catalog order', () => {
    assert.equal(pickNewestAwardedId(['x', 'y'], ['a']), 'y');
    assert.equal(pickNewestAwardedId(['x'], undefined), 'x');
    assert.equal(pickNewestAwardedId(['a', 'a'], ['a']), 'a');
  });

  it('tolerates a non-array catalog order', () => {
    assert.equal(pickNewestAwardedId(['a'], 5), 'a');
    assert.equal(pickNewestAwardedId(['a'], null), 'a');
  });

  it('repeated resolution is pure and idempotent', () => {
    const input = { ...open, newlyAddedIds: ['a'], orderedIds: ['a'] };
    const first = resolveBadgeAwardPresentation(input);
    assert.deepEqual(resolveBadgeAwardPresentation(input), first);
    assert.deepEqual(first, { kind: 'fly', badgeId: 'a' });
  });

  it('requires strict boolean true for visibility gates', () => {
    const base = { ...open, newlyAddedIds: ['a'], orderedIds: ['a'] };
    assert.equal(
      resolveBadgeAwardPresentation({ ...base, documentVisible: 1 }).kind,
      'silent'
    );
    assert.equal(
      resolveBadgeAwardPresentation({ ...base, windowFocused: 'true' }).kind,
      'silent'
    );
  });

  it('OBSERVATION: a non-iterable newlyAddedIds object throws', () => {
    assert.throws(() => pickNewestAwardedId({ 0: 'a' }, ['a']), TypeError);
  });
});

describe('buildGlassGrowthOverlayCards edge guard', () => {
  it('throws (does not silently build an empty deck) when deps are missing', () => {
    assert.throws(() => buildGlassGrowthOverlayCards());
    assert.throws(() => buildGlassGrowthOverlayCards({}));
  });
});

describe('artChosenPieceCard edge guard', () => {
  const t = (k) => k;
  function canvas(ctxOk = true) {
    return {
      width: 0,
      height: 0,
      getContext: () =>
        ctxOk
          ? {
              fillRect() {},
              fillText() {},
              measureText: (s) => ({ width: String(s).length * 8 }),
              drawImage() {}
            }
          : null
    };
  }

  it('accepts only a YYYY-MM-DD prefix and trims whitespace', () => {
    assert.equal(artChosenPieceDay('2026-10-07T01:02:03Z'), '2026-10-07');
    assert.equal(artChosenPieceDay('  2026-10-07 '), '2026-10-07');
    for (const v of [null, undefined, 20261007, {}, '', 'yesterday', '2026/10/07']) {
      assert.equal(artChosenPieceDay(v), '');
    }
  });

  it('missing name becomes an empty string; missing day uses the kept line', () => {
    const lines = artChosenPieceCardLines({ t });
    assert.equal(lines.name, '');
    assert.equal(lines.hasCalendarDate, false);
    assert.equal(lines.dateLine, 'ART_CHOSEN_PIECE_CARD_KEPT');
  });

  it('refuses to save when not owned, sheet id blank / non-string, or no 2d context', async () => {
    let downloads = 0;
    const download = async () => {
      downloads += 1;
      return true;
    };
    assert.equal(await saveArtChosenPieceCard({ sheetId: 'a', owned: 'true', createCanvas: () => canvas(), download, t }), false);
    assert.equal(await saveArtChosenPieceCard({ sheetId: '   ', owned: true, createCanvas: () => canvas(), download, t }), false);
    assert.equal(await saveArtChosenPieceCard({ sheetId: 7, owned: true, createCanvas: () => canvas(), download, t }), false);
    assert.equal(await saveArtChosenPieceCard({ sheetId: 'a', owned: true, createCanvas: () => canvas(false), download, t }), false);
    assert.equal(downloads, 0);
  });

  it('reports false (never rejects) when download throws or returns false', async () => {
    assert.equal(
      await saveArtChosenPieceCard({
        sheetId: 'a',
        owned: true,
        createCanvas: () => canvas(),
        download: async () => {
          throw new Error('disk');
        },
        t
      }),
      false
    );
    assert.equal(
      await saveArtChosenPieceCard({
        sheetId: ' a ',
        owned: true,
        createCanvas: () => canvas(),
        download: async (_c, name) => {
          assert.equal(name, 'focus-tiger-art-piece-a.png');
          return false;
        },
        t
      }),
      false
    );
  });

  it('image loader resolves null without src or Image ctor, and when the ctor throws', async () => {
    assert.equal(await loadArtChosenPieceImage('', { Image: class {} }), null);
    assert.equal(await loadArtChosenPieceImage('x.png', { Image: null }), null);
    assert.equal(
      await loadArtChosenPieceImage('x.png', {
        Image: class {
          constructor() {
            throw new Error('blocked');
          }
        }
      }),
      null
    );
  });

  it('a stalled image resolves null after the timeout and clears its timer; late events are ignored', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      let img;
      class Stall {
        constructor() {
          img = this;
        }
        set src(_v) {}
      }
      const before = pendingTimeouts();
      const p = loadArtChosenPieceImage('stall.png', { Image: Stall });
      mock.timers.tick(IMAGE_LOAD_TIMEOUT_MS);
      assert.equal(await p, null);
      assert.equal(pendingTimeouts(), before);
      assert.doesNotThrow(() => img.onload());
      assert.doesNotThrow(() => img.onerror());
    } finally {
      mock.timers.reset();
    }
  });

  it('a successful image load clears the timeout timer', async () => {
    class Ok {
      set src(_v) {
        queueMicrotask(() => this.onload());
      }
    }
    const before = pendingTimeouts();
    const img = await loadArtChosenPieceImage('ok.png', { Image: Ok });
    assert.ok(img instanceof Ok);
    assert.equal(pendingTimeouts(), before);
  });

  it('an image error still exports the card without art', async () => {
    class Bad {
      set src(_v) {
        queueMicrotask(() => this.onerror());
      }
    }
    let drew = false;
    const c = canvas();
    const orig = c.getContext;
    c.getContext = () => ({ ...orig(), drawImage() { drew = true; } });
    const ok = await saveArtChosenPieceCard({
      sheetId: 'a',
      owned: true,
      previewSrc: 'bad.png',
      Image: Bad,
      createCanvas: () => c,
      download: async () => true,
      t
    });
    assert.equal(ok, true);
    assert.equal(drew, false);
  });
});
