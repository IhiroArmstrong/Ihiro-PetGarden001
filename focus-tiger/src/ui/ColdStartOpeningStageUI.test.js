/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import {
  COLD_START_OPENING_BEATS,
  COLD_START_OPENING_BRAND_LINE,
  COLD_START_OPENING_SLOGAN_PARTS,
  DEFAULT_COLD_START_OPENING_SEQUENCE,
  createSpriteOpeningMediaAdapter
} from '../core/coldStartOpeningStageConfig.js';
import {
  COLD_START_OPENING_BODY_CLASS,
  COLD_START_OPENING_STAGE_ID,
  ColdStartOpeningStageUI
} from './ColdStartOpeningStageUI.js';
import {
  hasSeenColdStartGoalCard,
  shouldOfferColdStartGoalCard
} from '../core/coldStartGoalGate.js';
import { dispatchOverlayEscape } from '../core/overlayEscapeStack.js';

const here = dirname(fileURLToPath(import.meta.url));

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    map: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v))
  };
}

function createFakeClock() {
  let now = 0;
  let nextId = 1;
  /** @type {Map<number, { at: number, fn: () => void }>} */
  const timers = new Map();
  return {
    now: () => now,
    setTimeout(fn, ms = 0) {
      const id = nextId++;
      timers.set(id, { at: now + Math.max(0, Number(ms) || 0), fn });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    advance(ms) {
      const target = now + ms;
      while (true) {
        let earliestId = null;
        let earliestAt = Infinity;
        for (const [id, entry] of timers.entries()) {
          if (entry.at <= target && entry.at < earliestAt) {
            earliestAt = entry.at;
            earliestId = id;
          }
        }
        if (earliestId == null) break;
        const entry = timers.get(earliestId);
        timers.delete(earliestId);
        now = entry.at;
        entry.fn();
      }
      now = target;
    },
    pendingCount: () => timers.size
  };
}

function fakeSpeech() {
  const calls = [];
  return {
    calls,
    start() {
      calls.push('start');
    },
    stop() {
      calls.push('stop');
    }
  };
}

function fakeAdapter() {
  const log = [];
  return {
    log,
    preload(seq) {
      log.push({ op: 'preload', id: seq?.id });
    },
    playBeat(beatId, cfg) {
      log.push({ op: 'playBeat', beatId, cfg });
      return { started: true, sequence: beatId };
    },
    returnToIdle() {
      log.push({ op: 'returnToIdle' });
    },
    stop() {
      log.push({ op: 'stop' });
    }
  };
}

describe('coldStartOpeningStageConfig & sprite media adapter', () => {
  it('preserves exact English brand line with trailing period and two-part slogan split', () => {
    assert.equal(
      COLD_START_OPENING_BRAND_LINE,
      'What Makes Us Human Is Still Within Us.'
    );
    assert.deepEqual(COLD_START_OPENING_SLOGAN_PARTS, [
      'What Makes Us Human',
      'Is Still Within Us.'
    ]);
    assert.equal(
      COLD_START_OPENING_SLOGAN_PARTS.join(' '),
      COLD_START_OPENING_BRAND_LINE
    );
    assert.equal(
      DEFAULT_COLD_START_OPENING_SEQUENCE.beats.wake.primarySequence,
      'starlightDormantWake'
    );
    assert.equal(
      DEFAULT_COLD_START_OPENING_SEQUENCE.beats.wake.fallbackSequence,
      'dormantWake'
    );
    assert.deepEqual(
      DEFAULT_COLD_START_OPENING_SEQUENCE.beats.bow.steps.map((s) => s.sequence),
      ['lotusChestHalo', 'haloSmileBreathBow']
    );
  });

  it('plays starlightDormantWake when available and falls back to dormantWake when absent', () => {
    const played = [];
    const emotionController = {
      _leaveIdleBaseline() {},
      _use2DMainline() {},
      playEmotion(k) {
        played.push(`emotion:${k}`);
      },
      spritePlayer: {
        manifest: { dormantWake: {}, lotusChestHalo: {}, haloSmileBreathBow: {} },
        play(name) {
          played.push(`seq:${name}`);
          return Boolean(this.manifest[name]);
        }
      }
    };
    const adapter = createSpriteOpeningMediaAdapter(emotionController);
    const res = adapter.playBeat(
      COLD_START_OPENING_BEATS.WAKE,
      DEFAULT_COLD_START_OPENING_SEQUENCE.beats.wake
    );
    assert.equal(res.started, true);
    assert.equal(res.sequence, 'dormantWake');
    assert.equal(res.usedFallback, true);
    assert.deepEqual(played, ['seq:dormantWake']);

    adapter.returnToIdle();
    assert.deepEqual(played, ['seq:dormantWake', 'emotion:idle']);
  });

  it('chains lotusChestHalo -> haloSmileBreathBow in Beat 3 via onComplete and timer guard', () => {
    const clock = createFakeClock();
    const played = [];
    /** @type {((name: string) => void) | null} */
    let onFirstComplete = null;
    const emotionController = {
      _leaveIdleBaseline() {},
      _use2DMainline() {},
      playEmotion() {},
      spritePlayer: {
        manifest: { lotusChestHalo: {}, haloSmileBreathBow: {} },
        play(name, opts = {}) {
          played.push(name);
          if (name === 'lotusChestHalo') onFirstComplete = opts.onComplete ?? null;
          return true;
        }
      }
    };
    const adapter = createSpriteOpeningMediaAdapter(emotionController, {
      setTimeout: clock.setTimeout,
      clearTimeout: clock.clearTimeout
    });
    adapter.playBeat(
      COLD_START_OPENING_BEATS.BOW,
      DEFAULT_COLD_START_OPENING_SEQUENCE.beats.bow
    );
    assert.deepEqual(played, ['lotusChestHalo']);
    onFirstComplete?.('lotusChestHalo');
    assert.deepEqual(played, ['lotusChestHalo', 'haloSmileBreathBow']);
    // Advancing past the guard timer must not double-play the second step.
    clock.advance(2000);
    assert.deepEqual(played, ['lotusChestHalo', 'haloSmileBreathBow']);
  });

  it('degrades non-blockingly when emotionController / spritePlayer is missing', () => {
    const adapter = createSpriteOpeningMediaAdapter(null);
    const wakeRes = adapter.playBeat(
      COLD_START_OPENING_BEATS.WAKE,
      DEFAULT_COLD_START_OPENING_SEQUENCE.beats.wake
    );
    assert.equal(wakeRes.started, false);
    assert.equal(adapter.returnToIdle(), false);
  });
});

describe('ColdStartOpeningStageUI state machine & boundaries', () => {
  it('runs three beats in order, speaks brand line, reveals slogan in two sub-beats, leaves the orientation card unseen, and returns to idle', () => {
    const env = installDom();
    const clock = createFakeClock();
    const storage = memoryStorage();
    const speech = fakeSpeech();
    const adapter = fakeAdapter();
    const beats = [];
    const closes = [];
    let ttsListener = null;

    const ui = new ColdStartOpeningStageUI(env.doc.body, {
      storage,
      mediaAdapter: adapter,
      brandLineSpeech: speech,
      subscribeTtsLifecycle: (fn) => {
        ttsListener = fn;
        return () => {
          ttsListener = null;
        };
      },
      setTimeout: clock.setTimeout,
      clearTimeout: clock.clearTimeout,
      onBeatChange: (b) => beats.push(b),
      onClose: (info) => closes.push(info)
    });

    try {
      assert.equal(shouldOfferColdStartGoalCard(storage), true);
      ui.open();
      assert.equal(ui.isOpen(), true);
      assert.equal(env.doc.body.classList.contains(COLD_START_OPENING_BODY_CLASS), true);
      assert.equal(ui.root.id, COLD_START_OPENING_STAGE_ID);
      assert.equal(ui.getCurrentBeat(), COLD_START_OPENING_BEATS.WAKE);
      assert.equal(speech.calls.length, 0);

      // Beat 1 -> Beat 2 at 1800ms
      clock.advance(1800);
      assert.equal(ui.getCurrentBeat(), COLD_START_OPENING_BEATS.MANIFESTO);
      assert.deepEqual(speech.calls, ['start']);
      assert.equal(ui.sloganPart1El.classList.contains('is-visible'), true);
      assert.equal(ui.sloganPart2El.classList.contains('is-visible'), false);
      assert.equal(
        ui.sloganEl.textContent.replace(/\s+/g, ' ').trim(),
        'What Makes Us Human Is Still Within Us.'
      );

      // Simulate active TTS speaking past 3000ms -> Beat 3 waits until speech ends
      ttsListener?.({ type: 'speaking', utteranceId: 1 });
      clock.advance(900);
      assert.equal(ui.sloganPart2El.classList.contains('is-visible'), true);

      clock.advance(2100); // 3000ms into manifesto, still speaking
      assert.equal(ui.getCurrentBeat(), COLD_START_OPENING_BEATS.MANIFESTO);

      ttsListener?.({ type: 'done', utteranceId: 1 });
      assert.equal(ui.getCurrentBeat(), COLD_START_OPENING_BEATS.BOW);

      // Slogan fades out near end of Beat 3, then curtain finishes
      clock.advance(1900);
      assert.equal(ui.sloganEl.classList.contains('is-fading-out'), true);

      clock.advance(500);
      assert.equal(ui.isOpen(), false);
      assert.equal(env.doc.body.classList.contains(COLD_START_OPENING_BODY_CLASS), false);
      // Orientation card is still owed after the opening finishes.
      assert.equal(hasSeenColdStartGoalCard(storage), false);
      assert.equal(shouldOfferColdStartGoalCard(storage), true);
      assert.deepEqual(beats, ['wake', 'manifesto', 'bow']);
      assert.deepEqual(closes, [{ manual: false, reason: 'completed' }]);
      assert.ok(speech.calls.includes('stop'));
      assert.ok(adapter.log.some((e) => e.op === 'returnToIdle'));

      clock.advance(500);
      assert.equal(ui.root.hidden, true);
    } finally {
      ui.destroy();
      env.restore();
    }
  });

  it('Skip button, Escape key, and blank stage click immediately stop TTS and close cleanly', () => {
    for (const trigger of ['skip-button', 'escape', 'backdrop']) {
      const env = installDom();
      const clock = createFakeClock();
      const storage = memoryStorage();
      const speech = fakeSpeech();
      const adapter = fakeAdapter();
      const closes = [];
      const ui = new ColdStartOpeningStageUI(env.doc.body, {
        storage,
        mediaAdapter: adapter,
        brandLineSpeech: speech,
        subscribeTtsLifecycle: () => () => {},
        setTimeout: clock.setTimeout,
        clearTimeout: clock.clearTimeout,
        onClose: (info) => closes.push(info)
      });
      try {
        ui.open();
        clock.advance(1800); // enter manifesto so speech has started
        assert.deepEqual(speech.calls, ['start']);

        if (trigger === 'skip-button') {
          ui.skipBtn.click();
        } else if (trigger === 'escape') {
          const handled = dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
          assert.equal(handled, true);
        } else {
          ui.root.click();
        }

        assert.equal(ui.isOpen(), false);
        assert.equal(env.doc.body.classList.contains(COLD_START_OPENING_BODY_CLASS), false);
        assert.deepEqual(speech.calls, ['start', 'stop']);
        // Skip / Escape / blank click no longer mark the orientation card seen.
        assert.equal(hasSeenColdStartGoalCard(storage), false);
        assert.equal(shouldOfferColdStartGoalCard(storage), true);
        assert.deepEqual(closes, [{ manual: false, reason: trigger }]);
        assert.ok(adapter.log.some((e) => e.op === 'returnToIdle'));
      } finally {
        ui.destroy();
        env.restore();
      }
    }
  });

  it('manual replay from "?" menu does not rewrite first-run seen storage and supports replaceable sequence config', () => {
    const env = installDom();
    const clock = createFakeClock();
    const storage = memoryStorage();
    const speech = fakeSpeech();
    const customCalls = [];
    const customAdapter = {
      id: 'custom-video-adapter',
      playBeat(beatId) {
        customCalls.push(beatId);
      },
      returnToIdle() {
        customCalls.push('idle');
      },
      stop() {
        customCalls.push('stop');
      }
    };
    const customSequence = {
      ...DEFAULT_COLD_START_OPENING_SEQUENCE,
      id: 'custom-long-film-v2',
      mediaKind: 'video',
      beats: {
        wake: { ...DEFAULT_COLD_START_OPENING_SEQUENCE.beats.wake, durationMs: 400 },
        manifesto: {
          ...DEFAULT_COLD_START_OPENING_SEQUENCE.beats.manifesto,
          durationMs: 600,
          sloganPart2DelayMs: 200,
          waitForSpeechEndMaxMs: 800
        },
        bow: {
          ...DEFAULT_COLD_START_OPENING_SEQUENCE.beats.bow,
          durationMs: 400,
          sloganFadeOutLeadMs: 100
        }
      }
    };

    const ui = new ColdStartOpeningStageUI(env.doc.body, {
      storage,
      sequence: customSequence,
      mediaAdapter: customAdapter,
      brandLineSpeech: speech,
      subscribeTtsLifecycle: () => () => {},
      setTimeout: clock.setTimeout,
      clearTimeout: clock.clearTimeout
    });

    try {
      ui.open({ manual: true });
      clock.advance(2000);
      assert.equal(ui.isOpen(), false);
      assert.equal(hasSeenColdStartGoalCard(storage), false);
      assert.deepEqual(customCalls, ['wake', 'manifesto', 'bow', 'stop', 'idle']);
    } finally {
      ui.destroy();
      env.restore();
    }
  });

  it('wires "?" menu Replay opening button and tri-locale keys (en/zh/ja)', () => {
    const hintsSrc = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
    const helpCenterLocale = JSON.parse(
      readFileSync(join(here, '../locales/slices/help-center.json'), 'utf8')
    );
    assert.match(hintsSrc, /onboarding-purpose-replay-opening/);
    assert.match(hintsSrc, /HINT_APP_PURPOSE_REPLAY_OPENING_LINK/);
    assert.match(hintsSrc, /_openReplayOpeningFromPurpose/);
    assert.equal(helpCenterLocale.en.HINT_APP_PURPOSE_REPLAY_OPENING_LINK, 'Replay opening');
    assert.equal(helpCenterLocale.zh.HINT_APP_PURPOSE_REPLAY_OPENING_LINK, '重播开场');
    assert.equal(
      helpCenterLocale.ja.HINT_APP_PURPOSE_REPLAY_OPENING_LINK,
      'オープニングをもう一度見る'
    );
  });

  it('drops the wide-home body flex gap while the opening stage is active so #app fills the viewport', () => {
    const src = readFileSync(join(here, 'ColdStartOpeningStageUI.js'), 'utf8');
    // body.ft-wide-home-ctas inherits a column flex gap: 10px from .ft-wide-home-ctas,
    // which shrank #app to viewport - 10px and exposed a 10px bottom strip under night dim.
    const rule = new RegExp(
      `body\\.\\$\{COLD_START_OPENING_BODY_CLASS\}\\.ft-wide-home-ctas\\s*\\{[^}]*gap:\\s*0;[^}]*\\}`
    );
    assert.match(src, rule);
    const wideMenuSrc = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(wideMenuSrc, /classList\.toggle\('ft-wide-home-ctas'/);

    const env = installDom();
    try {
      const ui = new ColdStartOpeningStageUI(env.doc.body, {
        storage: memoryStorage(),
        mediaAdapter: fakeAdapter(),
        brandLineSpeech: fakeSpeech(),
        subscribeTtsLifecycle: () => () => {}
      });
      const style = env.doc.getElementById('cold-start-opening-stage-style');
      assert.ok(style, 'opening stage style injected');
      assert.match(
        style.textContent,
        new RegExp(`body\\.${COLD_START_OPENING_BODY_CLASS}\\.ft-wide-home-ctas`)
      );
      ui.destroy?.();
    } finally {
      env.restore();
    }
  });
});
