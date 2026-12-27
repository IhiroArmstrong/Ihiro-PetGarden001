/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T129 · Thought Drop physical release ("Let it go" / 「直接放下」 / 「手放す」)
// + T28 P2-1 "Leave this line" bottom clipping.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeDom, installDom } from './coldStartLegacyBackupDom.helper.mjs';
import {
  ThoughtDropPhysicalRelease,
  canReleaseThoughtDropText,
  playThoughtDropReleaseSound,
  prefersReducedMotion,
  readThoughtDropReleaseVolume,
  THOUGHT_DROP_RELEASE_MS,
  THOUGHT_DROP_RELEASE_STAGE_TESTID
} from './thoughtDropPhysicalRelease.js';
import { ConfideToYinUI } from './ConfideToYinUI.js';
import { setLocale, t } from '../locales/i18n.js';
import { SESSION_CUE_PREF_STORAGE_KEY } from '../audio/sessionCuePreference.js';

const here = dirname(fileURLToPath(import.meta.url));
const confideSrc = readFileSync(join(here, 'ConfideToYinUI.js'), 'utf8');
const releaseSrc = readFileSync(join(here, 'thoughtDropPhysicalRelease.js'), 'utf8');
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/t129-thought-drop-physical-release.json'), 'utf8')
);

function fakeTimers() {
  const timers = [];
  return {
    timers,
    setTimeoutFn(fn, ms) {
      timers.push({ fn, ms, cleared: false });
      return timers.length;
    },
    clearTimeoutFn(id) {
      if (timers[id - 1]) timers[id - 1].cleared = true;
    },
    flush() {
      for (const tm of timers.splice(0)) if (!tm.cleared) tm.fn();
    }
  };
}

function setupStage({ reduced = false, sound } = {}) {
  const doc = makeDom();
  installDom(doc);
  const body = doc.createElement('div');
  const user = doc.createElement('p');
  body.append(user);
  doc.body.appendChild(body);
  const timers = fakeTimers();
  const calls = [];
  const ctl = new ThoughtDropPhysicalRelease({
    doc,
    stageParent: body,
    insertBefore: user,
    reducedMotion: () => reduced,
    playSound:
      sound ||
      ((o) => {
        calls.push(o);
        return { played: true, stop: () => calls.push('stop') };
      }),
    setTimeoutFn: timers.setTimeoutFn,
    clearTimeoutFn: timers.clearTimeoutFn
  });
  const stages = () => body.querySelectorAll('[data-testid="' + THOUGHT_DROP_RELEASE_STAGE_TESTID + '"]');
  return { doc, body, user, ctl, timers, calls, stages };
}

describe('T129 thought drop physical release module', () => {
  it('empty / whitespace text cannot be released', () => {
    assert.equal(canReleaseThoughtDropText(''), false);
    assert.equal(canReleaseThoughtDropText('   \n '), false);
    assert.equal(canReleaseThoughtDropText(null), false);
    assert.equal(canReleaseThoughtDropText('a thought'), true);
    const s = setupStage();
    assert.equal(s.ctl.release('   '), false);
    assert.equal(s.stages().length, 0);
    assert.equal(s.calls.length, 0);
  });

  it('non-empty release shows the text in an ephemeral stage with mist ripples and a Yin nod, then clears it', () => {
    setLocale('en', { persist: false });
    const s = setupStage();
    assert.equal(s.ctl.release('too many tabs open'), true);
    assert.equal(s.stages().length, 1);
    const stage = s.stages()[0];
    assert.equal(stage.dataset.motion, 'full');
    assert.equal(stage.querySelector('.thought-drop-release__text').textContent, 'too many tabs open');
    assert.equal(stage.querySelectorAll('.thought-drop-release__ripple').length, 2);
    assert.equal(stage.querySelector('[data-nod="yin"]').textContent, 'Yin nods softly');
    assert.equal(s.body.children[0], stage, 'stage sits where the reply would');
    assert.equal(s.calls.length, 1, 'plays the soft sound once');
    assert.ok(s.timers.timers[0].ms >= THOUGHT_DROP_RELEASE_MS && s.timers.timers[0].ms <= THOUGHT_DROP_RELEASE_MS + 100);
    s.timers.flush();
    assert.equal(s.stages().length, 0, 'no trace remains after ~1s');
    assert.ok(s.calls.includes('stop'));
  });

  it('prefers-reduced-motion degrades to a soft fade with no ripples', () => {
    const s = setupStage({ reduced: true });
    s.ctl.release('let this go');
    const stage = s.stages()[0];
    assert.equal(stage.dataset.motion, 'reduced');
    assert.ok(stage.classList.contains('is-reduced'));
    assert.equal(stage.querySelectorAll('.thought-drop-release__ripple').length, 0);
    assert.match(releaseSrc, /\.thought-drop-release\.is-reduced \.thought-drop-release__text \{\s*animation: thought-drop-release-fade/);
    assert.equal(prefersReducedMotion({ matchMedia: () => ({ matches: true }) }), true);
    assert.equal(prefersReducedMotion({}), false);
    assert.equal(prefersReducedMotion(null), false);
  });

  it('a new release or cancel removes the previous stage, timer and audio', () => {
    const s = setupStage();
    s.ctl.release('first');
    s.ctl.release('second');
    assert.equal(s.stages().length, 1);
    assert.equal(s.stages()[0].querySelector('.thought-drop-release__text').textContent, 'second');
    assert.equal(s.timers.timers[0].cleared, true);
    s.ctl.cancel();
    assert.equal(s.stages().length, 0);
    s.timers.flush();
    assert.equal(s.stages().length, 0);
  });

  it('audio respects the Chimes volume guardrail and fails silently without AudioContext', () => {
    const store = (vol) => ({
      getItem: (k) =>
        k === SESSION_CUE_PREF_STORAGE_KEY ? JSON.stringify({ cueVolume: vol }) : null
    });
    assert.equal(readThoughtDropReleaseVolume(store(0)), 0);
    assert.equal(readThoughtDropReleaseVolume(store(0.4)), 0.4);
    let constructed = 0;
    class FakeCtx {
      constructor() {
        constructed += 1;
      }
    }
    assert.equal(
      playThoughtDropReleaseSound({ volume: 0, AudioContextCtor: FakeCtx }).played,
      false
    );
    assert.equal(constructed, 0, 'muted: never creates an AudioContext');
    const none = playThoughtDropReleaseSound({ volume: 0.3, AudioContextCtor: null });
    assert.equal(none.played, false);
    assert.equal(none.reason, 'unavailable');
    class Throwing {
      constructor() {
        throw new Error('no audio');
      }
    }
    assert.equal(playThoughtDropReleaseSound({ volume: 0.3, AudioContextCtor: Throwing }).played, false);
  });

  it('audio synthesises a ~1s soft brush when Web Audio exists and can be stopped', () => {
    const started = [];
    const stopped = [];
    let closed = 0;
    const param = () => ({
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {}
    });
    class Ctx {
      constructor() {
        this.currentTime = 0;
        this.sampleRate = 8000;
        this.destination = {};
      }
      createBuffer(ch, frames) {
        return { getChannelData: () => new Float32Array(frames) };
      }
      createBufferSource() {
        return {
          connect() {},
          start: () => started.push('noise'),
          stop: () => stopped.push('noise')
        };
      }
      createBiquadFilter() {
        return { frequency: param(), Q: {}, connect() {} };
      }
      createGain() {
        return { gain: param(), connect() {} };
      }
      createOscillator() {
        return {
          frequency: param(),
          connect() {},
          start: () => started.push('osc'),
          stop: () => stopped.push('osc')
        };
      }
      close() {
        closed += 1;
      }
    }
    const r = playThoughtDropReleaseSound({ volume: 0.25, AudioContextCtor: Ctx });
    assert.equal(r.played, true);
    assert.deepEqual(started, ['noise', 'osc']);
    r.stop();
    r.stop();
    assert.equal(closed, 1);
  });

  it('module never writes storage, calls fetch, or touches confide routing', () => {
    assert.doesNotMatch(releaseSrc, /setItem|fetch\(|resolveConfideReply|localStorage\.set/);
  });
});

describe('T129 locale slice EN / ZH / JA', () => {
  it('ships the three labels and keeps English secular', () => {
    assert.equal(slice.en.THOUGHT_DROP_RELEASE_LET_IT_GO, 'Let it go');
    assert.equal(slice.zh.THOUGHT_DROP_RELEASE_LET_IT_GO, '直接放下');
    assert.equal(slice.ja.THOUGHT_DROP_RELEASE_LET_IT_GO, '手放す');
    for (const loc of ['en', 'zh', 'ja']) {
      assert.ok(slice[loc].THOUGHT_DROP_RELEASE_YIN_NOD);
    }
    assert.doesNotMatch(Object.values(slice.en).join(' '), /zen|buddh|temple|monk|pray|sacred|spirit|karma|dharma/i);
  });

  it('resolves through the merged locale table', () => {
    for (const [loc, label] of [
      ['en', 'Let it go'],
      ['ja', '手放す']
    ]) {
      setLocale(loc, { persist: false });
      assert.equal(t('THOUGHT_DROP_RELEASE_LET_IT_GO'), label);
    }
    setLocale('en', { persist: false });
  });
});

describe('T129 ConfideToYinUI wiring (source guards)', () => {
  it('adds the Let it go button beside Send without changing the Send path', () => {
    assert.match(confideSrc, /this\.actionEnd\.append\(this\.sendBtn, this\.closeBtn\);/);
    assert.match(confideSrc, /this\.actionEnd\.append\(this\.letItGoBtn\);/);
    assert.match(confideSrc, /this\.sendBtn\.addEventListener\('click', \(\) => this\._onSend\(\)\);/);
    assert.match(confideSrc, /const hit = resolveConfideReply\(/);
  });

  it('release handler clears the textarea and never submits or persists', () => {
    const start = confideSrc.indexOf('  _onThoughtDropLetItGo() {');
    assert.ok(start > 0);
    const body = confideSrc.slice(start, confideSrc.indexOf('\n  }\n', start));
    assert.match(body, /this\.inputEl\.value = '';/);
    assert.match(body, /this\._thoughtDropRelease\?\.release\(text\);/);
    assert.doesNotMatch(body, /_onSend|resolveConfideReply|setItem|fetch|generate|handlers\./);
  });

  it('open / close / destroy cancel any running release', () => {
    const count = confideSrc.split('this._thoughtDropRelease?.cancel();').length - 1;
    assert.ok(count >= 3, 'cancel on open, close and destroy');
  });
});

describe('T28 P2-1 Leave this line bottom clipping', () => {
  function fakeUi({ bodyBottom = 700, btnBottom = 720, btnHidden = false, wrapHidden = false } = {}) {
    const ui = Object.create(ConfideToYinUI.prototype);
    ui._open = true;
    ui.bodyEl = {
      scrollTop: 0,
      getBoundingClientRect: () => ({ top: 120, bottom: bodyBottom })
    };
    ui.innerMirrorWrap = { hidden: wrapHidden };
    ui.innerMirrorLeaveBtn = {
      hidden: btnHidden,
      getBoundingClientRect: () => ({ top: btnBottom - 36, bottom: btnBottom })
    };
    return ui;
  }
  function withSyncRaf(fn) {
    const prev = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (cb) => {
      cb();
      return 0;
    };
    try {
      fn();
    } finally {
      globalThis.requestAnimationFrame = prev;
    }
  }

  it('scrolls the body so a partially clipped Leave button is fully visible with a gap', () => {
    withSyncRaf(() => {
      const ui = fakeUi({ bodyBottom: 700, btnBottom: 720 });
      ui._scrollInnerMirrorLeaveIntoView();
      assert.equal(ui.bodyEl.scrollTop, 28);
    });
  });

  it('does not scroll when the Leave button is already fully inside the body', () => {
    withSyncRaf(() => {
      const ui = fakeUi({ bodyBottom: 700, btnBottom: 650 });
      ui._scrollInnerMirrorLeaveIntoView();
      assert.equal(ui.bodyEl.scrollTop, 0);
    });
  });

  it('does nothing when Inner Mirror actions or Leave are hidden', () => {
    withSyncRaf(() => {
      const a = fakeUi({ wrapHidden: true });
      a._scrollInnerMirrorLeaveIntoView();
      assert.equal(a.bodyEl.scrollTop, 0);
      const b = fakeUi({ btnHidden: true });
      b._scrollInnerMirrorLeaveIntoView();
      assert.equal(b.bodyEl.scrollTop, 0);
    });
  });

  it('runs after a reply shows Inner Mirror, after trial opt-in click, and when the download banner appears', () => {
    const sync = confideSrc.slice(confideSrc.indexOf('  _syncInnerMirrorAfterReply('));
    assert.match(sync.slice(0, sync.indexOf('\n  }\n')), /this\._scrollInnerMirrorLeaveIntoView\(\);/);
    assert.match(confideSrc, /this\._freeLocalAiTrialSlot\.addEventListener\?\.\('click'/);
    assert.match(confideSrc, /if \(!slot\.hidden\) this\._scrollInnerMirrorLeaveIntoView\(\);/);
  });

  it('keeps the body scrollable with the footer in flow', () => {
    assert.match(
      confideSrc,
      /\.confide-to-yin__body\s*\{[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/
    );
    assert.match(confideSrc, /\.confide-to-yin__actions\s*\{[^}]*flex:\s*0 0 auto;/);
  });
});
