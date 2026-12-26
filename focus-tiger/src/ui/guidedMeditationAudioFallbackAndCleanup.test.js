/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * GuidedMeditationUI exit / lesson-switch cleanup and music-failure fallback.
 * Fake DOM harness reused from focusCircleMeditationLibraryPanelsEdgeGuard.test.js.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { installDom, restoreDom } from './focusCircleMeditationLibraryPanelsEdgeGuard.test.js';
import { GuidedMeditationUI } from './GuidedMeditationUI.js';

const mountOf = (doc) => {
  const m = doc.createElement('div');
  doc.body.appendChild(m);
  return m;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function harness(doc, opts = {}) {
  const calls = { music: 0, release: 0, practice: 0 };
  const g = new GuidedMeditationUI(mountOf(doc), {
    shouldOfferMusic: () => opts.offerMusic !== false,
    onRequestMusic: async () => {
      calls.music += 1;
      if (opts.rejectMusic) {
        throw new Error('NotAllowedError: play() failed because the user did not interact');
      }
      return opts.musicResult ?? true;
    },
    onReleaseEphemeralMusic: () => {
      calls.release += 1;
    },
    onPracticeDay: () => {
      calls.practice += 1;
    }
  });
  return { g, calls };
}

function visibleText(root) {
  return [root.textContent, ...[...root.descendants()].map((n) => n.textContent)].join(' ');
}

const RAW_ERROR = /NotAllowedError|DOMException|MEDIA_ERR|HTTP|\b[45]\d\d\b|Error:|failed because/;

test('GuidedMeditationUI: rejecting music request still opens the lesson quietly', async () => {
  const doc = installDom();
  const { g, calls } = harness(doc, { rejectMusic: true });
  try {
    g.open();
    g.listEl.children[0].click();
    assert.equal(g.prestartEl.hidden, false);
    await g._confirmLessonWithMusic();
    assert.equal(calls.music, 1);
    assert.equal(g.playerEl.hidden, false, 'lesson opens without music');
    assert.ok(g._engine);
    assert.equal(g._ephemeralMusicStarted, false);
    assert.equal(g._musicConfirmPending, false, 'confirm lock released');
    assert.doesNotMatch(visibleText(g.root), RAW_ERROR);
    g.close();
    assert.equal(calls.release, 0, 'nothing to release when music never started');
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('GuidedMeditationUI: music start resolving false opens the lesson and is not released later', async () => {
  const doc = installDom();
  const { g, calls } = harness(doc, { musicResult: false });
  try {
    g.open();
    g.listEl.children[0].click();
    await g._confirmLessonWithMusic();
    assert.equal(g.playerEl.hidden, false);
    assert.equal(g._ephemeralMusicStarted, false);
    g.close();
    assert.equal(calls.release, 0);
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('GuidedMeditationUI: close mid-lesson stops engine, releases music once, late callbacks do not repaint', async () => {
  const doc = installDom();
  const { g, calls } = harness(doc);
  try {
    g.open();
    g.listEl.children[0].click();
    await g._confirmLessonWithMusic();
    assert.equal(g._ephemeralMusicStarted, true);
    const engine = g._engine;
    assert.ok(engine);
    g.close();
    assert.equal(g._engine, null);
    assert.equal(engine.getSnapshot().phase, 'aborted');
    assert.equal(calls.release, 1);
    const sentenceAfterClose = g.sentenceEl.textContent;
    // Late callbacks from the aborted engine are ignored.
    engine.resume();
    engine.skip(1);
    await sleep(5);
    assert.equal(g.sentenceEl.textContent, sentenceAfterClose);
    assert.equal(g._engine, null);
    g.close();
    assert.equal(calls.release, 1, 'second close is idempotent');
  } finally {
    g.destroy();
    restoreDom();
  }
  assert.equal(calls.release, 1, 'destroy after close does not double-release');
});

test('GuidedMeditationUI: Back / End return to the list, stop the engine and release music', async () => {
  const doc = installDom();
  const { g, calls } = harness(doc);
  try {
    g.open();
    g.listEl.children[0].click();
    await g._confirmLessonWithMusic();
    let engine = g._engine;
    g.backBtn.click();
    assert.equal(engine.getSnapshot().phase, 'aborted');
    assert.equal(g._engine, null);
    assert.equal(g.listEl.hidden, false);
    assert.equal(calls.release, 1);

    g.listEl.children[0].click();
    await g._confirmLessonWithMusic();
    engine = g._engine;
    assert.ok(engine);
    g.endBtn.click();
    assert.equal(engine.getSnapshot().phase, 'aborted');
    assert.equal(g._engine, null);
    assert.equal(g.listEl.hidden, false);
    assert.equal(calls.release, 2);
    g.close();
    assert.equal(calls.release, 2);
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('GuidedMeditationUI: switching lessons aborts the previous engine', async () => {
  const doc = installDom();
  const { g } = harness(doc, { offerMusic: false });
  try {
    g.open();
    assert.ok(g.listEl.children.length >= 2, 'needs two lessons');
    g.listEl.children[0].click();
    const first = g._engine;
    assert.ok(first);
    g._openLesson(g.listEl.children[1].dataset.lessonId);
    const second = g._engine;
    assert.notEqual(second, first);
    assert.equal(first.getSnapshot().phase, 'aborted');
    assert.notEqual(second.getSnapshot().phase, 'aborted');
    g.close();
    assert.equal(second.getSnapshot().phase, 'aborted');
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('GuidedMeditationUI: destroy mid-lesson stops the engine and releases music', async () => {
  const doc = installDom();
  const { g, calls } = harness(doc);
  let engine;
  try {
    g.open();
    g.listEl.children[0].click();
    await g._confirmLessonWithMusic();
    engine = g._engine;
  } finally {
    g.destroy();
    restoreDom();
  }
  assert.equal(engine.getSnapshot().phase, 'aborted');
  assert.equal(calls.release, 1);
  assert.equal(g.root.parentNode, null);
});

test('GuidedMeditationUI: hidden document pauses the running lesson', async () => {
  const doc = installDom();
  const { g } = harness(doc, { offerMusic: false });
  try {
    g.open();
    g.listEl.children[0].click();
    assert.equal(g._engine.getSnapshot().phase, 'speaking');
    doc.hidden = true;
    g._onVisibility();
    assert.equal(g._engine.getSnapshot().phase, 'paused');
    g.close();
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('GuidedMeditationUI: status copy is always a localized key, never raw error text', async () => {
  const doc = installDom();
  const { g } = harness(doc, { offerMusic: false });
  try {
    g.open();
    g.listEl.children[0].click();
    const allowed = new Set(['speaking', 'silence', 'paused', 'web-text', 'incomplete', 'credited']);
    assert.ok(allowed.has(g.statusEl.dataset.state));
    assert.doesNotMatch(visibleText(g.root), RAW_ERROR);
    g.close();
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('Guided Meditation product UI does not wire the unused desktop media resolver', () => {
  const ui = fs.readFileSync(new URL('./GuidedMeditationUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /guidedMeditationDesktopMedia|resolveGuidedMeditationMediaSrc/);
  assert.doesNotMatch(ui, /createElement\(['"](audio|video)['"]\)|new Audio\(/);
});
