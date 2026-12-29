/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #30 K2: social share wiring for Journey Daily Card, Mindfulness Scroll,
// Yin's Collections piece card, Keepsakes and Mustard Seed / Contemplative seals.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildCollectionPieceShareCanvas,
  buildJourneyDailyCardShareCanvas,
  buildKeepsakeShareCanvas,
  buildMindfulnessScrollShareCanvas,
  buildSealShareCanvas,
  collectionPieceShareFilename,
  drawSocialShareK2Footer,
  journeyDailyCardShareFilename,
  keepsakeBadgeSrc,
  keepsakeShareFilename,
  mindfulnessScrollShareFilename,
  sealShareFilename,
  socialShareK2Text
} from './socialShareK2Surfaces.js';
import { SOCIAL_SHARE_FOOTER_TEXT } from '../core/socialShare/instagram4x5Composer.js';
import {
  MINDFULNESS_SCROLL_STORAGE_KEY,
  appendMindfulnessScrollSave,
  readMindfulnessScrollHistory
} from '../core/mindfulnessScroll.js';
import slice from '../locales/slices/social-share-k2.json' with { type: 'json' };

const here = dirname(fileURLToPath(import.meta.url));
const src = (rel) => readFileSync(join(here, rel), 'utf8');

function fakeCanvasFactory() {
  const made = [];
  const create = (tag) => {
    assert.equal(tag, 'canvas');
    const calls = [];
    const ctx = {
      calls,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: '',
      textBaseline: '',
      fillRect: (...a) => calls.push(['fillRect', ...a]),
      strokeRect: (...a) => calls.push(['strokeRect', ...a]),
      drawImage: (...a) => calls.push(['drawImage', ...a]),
      fillText: (...a) => calls.push(['fillText', ...a]),
      measureText: (s) => ({ width: String(s).length * 14 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      save() {},
      restore() {}
    };
    const c = { width: 0, height: 0, ctx, getContext: () => ctx };
    ctx.canvas = c;
    made.push(c);
    return c;
  };
  return { create, made };
}

const texts = (canvas) =>
  canvas.ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
const footerTexts = (canvas) => texts(canvas).filter((s) => s === SOCIAL_SHARE_FOOTER_TEXT);

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const log = [];
  return {
    log,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      log.push(['setItem', k]);
      map.set(k, String(v));
    },
    removeItem: (k) => {
      log.push(['removeItem', k]);
      map.delete(k);
    }
  };
}

test('K2 slice has matching EN / ZH / JA keys and a plain Share label', () => {
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.equal(socialShareK2Text('SOCIAL_SHARE_K2_SHARE', 'en'), 'Share');
  assert.equal(socialShareK2Text('SOCIAL_SHARE_K2_SHARE', 'zh-CN'), '分享');
  assert.equal(socialShareK2Text('SOCIAL_SHARE_K2_SHARE', 'ja'), 'シェア');
  const religious = /\b(zen|buddha|buddhis\w*|pray\w*|sacred|holy|divine|spirit\w*|soul|temple|monk|dharma|karma|meditat\w*|enlighten\w*|bless\w*)\b/i;
  for (const v of Object.values(slice.en)) assert.doesNotMatch(v, religious);
});

test('share filenames use the samatia- prefix', () => {
  assert.equal(journeyDailyCardShareFilename({ dateKey: '2026-12-29' }), 'samatia-daily-card-2026-12-29.png');
  assert.equal(mindfulnessScrollShareFilename({ to: '2026-12-20' }), 'samatia-mindfulness-scroll-2026-12-20.png');
  assert.equal(collectionPieceShareFilename('space.incense-tint-warm'), 'samatia-collection-piece-space.incense-tint-warm.png');
  assert.equal(keepsakeShareFilename('gold-plain'), 'samatia-keepsake-gold-plain.png');
  assert.equal(sealShareFilename('mustard-seed-sumeru'), 'samatia-mustard-seed-mustard-seed-sumeru.png');
  assert.equal(sealShareFilename('ca-01-x'), 'samatia-mustard-seed-ca-01-x.png');
});

test('saved export filenames in this batch are samatia-*.png', () => {
  for (const rel of [
    '../core/journeyDailyCard.js',
    '../core/collectionPieceCard.js',
    '../core/mindfulnessScroll.js',
    '../core/saveMustardSeedSealImage.js',
    '../core/practiceExperienceRegistry.js'
  ]) {
    assert.doesNotMatch(src(rel), /focus-tiger-(daily-card|collection-piece|mindfulness-scroll|mustard-seed)-/, rel);
    assert.match(src(rel), /samatia-(daily-card|collection-piece|mindfulness-scroll|mustard-seed)-/, rel);
  }
});

test('journey daily card share renders 720x960, footer opt-in only', async () => {
  const { create } = fakeCanvasFactory();
  const off = await buildJourneyDailyCardShareCanvas({
    dateKey: '2026-12-29', minutes: 12, quote: 'A quiet day, kept.', createElement: create, loadStill: false
  });
  assert.equal(off.width, 720);
  assert.equal(off.height, 960);
  assert.ok(texts(off).includes('2026-12-29'));
  assert.equal(footerTexts(off).length, 0);
  const on = await buildJourneyDailyCardShareCanvas({
    dateKey: '2026-12-29', minutes: 12, quote: 'A quiet day, kept.', createElement: create, loadStill: false, includeFooter: true
  });
  assert.equal(footerTexts(on).length, 1);
});

test('Mindfulness Scroll share preview performs 0 history writes', () => {
  const storage = memoryStorage();
  appendMindfulnessScrollSave(storage, {
    id: 'scroll-2026-12-01-100-50', savedAt: '2026-12-01T00:00:00.000Z', from: '2026-11-01', to: '2026-12-01', lifetimeMinutes: 100
  });
  const before = storage.getItem(MINDFULNESS_SCROLL_STORAGE_KEY);
  const writesBefore = storage.log.length;
  const historyBefore = readMindfulnessScrollHistory(storage).length;
  const draft = {
    eligible: true, score: 50, lifetimeMinutes: 120, sittingMinutes: 120,
    from: '2026-11-01', to: '2026-12-29', line: 'Minutes sat with Yin. Nothing extra.',
    history: readMindfulnessScrollHistory(storage)
  };
  const { create } = fakeCanvasFactory();
  // Simulate opening the preview and toggling the footer several times.
  for (const includeFooter of [false, true, false, true]) {
    const c = buildMindfulnessScrollShareCanvas({ draft, includeFooter, createElement: create, t: (k) => k });
    assert.equal(c.width, 720);
    assert.equal(c.height, 1280);
  }
  assert.equal(storage.log.length, writesBefore, 'share preview must not write storage');
  assert.equal(storage.getItem(MINDFULNESS_SCROLL_STORAGE_KEY), before);
  assert.equal(readMindfulnessScrollHistory(storage).length, historyBefore);

  const helper = src('./socialShareK2Surfaces.js');
  const helperCode = helper.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  assert.doesNotMatch(helperCode, /saveMindfulnessScroll|appendMindfulnessScrollSave|setItem|localStorage/);
  assert.match(helperCode, /paintMindfulnessScroll\(/);
  const panel = src('./FocusCoinsPanelUI.js');
  const shareFn = panel.slice(panel.indexOf('  _shareScroll(draft) {'), panel.indexOf('  _sharePiece(row) {'));
  assert.ok(shareFn.length > 80);
  assert.doesNotMatch(shareFn, /saveScroll|saveMindfulnessScroll|appendMindfulnessScrollSave/);
});

test('Mindfulness Scroll share is unavailable before the gate is met', () => {
  const { create } = fakeCanvasFactory();
  assert.equal(buildMindfulnessScrollShareCanvas({ draft: { eligible: false }, createElement: create }), null);
});

test('piece card share keeps the #2873 footer line and only owned pieces', async () => {
  const { create } = fakeCanvasFactory();
  const t = (k) => (k === 'YIN_COIN_PIECE_CARD_FOOTER' ? 'Quiet moments worth keeping. · Samatia' : k);
  const c = await buildCollectionPieceShareCanvas({
    skuId: 'space.incense-tint-warm', owned: true, name: 'Incense', lifetimeMinutes: 80, t,
    createElement: create
  });
  assert.equal(c.width, 1080);
  assert.equal(c.height, 1350);
  assert.ok(texts(c).includes('Quiet moments worth keeping. · Samatia'));
  assert.equal(footerTexts(c).length, 0);
  const on = await buildCollectionPieceShareCanvas({
    skuId: 'space.incense-tint-warm', owned: true, name: 'Incense', lifetimeMinutes: 80, t,
    createElement: create, includeFooter: true
  });
  assert.equal(footerTexts(on).length, 1);
  assert.equal(await buildCollectionPieceShareCanvas({ skuId: 'x', owned: false, createElement: create }), null);
});

test('keepsake share card is 4:5 warm paper, footer opt-in', async () => {
  const { create } = fakeCanvasFactory();
  const image = { naturalWidth: 512, naturalHeight: 512 };
  const off = await buildKeepsakeShareCanvas({ id: 'gold-plain', kind: 'sanctuary', image, createElement: create, locale: 'en' });
  assert.equal(off.width, 1080);
  assert.equal(off.height, 1350);
  assert.equal(off.ctx.calls.filter((c) => c[0] === 'drawImage').length, 1);
  assert.ok(texts(off).includes('A keepsake, kept.'));
  assert.equal(footerTexts(off).length, 0);
  const on = await buildKeepsakeShareCanvas({ id: 'gold-plain', kind: 'sanctuary', image, createElement: create, locale: 'en', includeFooter: true });
  assert.equal(footerTexts(on).length, 1);
  assert.equal(await buildKeepsakeShareCanvas({ id: 'nope', kind: 'tip', createElement: create }), null);
  assert.match(keepsakeBadgeSrc('gold-plain', 'sanctuary'), /tiger-badge-gold-plain\.png$/);
});

test('seal share renders mustard-seed and ca-01 contemplative seals, footer opt-in', async () => {
  const { create } = fakeCanvasFactory();
  const loadImage = async () => null;
  const mustard = await buildSealShareCanvas({ caseId: 'mustard-seed-sumeru', createElement: create, loadImage, locale: 'en' });
  assert.ok(mustard, 'mustard seed seal renders');
  assert.equal(mustard.width, 1080);
  assert.equal(mustard.height, 1350);
  assert.equal(footerTexts(mustard).length, 0);
  const on = await buildSealShareCanvas({ caseId: 'mustard-seed-sumeru', createElement: create, loadImage, locale: 'en', includeFooter: true });
  assert.equal(footerTexts(on).length, 1);

  const dir = await import('../core/memorialSealDirectory.js');
  const entries = dir.listEnabledContemplativeArchiveSealEntries();
  const ca = entries.find((e) => String(e.id || e.entryId || '').startsWith('ca-01-'));
  assert.ok(ca, 'a ca-01 contemplative archive seal exists');
  const id = ca.id || ca.entryId;
  assert.match(String(id), /^ca-01-/);
  const c = await buildSealShareCanvas({ caseId: id, createElement: create, loadImage, locale: 'en' });
  assert.ok(c, 'contemplative archive seal renders');
  assert.equal(c.width, 1080);
  assert.equal(await buildSealShareCanvas({ caseId: 'no-such-seal', createElement: create, loadImage }), null);
  assert.equal(drawSocialShareK2Footer(null, true), null);
});

test('all five K2 surfaces wire the unified share sheet with warm secondary buttons', () => {
  const journey = src('./JourneyLogUI.js');
  assert.match(journey, /openSocialShareSheet/);
  assert.match(journey, /journey-log-share-daily-card/);
  assert.match(journey, /journey-log-save-daily-card/);
  const coins = src('./FocusCoinsPanelUI.js');
  assert.match(coins, /yin-coin-scroll-share/);
  assert.match(coins, /yin-coin-share-piece/);
  assert.match(coins, /yin-coin-scroll-save/);
  assert.match(coins, /yin-coin-save-piece/);
  for (const rel of ['./PracticeMarksPanelUI.js', './TipJarUI.js', './SanctuaryUnlockUI.js']) {
    assert.match(src(rel), /attachKeepsakeShareButtons/, rel);
    assert.match(src(rel), /openKeepsakeSocialShare/, rel);
  }
  const seal = src('./MustardSeedSealCardUI.js');
  assert.match(seal, /mustard-seed-seal-share/);
  assert.match(seal, /mustard-seed-seal-save/);
  const helper = src('./socialShareK2Surfaces.js');
  assert.match(helper, /SECONDARY_BTN_BG/);
  assert.doesNotMatch(helper, /#2c1f14|#000|mint/i);
  // No core → ui import introduced.
  for (const rel of ['../core/journeyDailyCard.js', '../core/collectionPieceCard.js', '../core/mindfulnessScroll.js', '../core/saveMustardSeedSealImage.js']) {
    assert.doesNotMatch(src(rel), /socialShareK2Surfaces|SocialShareSheetUI/);
  }
});

test('diary rows in Journey log get no share button', () => {
  const journey = src('./JourneyLogUI.js');
  const diary = journey.slice(journey.indexOf('  _refreshDiaryNotes() {'), journey.indexOf('  /**\n   * @param {HTMLButtonElement} button'));
  assert.ok(diary.length > 50);
  assert.doesNotMatch(diary, /share/i);
});
