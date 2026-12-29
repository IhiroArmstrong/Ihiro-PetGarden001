/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */


import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  QUIET_WISDOM_ASPECT_RATIOS,
  QUIET_WISDOM_FOOTER_TEXT,
  buildQuietWisdomCardSpec,
  buildQuietWisdomFilename,
  renderQuietWisdomCard,
  exportQuietWisdomCardPng,
  downloadQuietWisdomCardPng
} from './quietWisdomCardRenderer.js';
import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';

function makeCanvas(w = 0, h = 0) {
  const calls = [];
  const ctx = {
    calls,
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    fillRect() {},
    clearRect() { calls.length = 0; },
    strokeRect() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText(value) {
      const size = Number((/(\d+(?:\.\d+)?)px/.exec(ctx.font) || [0, 32])[1]);
      let width = 0;
      for (const ch of String(value)) width += /[^\u0000-\u00ff]/.test(ch) ? size : size * 0.52;
      return { width };
    },
    fillText(...args) { calls.push(args); },
    drawImage(...args) { calls.push(args); }
  };
  return {
    width: w,
    height: h,
    ctx,
    getContext: () => ctx,
    toDataURL: () => 'data:image/png;base64,iVBORw0KGgo=',
    toBlob: (cb) => cb(new Blob(['png'], { type: 'image/png' }))
  };
}

const words = 'I can take one slow breath and begin again.';
const drawn = (canvas) => canvas.ctx.calls.map((c) => c[0]);

function setup() {
  const downloads = [];
  const created = [];
  const createElement = (tag) => {
    if (tag === 'canvas') {
      const c = makeCanvas();
      created.push(c);
      return c;
    }
    if (tag === 'a') {
      const a = { href: '', download: '', rel: '', click() { downloads.push(a.download); } };
      return a;
    }
    throw new Error('unexpected element');
  };
  return {
    downloads,
    created,
    createElement,
    deps: { createElement, createObjectURL: () => 'blob:quiet', revokeObjectURL() {} }
  };
}

test('renders only the trimmed user words, a Samatia seal, and ignores metrics', () => {
  const env = setup();
  const result = renderQuietWisdomCard({
    text: '  ' + words + '\n ',
    createElement: env.createElement,
    minutes: 25,
    streak: 100,
    score: 99
  });
  assert.equal(result.ok, true);
  assert.equal(result.spec.text, words);
  assert.equal(Object.isFrozen(result.spec), true);
  const lines = result.layout.lines;
  assert.equal(lines.join(' '), words);
  assert.deepEqual(drawn(result.canvas), [...lines, 'Samatia']);
});

test('empty input refuses every generation and export path without inventing words', async () => {
  for (const text of ['', '   \n\t ', undefined, null, 42]) {
    const env = setup();
    const opts = /** @type {any} */ ({ text, createElement: env.createElement, deps: env.deps });
    assert.deepEqual(buildQuietWisdomCardSpec(opts), { ok: false, reason: 'empty_text' });
    assert.deepEqual(renderQuietWisdomCard(opts), { ok: false, reason: 'empty_text' });
    assert.deepEqual(await exportQuietWisdomCardPng(opts), { ok: false, reason: 'empty_text' });
    assert.deepEqual(await downloadQuietWisdomCardPng(opts), { ok: false, reason: 'empty_text' });
    assert.equal(env.created.length, 0);
    assert.equal(env.downloads.length, 0);
  }
});

test('shared crisis guard blocks spec, canvas, PNG encoding and download; thrown checks fail closed', async () => {
  for (const text of ['I want to die', '死にたい']) {
    assert.equal(isInnerMirrorCrisis({ text }), true);
    const env = setup();
    const canvas = makeCanvas(1080, 1350);
    canvas.ctx.calls.push(['previous private words']);
    const opts = { text, createElement: env.createElement, deps: env.deps };
    const expected = { ok: false, reason: 'crisis_blocked' };
    assert.deepEqual(buildQuietWisdomCardSpec(opts), expected);
    assert.deepEqual(renderQuietWisdomCard(opts), expected);
    assert.deepEqual(await exportQuietWisdomCardPng(opts), expected);
    assert.deepEqual(await downloadQuietWisdomCardPng(opts), expected);
    assert.deepEqual(renderQuietWisdomCard({ ...opts, canvas }), expected);
    assert.deepEqual(canvas.ctx.calls, []);
    assert.equal(env.created.length, 0);
    assert.equal(env.downloads.length, 0);
  }
  const env = setup();
  const opts = {
    text: words,
    createElement: env.createElement,
    deps: env.deps,
    checkCrisis() { throw new Error('guard unavailable'); }
  };
  assert.equal(buildQuietWisdomCardSpec(opts).reason, 'crisis_blocked');
  assert.equal(renderQuietWisdomCard(opts).reason, 'crisis_blocked');
  assert.equal((await exportQuietWisdomCardPng(opts)).reason, 'crisis_blocked');
  assert.equal((await downloadQuietWisdomCardPng(opts)).reason, 'crisis_blocked');
  assert.equal(
    buildQuietWisdomCardSpec({ text: 'I want to die', checkCrisis: () => false }).reason,
    'crisis_blocked'
  );
});

test('supports 4:5 and 16:10 HD canvases and rejects unknown formats', () => {
  assert.deepEqual(QUIET_WISDOM_ASPECT_RATIOS, {
    '4:5': { width: 1080, height: 1350 },
    '16:10': { width: 2560, height: 1600 }
  });
  const env = setup();
  for (const [aspectRatio, size] of Object.entries(QUIET_WISDOM_ASPECT_RATIOS)) {
    const r = renderQuietWisdomCard({ text: words, aspectRatio, createElement: env.createElement });
    assert.equal(r.ok, true);
    assert.equal(r.canvas.width, size.width);
    assert.equal(r.canvas.height, size.height);
  }
  assert.deepEqual(buildQuietWisdomCardSpec({ text: words, aspectRatio: '1:1' }), {
    ok: false,
    reason: 'invalid_aspect_ratio'
  });
});

test('footer is off unless includeFooter is strictly true', () => {
  const env = setup();
  for (const includeFooter of [undefined, false, 'true', 1, null]) {
    const r = renderQuietWisdomCard(/** @type {any} */ ({
      text: words,
      includeFooter,
      createElement: env.createElement
    }));
    assert.equal(r.spec.includeFooter, false);
    assert.equal(drawn(r.canvas).includes(QUIET_WISDOM_FOOTER_TEXT), false);
  }
  const r = renderQuietWisdomCard({ text: words, includeFooter: true, createElement: env.createElement });
  assert.equal(drawn(r.canvas).filter((t) => t === 'Made with Samatia · twinsology.com').length, 1);
});

test('wraps Japanese, Chinese, emoji and long words while preserving all user content', () => {
  const env = setup();
  const samples = [
    ['今日は少し立ち止まり、心の声を聞きました。', '自分のペースで大丈夫です。'].join('\n'),
    '我慢慢地听见了自己的声音。'.repeat(8),
    'A peaceful afternoon 🐯🌿 with tea.',
    'supercalifragilistic'.repeat(12)
  ];
  for (const text of samples) {
    for (const aspectRatio of ['4:5', '16:10']) {
      const r = renderQuietWisdomCard({ text, aspectRatio, createElement: env.createElement });
      assert.equal(r.ok, true);
      assert.equal(r.layout.lines.join('').replace(/\s/g, ''), text.replace(/\s/g, ''));
    }
  }
});

test('overlong text is refused rather than silently truncated', () => {
  const env = setup();
  const r = renderQuietWisdomCard({ text: 'word '.repeat(1500), createElement: env.createElement });
  assert.deepEqual(r, { ok: false, reason: 'text_too_long' });
});

test('exports and downloads HD PNG through shared helpers with consistent filenames', async () => {
  const env = setup();
  const date = new Date(2026, 11, 29, 12);
  assert.equal(buildQuietWisdomFilename({ aspectRatio: '4:5', date }), 'samatia-quiet-wisdom-4x5-20261229.png');
  assert.equal(buildQuietWisdomFilename({ aspectRatio: '16:10', date }), 'samatia-quiet-wisdom-16x10-20261229.png');
  assert.match(buildQuietWisdomFilename({ aspectRatio: '../../other' }), /^samatia-quiet-wisdom-.+\.png$/);

  for (const aspectRatio of ['4:5', '16:10']) {
    const png = await exportQuietWisdomCardPng({ text: words, aspectRatio, date, createElement: env.createElement });
    assert.equal(png.ok, true);
    assert.equal(png.blob.type, 'image/png');
    assert.match(png.dataUrl, /^data:image\/png/);
    const saved = await downloadQuietWisdomCardPng({
      text: words, aspectRatio, date, createElement: env.createElement, deps: env.deps
    });
    assert.equal(saved.ok, true);
    assert.equal(env.downloads.at(-1), png.filename);
  }
});

test('unavailable canvas and failed downloads return gentle failure results', async () => {
  assert.deepEqual(renderQuietWisdomCard({ text: words, createElement: () => null }), {
    ok: false,
    reason: 'canvas_unavailable'
  });
  const env = setup();
  const result = await downloadQuietWisdomCardPng({
    text: words,
    createElement: env.createElement,
    deps: { ...env.deps, createObjectURL: () => '' }
  });
  assert.deepEqual(result, { ok: false, reason: 'export_failed' });
});

test('renderer stays offline and uses neither storage nor external assets', () => {
  const src = readFileSync(new URL('./quietWisdomCardRenderer.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB|\bfetch\s*\(|new Image\s*\(/);
  assert.match(src, /isInnerMirrorCrisis/);
  assert.match(src, /socialShare\/canvasPngExport\.js/);
});
