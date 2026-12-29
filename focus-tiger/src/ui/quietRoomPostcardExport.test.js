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
  QUIET_ROOM_POSTCARD_FILENAME,
  QUIET_ROOM_POSTCARD_HEIGHT,
  QUIET_ROOM_POSTCARD_WIDTH,
  QUIET_ROOM_SEAL_COLOR,
  QUIET_ROOM_SEAL_TEXT,
  buildQuietRoomPostcardCanvas,
  buildQuietRoomPostcardDataUrl,
  downloadQuietRoomPostcardPng,
  exportQuietRoomPostcardPng,
  renderQuietRoomPostcardCanvas,
  resolveQuietRoomPostcardFooterUrl,
  resolveQuietRoomPostcardState
} from './quietRoomPostcardExport.js';

const here = dirname(fileURLToPath(import.meta.url));

function fakeCanvas() {
  const calls = [];
  const gradient = () => ({ addColorStop: (...a) => calls.push(['addColorStop', ...a]) });
  const ctx = {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: '',
    textBaseline: '',
    createLinearGradient: (...a) => {
      calls.push(['createLinearGradient', ...a]);
      return gradient();
    },
    fillRect: (...a) => calls.push(['fillRect', ctx.fillStyle, ...a]),
    strokeRect: (...a) => calls.push(['strokeRect', ...a]),
    drawImage: (...a) => calls.push(['drawImage', ...a]),
    fillText: (...a) => calls.push(['fillText', ...a]),
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {
      calls.push(['stroke']);
    },
    arc: (...a) => calls.push(['arc', ...a]),
    ellipse: (...a) => calls.push(['ellipse', ...a]),
    fill() {
      calls.push(['fill', ctx.fillStyle]);
    },
    roundRect() {},
    save() {},
    restore() {}
  };
  return {
    width: 0,
    height: 0,
    ctx,
    getContext: () => ctx,
    toDataURL: () => 'data:image/png;base64,AAAA',
    toBlob: (cb) => cb({ size: 4, type: 'image/png' })
  };
}

function memoryStorage(record) {
  const map = new Map();
  if (record) map.set('focus-tiger.zen-space-backdrop.v1', JSON.stringify(record));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function fakeDoc(attrs, img) {
  const root = {
    getAttribute: (name) => (name in attrs ? attrs[name] : null),
    querySelector: (sel) => (sel === '.ft-zen-space-backdrop__image' ? img ?? null : null)
  };
  return { getElementById: (id) => (id === 'ft-zen-space-backdrop' ? root : null) };
}

function texts(canvas) {
  return canvas.ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
}

describe('T131 quiet room postcard state', () => {
  it('prefers explicit options', () => {
    const s = resolveQuietRoomPostcardState({
      period: 'night',
      followDaylight: true,
      sceneMode: 'preset-2',
      doc: null,
      storage: memoryStorage()
    });
    assert.equal(s.period, 'night');
    assert.equal(s.paletteKey, 'night');
    assert.equal(s.sceneMode, 'preset-2');
    assert.match(s.sceneSrc, /zen-room-2\.webp$/);
    assert.equal(s.source, 'options');
  });

  it('reads the live T125 DOM attributes and loaded scene image', () => {
    const img = { complete: true, naturalWidth: 1920, naturalHeight: 1080 };
    const s = resolveQuietRoomPostcardState({
      doc: fakeDoc({ 'data-circadian-period': 'evening', 'data-follow-daylight': 'true' }, img),
      storage: memoryStorage({ mode: 'preset-3', hasCustom: false })
    });
    assert.equal(s.period, 'evening');
    assert.equal(s.sceneImage, img);
    assert.equal(s.sceneMode, 'preset-3');
    assert.equal(s.source, 'dom');
  });

  it('ignores a DOM image that has not loaded', () => {
    const s = resolveQuietRoomPostcardState({
      doc: fakeDoc({ 'data-circadian-period': 'morning' }, { complete: false, naturalWidth: 0 }),
      storage: memoryStorage()
    });
    assert.equal(s.sceneImage, null);
  });

  it('falls back to stored T125 preference and the local clock off-DOM', () => {
    const s = resolveQuietRoomPostcardState({
      doc: null,
      storage: memoryStorage({ mode: 'preset-1', hasCustom: false, followDaylight: false }),
      now: new Date(2026, 11, 28, 23, 0)
    });
    assert.equal(s.period, 'night');
    assert.equal(s.followDaylight, false);
    assert.equal(s.paletteKey, 'neutral');
  });

  it('treats records without followDaylight as following daylight', () => {
    const s = resolveQuietRoomPostcardState({
      doc: null,
      storage: memoryStorage({ mode: 'preset-1', hasCustom: false }),
      now: 8
    });
    assert.equal(s.followDaylight, true);
    assert.equal(s.period, 'morning');
  });
});

describe('T131 quiet room postcard rendering', () => {
  it('renders a 1600x1000 landscape postcard with the samatia seal and no footer by default (#30 K1)', () => {
    const canvas = fakeCanvas();
    const out = renderQuietRoomPostcardCanvas({ canvas, period: 'midday', followDaylight: true, doc: null, storage: memoryStorage() });
    assert.equal(out.canvas, canvas);
    assert.equal(canvas.width, QUIET_ROOM_POSTCARD_WIDTH);
    assert.equal(canvas.height, QUIET_ROOM_POSTCARD_HEIGHT);
    assert.equal(QUIET_ROOM_POSTCARD_WIDTH / QUIET_ROOM_POSTCARD_HEIGHT, 1.6);
    assert.deepEqual(texts(canvas), [QUIET_ROOM_SEAL_TEXT]);
    const opted = fakeCanvas();
    renderQuietRoomPostcardCanvas({ canvas: opted, period: 'midday', followDaylight: true, includeFooterUrl: true, doc: null, storage: memoryStorage() });
    assert.deepEqual(texts(opted), [QUIET_ROOM_SEAL_TEXT, 'twinsology.com']);
    assert.equal(out.usedSceneImage, false);
    const sealFill =
      canvas.ctx.calls.find((c) => c[0] === 'fillRect' && c[1] === QUIET_ROOM_SEAL_COLOR) ||
      canvas.ctx.calls.find((c) => c[0] === 'fill' && c[1] === QUIET_ROOM_SEAL_COLOR);
    assert.ok(sealFill, 'vermilion seal painted');
    if (sealFill[0] === 'fillRect') {
      const [, , x, y, w, h] = sealFill;
      assert.ok(x > canvas.width / 2 && y > canvas.height / 2, 'seal sits in the lower-right corner');
      assert.ok(w <= canvas.width * 0.1 && h <= canvas.height * 0.15, 'seal stays small');
    }
  });

  it('uses different palettes for day and night procedural rooms', () => {
    const day = fakeCanvas();
    const night = fakeCanvas();
    renderQuietRoomPostcardCanvas({ canvas: day, period: 'midday', doc: null, storage: memoryStorage() });
    renderQuietRoomPostcardCanvas({ canvas: night, period: 'night', doc: null, storage: memoryStorage() });
    const stops = (c) => c.ctx.calls.filter((x) => x[0] === 'addColorStop').map((x) => x[2]);
    assert.notDeepEqual(stops(day), stops(night));
    assert.ok(night.ctx.calls.some((c) => c[0] === 'arc'), 'night shows a quiet moon');
    assert.ok(!day.ctx.calls.some((c) => c[0] === 'arc'));
  });

  it('draws the scene image cover-cropped and tints it for night', () => {
    const canvas = fakeCanvas();
    const img = { naturalWidth: 1000, naturalHeight: 1000 };
    const out = renderQuietRoomPostcardCanvas({
      canvas,
      period: 'night',
      followDaylight: true,
      sceneImage: img,
      doc: null,
      storage: memoryStorage()
    });
    assert.equal(out.usedSceneImage, true);
    const draw = canvas.ctx.calls.find((c) => c[0] === 'drawImage');
    assert.ok(draw);
    assert.deepEqual(texts(canvas), ['samatia']);
    assert.ok(canvas.ctx.calls.some((c) => c[0] === 'fillRect' && c[1] === 'rgba(18, 24, 58, 0.46)'));
  });

  it('never paints scores, streaks, minutes, watermark or slogans', () => {
    const src = readFileSync(join(here, 'quietRoomPostcardExport.js'), 'utf8');
    const body = src.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(body, /watermark|streak|score|coins|minutes|Walking the Yin Way|https?:\/\//i);
    for (const period of ['morning', 'midday', 'evening', 'night']) {
      const canvas = fakeCanvas();
      renderQuietRoomPostcardCanvas({ canvas, period, doc: null, storage: memoryStorage() });
      // #30 K1: the subtle twinsology.com footer is off by default.
      assert.deepEqual(texts(canvas), ['samatia']);
      const on = fakeCanvas();
      renderQuietRoomPostcardCanvas({ canvas: on, period, includeFooterUrl: true, doc: null, storage: memoryStorage() });
      // T140: the only added mark is the subtle twinsology.com footer (opt-in).
      assert.deepEqual(texts(on), ['samatia', 'twinsology.com']);
      const off = fakeCanvas();
      renderQuietRoomPostcardCanvas({ canvas: off, period, includeFooterUrl: false, doc: null, storage: memoryStorage() });
      assert.deepEqual(texts(off), ['samatia']);
    }
  });

  it('#30 K1: includeFooterUrl defaults to false and true draws the footer', () => {
    const on = fakeCanvas();
    const out = renderQuietRoomPostcardCanvas({ canvas: on, period: 'midday', doc: null, storage: memoryStorage() });
    assert.equal(out.includeFooterUrl, false);
    assert.equal(out.footerUrl, null);
    assert.ok(!texts(on).includes('twinsology.com'));
    const optIn = fakeCanvas();
    const outOn = renderQuietRoomPostcardCanvas({ canvas: optIn, period: 'midday', includeFooterUrl: true, doc: null, storage: memoryStorage() });
    assert.equal(outOn.includeFooterUrl, true);
    assert.equal(outOn.footerUrl, 'twinsology.com');
    assert.ok(texts(optIn).includes('twinsology.com'));
    const off = fakeCanvas();
    const outOff = renderQuietRoomPostcardCanvas({ canvas: off, period: 'midday', includeFooterUrl: false, doc: null, storage: memoryStorage() });
    assert.equal(outOff.includeFooterUrl, false);
    assert.equal(outOff.footerUrl, null);
    assert.ok(!texts(off).includes('twinsology.com'));
    assert.equal(resolveQuietRoomPostcardFooterUrl({}), null);
    assert.equal(resolveQuietRoomPostcardFooterUrl({ includeFooterUrl: true }), 'twinsology.com');
    assert.equal(resolveQuietRoomPostcardFooterUrl({ includeFooterUrl: false }), null);
  });

  it('T140: postcard export has no paywall / tier gate for free users', () => {
    const src = readFileSync(join(here, 'quietRoomPostcardExport.js'), 'utf8');
    const body = src.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(body, /entitle|paywall|isPaid|premium|membership|subscription|tier/i);
  });

  it('returns no canvas when canvas is unavailable', () => {
    const out = renderQuietRoomPostcardCanvas({ createCanvas: () => null, doc: null, storage: memoryStorage() });
    assert.equal(out.canvas, null);
  });
});

describe('T131 quiet room postcard export', () => {
  it('loads the preset scene image when none is on screen', async () => {
    const canvas = fakeCanvas();
    const loaded = [];
    const out = await buildQuietRoomPostcardCanvas({
      canvas,
      doc: null,
      storage: memoryStorage({ mode: 'preset-2', hasCustom: false }),
      period: 'morning',
      loadImage: async (src) => {
        loaded.push(src);
        return { naturalWidth: 1600, naturalHeight: 1000 };
      }
    });
    assert.equal(loaded.length, 1);
    assert.match(loaded[0], /zen-room-2\.webp$/);
    assert.equal(out.usedSceneImage, true);
  });

  it('falls back to the procedural room when the image fails to load', async () => {
    const canvas = fakeCanvas();
    const out = await buildQuietRoomPostcardCanvas({
      canvas,
      doc: null,
      storage: memoryStorage(),
      loadImage: async () => {
        throw new Error('offline');
      }
    });
    assert.equal(out.usedSceneImage, false);
    assert.deepEqual(texts(canvas), ['samatia']);
  });

  it('builds a PNG data URL', async () => {
    const url = await buildQuietRoomPostcardDataUrl({
      canvas: fakeCanvas(),
      doc: null,
      storage: memoryStorage(),
      loadImage: async () => null
    });
    assert.equal(url, 'data:image/png;base64,AAAA');
  });

  it('downloads a PNG with the quiet room filename', async () => {
    const clicks = [];
    const anchors = [];
    const result = await downloadQuietRoomPostcardPng({
      canvas: fakeCanvas(),
      doc: null,
      storage: memoryStorage(),
      loadImage: async () => null,
      createElement: () => {
        const a = { click: () => clicks.push(a.download) };
        anchors.push(a);
        return a;
      },
      createObjectURL: () => 'blob:postcard',
      revokeObjectURL: () => {}
    });
    assert.equal(result.ok, true);
    assert.equal(result.filename, QUIET_ROOM_POSTCARD_FILENAME);
    assert.deepEqual(clicks, ['samatia-quiet-room-postcard.png']);
    assert.equal(exportQuietRoomPostcardPng, downloadQuietRoomPostcardPng);
  });

  it('reports failure instead of throwing when download is unavailable', async () => {
    const result = await downloadQuietRoomPostcardPng({
      createCanvas: () => null,
      doc: null,
      storage: memoryStorage(),
      loadImage: async () => null
    });
    assert.equal(result.ok, false);
  });
});

describe('T131 share preview postcard entry', () => {
  const src = readFileSync(join(here, 'customRitualSharePreviewUI.js'), 'utf8');

  it('adds a localized Save quiet room postcard button wired to the export module', () => {
    assert.match(src, /custom-rituals-share-preview-quiet-room-postcard/);
    assert.match(src, /T131_QUIET_ROOM_POSTCARD_SAVE/);
    assert.match(src, /downloadQuietRoomPostcardPng/);
    assert.match(src, /this\.actionsEl\.append\(this\.saveBtn, this\.postcardBtn, this\.cancelBtn\)/);
  });

  it('keeps the existing share preview save / cancel behaviour', () => {
    assert.match(src, /custom-rituals-share-preview-save/);
    assert.match(src, /custom-rituals-share-preview-cancel/);
    assert.match(src, /CUSTOM_RITUALS_SAVE_TO_LIBRARY/);
  });

  it('ships the button label in EN / ZH / JA', () => {
    const slice = JSON.parse(
      readFileSync(join(here, '../locales/slices/t131-offline-whisper-postcard.json'), 'utf8')
    );
    assert.equal(slice.en.T131_QUIET_ROOM_POSTCARD_SAVE, 'Save quiet room postcard');
    assert.equal(slice.zh.T131_QUIET_ROOM_POSTCARD_SAVE, '保存静室明信片');
    assert.equal(slice.ja.T131_QUIET_ROOM_POSTCARD_SAVE, '静室ポストカードを保存');
    assert.doesNotMatch(JSON.stringify(slice.en), /zen|buddh|meditat|pray|sacred|spirit|monk|temple/i);
  });
});
