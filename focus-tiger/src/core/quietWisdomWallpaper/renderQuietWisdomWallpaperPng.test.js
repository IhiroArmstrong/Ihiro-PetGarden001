/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

import {
  renderQuietWisdomWallpaperPng,
  resolveQuietWisdomWallpaperSize,
  sanitizeQuietWisdomWallpaperPng,
  wrapQuietWisdomWallpaperText,
  QUIET_WISDOM_WALLPAPER_MAX_BYTES,
  QUIET_WISDOM_WALLPAPER_MIN_WIDTH,
  QUIET_WISDOM_WALLPAPER_MAX_WIDTH
} from './renderQuietWisdomWallpaperPng.js';

const SOURCE_PATH = fileURLToPath(new URL('./renderQuietWisdomWallpaperPng.js', import.meta.url));
const SOURCE = fs.readFileSync(SOURCE_PATH, 'utf8');

// --- tiny real PNG encoder (RGBA, no metadata) -------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePng(width, height, rgba, extraChunks = []) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    ...extraChunks,
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function listChunks(bytes) {
  const buf = Buffer.from(bytes);
  const types = [];
  let offset = 8;
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    types.push(buf.toString('latin1', offset + 4, offset + 8));
    offset += 12 + length;
  }
  return types;
}

// --- fake canvas -------------------------------------------------------------

function parseColor(style) {
  if (typeof style !== 'string') return [0, 0, 0, 255];
  let m = /^#([0-9a-f]{6})$/i.exec(style);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  }
  m = /^rgba?\(([^)]+)\)$/.exec(style);
  if (m) {
    const parts = m[1].split(',').map((s) => Number(s.trim()));
    return [parts[0], parts[1], parts[2], Math.round((parts[3] ?? 1) * 255)];
  }
  return [0, 0, 0, 255];
}

function makeFakeCanvasFactory(options = {}) {
  const record = { canvases: [], texts: [], rects: [], strokes: [] };
  const factory = (width, height) => {
    const canvas = { width, height };
    const pixels = Buffer.alloc(width * height * 4);
    const ctx = {
      font: '',
      fillStyle: '#000000',
      strokeStyle: '#000000',
      lineWidth: 1,
      textAlign: 'start',
      textBaseline: 'alphabetic',
      fillRect(x, y, w, h) {
        record.rects.push({ x, y, w, h, style: ctx.fillStyle });
        const [r, g, b, a] = parseColor(ctx.fillStyle);
        const x0 = Math.max(0, Math.floor(x));
        const y0 = Math.max(0, Math.floor(y));
        const x1 = Math.min(canvas.width, Math.ceil(x + w));
        const y1 = Math.min(canvas.height, Math.ceil(y + h));
        for (let py = y0; py < y1; py += 1) {
          for (let px = x0; px < x1; px += 1) {
            const i = (py * canvas.width + px) * 4;
            const alpha = a / 255;
            pixels[i] = Math.round(r * alpha + pixels[i] * (1 - alpha));
            pixels[i + 1] = Math.round(g * alpha + pixels[i + 1] * (1 - alpha));
            pixels[i + 2] = Math.round(b * alpha + pixels[i + 2] * (1 - alpha));
            pixels[i + 3] = 255;
          }
        }
      },
      strokeRect(x, y, w, h) {
        record.strokes.push({ x, y, w, h });
      },
      fillText(text, x, y, maxWidth) {
        record.texts.push({ text, x, y, maxWidth, font: ctx.font, style: ctx.fillStyle, align: ctx.textAlign });
      },
      measureText(text) {
        const size = Number(/(\d+(?:\.\d+)?)px/.exec(ctx.font) || [0, 32])[1];
        let w = 0;
        for (const ch of Array.from(text)) {
          w += /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef]/u.test(ch)
            ? size
            : size * 0.52;
        }
        return { width: w };
      },
      createLinearGradient() {
        return { addColorStop() {} };
      },
      createRadialGradient() {
        return { addColorStop() {} };
      },
      save() {},
      restore() {},
      beginPath() {},
      roundRect() {},
      fill() {}
    };
    canvas.getContext = () => (options.noContext ? null : ctx);
    if (!options.noDataUrl) {
      canvas.toDataURL = (type) => {
        assert.equal(type, 'image/png');
        if (options.dataUrl) return options.dataUrl(canvas);
        const png = encodePng(canvas.width, canvas.height, pixels, options.extraChunks || []);
        return 'data:image/png;base64,' + png.toString('base64');
      };
    }
    record.canvases.push(canvas);
    return canvas;
  };
  return { factory, record };
}

function render(opts = {}, fakeOpts = {}) {
  const fake = makeFakeCanvasFactory(fakeOpts);
  const result = renderQuietWisdomWallpaperPng({ canvasFactory: fake.factory, ...opts });
  return { result, record: fake.record };
}

// --- tests -------------------------------------------------------------------

test('default render is 2560×1600 warm-rice balanced PNG', () => {
  const { result } = render({ quote: 'Calm Mind. Clear Thinking. Better Creation.' });
  assert.equal(result.ok, true);
  assert.equal(result.width, 2560);
  assert.equal(result.height, 1600);
  assert.equal(result.mimeType, 'image/png');
  assert.equal(result.palette, 'warm-rice');
  assert.equal(result.margin, 'balanced');
  assert.equal(result.byteLength, result.bytes.length);
  assert.ok(result.dataUrl.startsWith('data:image/png;base64,'));
  assert.equal(Buffer.from(result.base64, 'base64').equals(Buffer.from(result.bytes)), true);
  assert.deepEqual(Array.from(result.bytes.subarray(0, 8)), [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
});

test('configurable 16:10 sizes and bounds clamping', () => {
  assert.deepEqual(resolveQuietWisdomWallpaperSize(undefined, undefined), { width: 2560, height: 1600 });
  assert.deepEqual(resolveQuietWisdomWallpaperSize(1920, 1200), { width: 1920, height: 1200 });
  assert.deepEqual(resolveQuietWisdomWallpaperSize(1280, undefined), { width: 1280, height: 800 });
  assert.deepEqual(resolveQuietWisdomWallpaperSize(undefined, 1000), { width: 1600, height: 1000 });
  // Not 16:10 → default.
  assert.deepEqual(resolveQuietWisdomWallpaperSize(1000, 1000), { width: 2560, height: 1600 });
  // Invalid → default.
  assert.deepEqual(resolveQuietWisdomWallpaperSize('abc', NaN), { width: 2560, height: 1600 });
  assert.deepEqual(resolveQuietWisdomWallpaperSize(-10, -5), { width: 2560, height: 1600 });
  // Clamp to bounds, keep 16:10.
  assert.deepEqual(resolveQuietWisdomWallpaperSize(160, 100), {
    width: QUIET_WISDOM_WALLPAPER_MIN_WIDTH,
    height: (QUIET_WISDOM_WALLPAPER_MIN_WIDTH / 16) * 10
  });
  assert.deepEqual(resolveQuietWisdomWallpaperSize(16000, 10000), {
    width: QUIET_WISDOM_WALLPAPER_MAX_WIDTH,
    height: (QUIET_WISDOM_WALLPAPER_MAX_WIDTH / 16) * 10
  });
  assert.deepEqual(resolveQuietWisdomWallpaperSize(1e12, 1e12), { width: 2560, height: 1600 });

  const small = render({ width: 1280, height: 800 }).result;
  assert.equal(small.ok, true);
  assert.equal(small.width, 1280);
  assert.equal(small.height, 800);
  const clamped = render({ width: 100, height: 62.5 }).result;
  assert.equal(clamped.width, QUIET_WISDOM_WALLPAPER_MIN_WIDTH);
});

test('all palettes and margins render, invalid presets fall back', () => {
  for (const palette of ['warm-rice', 'morning-mist', 'soft-parchment']) {
    for (const margin of ['generous', 'balanced', 'compact']) {
      const { result } = render({ palette, margin, quote: 'A quiet line.', width: 640, height: 400 });
      assert.equal(result.ok, true, palette + '/' + margin);
      assert.equal(result.palette, palette);
      assert.equal(result.margin, margin);
    }
  }
  const fallback = render({ palette: 'neon', margin: 'huge', quote: 'x' }).result;
  assert.equal(fallback.palette, 'warm-rice');
  assert.equal(fallback.margin, 'balanced');
  const proto = render({ palette: 'toString', margin: '__proto__' }).result;
  assert.equal(proto.palette, 'warm-rice');
  assert.equal(proto.margin, 'balanced');
});

test('margin presets change the text width and frame inset', () => {
  const widths = {};
  const frames = {};
  for (const margin of ['generous', 'balanced', 'compact']) {
    const { result, record } = render({ margin, quote: 'Stay with this breath.', attribution: 'Samatia' });
    assert.equal(result.ok, true);
    widths[margin] = record.texts[0].maxWidth;
    frames[margin] = record.strokes[0].x;
  }
  assert.ok(widths.generous < widths.balanced && widths.balanced < widths.compact);
  assert.ok(frames.generous > frames.balanced && frames.balanced > frames.compact);
  assert.equal(Math.round(widths.generous), Math.round(2560 * (1 - 0.32)));
});

test('quote and attribution are drawn centered with a divider accent', () => {
  const { result, record } = render({ quote: 'Let the day be simple.', attribution: 'Samatia' });
  assert.equal(result.ok, true);
  const texts = record.texts.map((t) => t.text);
  assert.ok(texts.includes('Let the day be simple.'));
  assert.ok(texts.includes('Samatia'));
  for (const t of record.texts) {
    assert.equal(t.x, 1280);
    assert.equal(t.align, 'center');
  }
  const attribution = record.texts.find((t) => t.text === 'Samatia');
  const quote = record.texts.find((t) => t.text === 'Let the day be simple.');
  assert.ok(attribution.y > quote.y);
});

test('English wraps on word boundaries', () => {
  const ctx = { font: '40px serif', measureText: (s) => ({ width: s.length * 20 }) };
  const lines = wrapQuietWisdomWallpaperText(ctx, 'Calm mind clear thinking better creation', 200, 10);
  assert.ok(lines.length > 1);
  for (const line of lines) assert.ok(line.length * 20 <= 200, line);
  assert.equal(lines.join(' '), 'Calm mind clear thinking better creation');
  assert.equal(wrapQuietWisdomWallpaperText(ctx, 'one two three four five six seven', 60, 2), null);

  const { result } = render({
    quote: 'Take one slow breath, notice the room around you, and let the next small step be enough for now.',
    locale: 'en'
  });
  assert.equal(result.ok, true);
  assert.ok(result.lines.length >= 1);
  assert.equal(result.lines.join(' ').replace(/\s+/g, ' '), 'Take one slow breath, notice the room around you, and let the next small step be enough for now.');
});

test('Japanese and Chinese wrap by character and keep punctuation off line starts', () => {
  const ctx = { font: '40px serif', measureText: (s) => ({ width: Array.from(s).length * 40 }) };
  const ja = wrapQuietWisdomWallpaperText(ctx, '静かに座り、いまここにある呼吸に気づく。', 200, 10);
  assert.ok(ja.length > 1);
  for (const line of ja) {
    assert.ok(Array.from(line).length <= 6, line); // hanging punctuation may extend one glyph
    assert.ok(!/^[、。，．]/u.test(line), 'punctuation at line start: ' + line);
  }
  assert.equal(ja.join(''), '静かに座り、いまここにある呼吸に気づく。');
  const zh = wrapQuietWisdomWallpaperText(ctx, '安静坐下，留意此刻的呼吸。', 160, 10);
  assert.ok(zh.length > 1);
  for (const line of zh) assert.ok(!/^[、。，．]/u.test(line), line);
  assert.equal(zh.join(''), '安静坐下，留意此刻的呼吸。');

  for (const [locale, quote] of [
    ['ja', '静かに座り、いまここにある呼吸に気づいてみましょう。'],
    ['zh-CN', '安静地坐下，留意此刻的呼吸，让下一个小小的步伐就足够了。']
  ]) {
    const { result } = render({ quote, locale });
    assert.equal(result.ok, true);
    assert.equal(result.locale, locale.startsWith('ja') ? 'ja' : 'zh');
    assert.equal(result.lines.join(''), quote);
  }
});

test('PNG metadata chunks are stripped and structure stays valid', () => {
  const extras = [
    chunk('tEXt', Buffer.from('Comment\0hello', 'latin1')),
    chunk('iTXt', Buffer.from('XML:com.adobe.xmp\0\0\0\0\0<x/>', 'latin1')),
    chunk('zTXt', Buffer.from('Comment\0\0abc', 'latin1')),
    chunk('eXIf', Buffer.from([0x49, 0x49, 0x2a, 0x00])),
    chunk('tIME', Buffer.alloc(7))
  ];
  const { result } = render({ quote: 'Quiet.', width: 640, height: 400 }, { extraChunks: extras });
  assert.equal(result.ok, true);
  const types = listChunks(result.bytes);
  assert.equal(types[0], 'IHDR');
  assert.equal(types[types.length - 1], 'IEND');
  for (const banned of ['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME']) assert.ok(!types.includes(banned), banned);
  assert.ok(result.bytes.length <= QUIET_WISDOM_WALLPAPER_MAX_BYTES);
  assert.equal(QUIET_WISDOM_WALLPAPER_MAX_BYTES, 16 * 1024 * 1024);
});

test('invalid PNG output and oversized PNG fail gently', () => {
  const bad = render({}, { dataUrl: () => 'data:image/png;base64,' + Buffer.from('not a png').toString('base64') }).result;
  assert.deepEqual(bad, { ok: false, reason: 'invalid-png' });
  const notPng = render({}, { dataUrl: () => 'data:image/jpeg;base64,AAAA' }).result;
  assert.deepEqual(notPng, { ok: false, reason: 'png-export-unavailable' });

  const mismatch = render({ width: 640, height: 400 }, {
    dataUrl: () => 'data:image/png;base64,' + encodePng(2, 2, Buffer.alloc(16, 255)).toString('base64')
  }).result;
  assert.deepEqual(mismatch, { ok: false, reason: 'dimension-mismatch' });

  const base = encodePng(4, 4, Buffer.alloc(64, 200));
  const clean = sanitizeQuietWisdomWallpaperPng(new Uint8Array(base));
  assert.equal(clean.ok, true);
  const truncated = sanitizeQuietWisdomWallpaperPng(new Uint8Array(base.subarray(0, base.length - 3)));
  assert.equal(truncated.ok, false);
});

test('byte-size cap constant matches #2891 and oversized output is rejected', () => {
  // Build a valid PNG larger than 16 MiB by inserting an ancillary chunk is not possible
  // after stripping, so pad IDAT with incompressible data instead.
  const width = 4;
  const height = 4;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const big = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', Buffer.alloc(QUIET_WISDOM_WALLPAPER_MAX_BYTES + 10, 1)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  const { result } = render({ width: 640, height: 400 }, {
    dataUrl: () => 'data:image/png;base64,' + big.toString('base64')
  });
  // The IHDR says 4×4, so dimension check fires first; either way it is a gentle failure.
  assert.equal(result.ok, false);
  assert.ok(['png-too-large', 'dimension-mismatch'].includes(result.reason));

  const sameSize = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    (() => {
      const h = Buffer.alloc(13);
      h.writeUInt32BE(640, 0);
      h.writeUInt32BE(400, 4);
      h[8] = 8;
      h[9] = 6;
      return chunk('IHDR', h);
    })(),
    chunk('IDAT', Buffer.alloc(QUIET_WISDOM_WALLPAPER_MAX_BYTES + 10, 1)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  const over = render({ width: 640, height: 400 }, {
    dataUrl: () => 'data:image/png;base64,' + sameSize.toString('base64')
  }).result;
  assert.deepEqual(over, { ok: false, reason: 'png-too-large' });
});

test('no canvas available returns canvas-unavailable without throwing', () => {
  const result = renderQuietWisdomWallpaperPng({ quote: 'Quiet.' });
  assert.deepEqual(result, { ok: false, reason: 'canvas-unavailable' });
  const nulled = renderQuietWisdomWallpaperPng({ canvasFactory: () => null });
  assert.deepEqual(nulled, { ok: false, reason: 'canvas-unavailable' });
  const noCtx = render({}, { noContext: true }).result;
  assert.deepEqual(noCtx, { ok: false, reason: 'canvas-unavailable' });
  const noUrl = render({}, { noDataUrl: true }).result;
  assert.deepEqual(noUrl, { ok: false, reason: 'png-export-unavailable' });
});

test('canvasFactory errors return a gentle failure without leaking stacks', () => {
  const thrown = renderQuietWisdomWallpaperPng({
    canvasFactory: () => {
      throw new Error('secret internal stack detail');
    }
  });
  assert.equal(thrown.ok, false);
  assert.equal(thrown.reason, 'render-failed');
  assert.ok(!JSON.stringify(thrown).includes('secret'));

  const broken = renderQuietWisdomWallpaperPng({
    canvasFactory: () => ({
      getContext: () => ({
        fillRect() {
          throw new Error('draw exploded');
        }
      })
    })
  });
  assert.deepEqual(broken, { ok: false, reason: 'render-failed' });

  for (const input of [null, undefined, 42, 'x', []]) {
    const r = renderQuietWisdomWallpaperPng(input);
    assert.equal(r.ok, false);
  }
});

test('non-string quote and attribution are ignored safely', () => {
  const { result, record } = render({ quote: { a: 1 }, attribution: 12 });
  assert.equal(result.ok, true);
  assert.equal(record.texts.length, 0);
});

test('core module imports nothing from src/ui and has no storage access', () => {
  assert.ok(!/from\s+['"][^'"]*\/ui\//.test(SOURCE));
  assert.ok(!/import\(/.test(SOURCE));
  assert.ok(!/localStorage|sessionStorage|indexedDB/.test(SOURCE));
  assert.ok(!/fetch\(|XMLHttpRequest/.test(SOURCE));
});

test('English source strings avoid religious words and Badge', () => {
  const literals = SOURCE.match(/(['"`])(?:\\.|(?!\1)[^\\])*\1/g) || [];
  const banned = /\b(zen|buddh\w*|meditat\w*|spiritual\w*|sacred|divine|god|soul|karma|dharma|sutra|monk|temple|prayer|badge)\b/i;
  for (const lit of literals) assert.ok(!banned.test(lit), lit);
});
