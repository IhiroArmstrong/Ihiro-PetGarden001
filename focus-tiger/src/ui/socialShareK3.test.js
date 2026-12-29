/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #30 K3: social share wiring for A Quiet Line, Wallpapers, Quiet Room Postcard,
// Art Collection chosen piece card (public preview only) and Custom Ritual links.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CUSTOM_RITUAL_SHARE_CARD_FILENAME,
  QUIET_ROOM_POSTCARD_SHARE_FILENAME,
  artChosenPieceShareFilename,
  buildCustomRitualShareCardCanvas,
  buildDigitalWallpaperShareCanvas,
  drawSocialShareK3Footer,
  publicCustomRitualShareUrl,
  quietLineShareFilename,
  socialShareK3Text,
  wallpaperShareFilename
} from './socialShareK3Surfaces.js';
import { SOCIAL_SHARE_FOOTER_TEXT } from '../core/socialShare/instagram4x5Composer.js';
import { digitalWallpaperFilename, findDigitalWallpaperById } from '../core/digitalWallpapersCatalog.js';
import slice from '../locales/slices/social-share-k3.json' with { type: 'json' };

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
      font: '',
      textAlign: '',
      fillRect: (...a) => calls.push(['fillRect', ...a]),
      drawImage: (...a) => calls.push(['drawImage', ...a]),
      fillText: (...a) => calls.push(['fillText', ...a]),
      measureText: (s) => ({ width: String(s).length * 18 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      save() {},
      restore() {}
    };
    const c = { width: 0, height: 0, ctx, getContext: () => ctx };
    made.push(c);
    return c;
  };
  return { create, made };
}

const footerTexts = (canvas) =>
  canvas.ctx.calls.filter((c) => c[0] === 'fillText' && c[1] === SOCIAL_SHARE_FOOTER_TEXT);

test('K3 slice is trilingual and complete', () => {
  const keys = Object.keys(slice.en);
  assert.ok(keys.length >= 10);
  for (const lang of ['zh', 'ja']) {
    assert.deepEqual(Object.keys(slice[lang]).sort(), [...keys].sort());
    for (const k of keys) assert.ok(String(slice[lang][k]).trim(), lang + ' ' + k);
  }
  assert.equal(socialShareK3Text('SOCIAL_SHARE_K3_SHARE', 'en'), 'Share');
  assert.equal(socialShareK3Text('SOCIAL_SHARE_K3_SHARE', 'ja-JP'), slice.ja.SOCIAL_SHARE_K3_SHARE);
});

test('K3 export filenames use the samatia- prefix', () => {
  assert.equal(quietLineShareFilename('2026-08-06'), 'samatia-quiet-line-2026-08-06.png');
  assert.equal(wallpaperShareFilename('tea-still'), 'samatia-wallpaper-tea-still.png');
  assert.equal(artChosenPieceShareFilename('celadon'), 'samatia-art-piece-celadon.png');
  assert.equal(QUIET_ROOM_POSTCARD_SHARE_FILENAME, 'samatia-quiet-room-postcard.png');
  assert.equal(CUSTOM_RITUAL_SHARE_CARD_FILENAME, 'samatia-practice-share.png');
  assert.equal(digitalWallpaperFilename(findDigitalWallpaperById('tea-still')), 'samatia-wallpaper-tea-still.png');
  assert.match(src('../core/dailyZenQuote.js'), /samatia-quiet-line-/);
  assert.match(src('../core/artChosenPieceCard.js'), /samatia-art-piece-/);
  for (const rel of ['../core/dailyZenQuote.js', '../core/artChosenPieceCard.js', '../core/digitalWallpapersCatalog.js']) {
    assert.doesNotMatch(src(rel), /focus-tiger-(quiet-line|art-piece|wallpaper)-/);
  }
});

test('footer helper draws only when opted in', () => {
  const { create } = fakeCanvasFactory();
  const c = create('canvas');
  c.width = 1080;
  c.height = 1350;
  drawSocialShareK3Footer(c, false);
  drawSocialShareK3Footer(c, undefined);
  assert.equal(footerTexts(c).length, 0);
  drawSocialShareK3Footer(c, true);
  assert.equal(footerTexts(c).length, 1);
});

test('wallpaper share card is 4:5 and footer defaults off', async () => {
  const { create } = fakeCanvasFactory();
  const image = { naturalWidth: 1920, naturalHeight: 1080 };
  const off = await buildDigitalWallpaperShareCanvas({ id: 'tea-still', image, createElement: create });
  assert.equal(off.width, 1080);
  assert.equal(off.height, 1350);
  assert.equal(footerTexts(off).length, 0);
  const on = await buildDigitalWallpaperShareCanvas({ id: 'tea-still', image, createElement: create, includeFooter: true });
  assert.equal(footerTexts(on).length, 1);
  assert.equal(await buildDigitalWallpaperShareCanvas({ id: 'missing', createElement: create }), null);
});

test('ritual public link is always the https twinsology landing page', () => {
  const want = 'https://twinsology.com/share.html?practiceShare=abc123';
  assert.equal(publicCustomRitualShareUrl('abc123'), want);
  assert.equal(publicCustomRitualShareUrl('focus-tiger://app/?product=1&practiceShare=abc123'), want);
  assert.equal(publicCustomRitualShareUrl('http://localhost:5173/?product=1&practiceShare=abc123'), want);
  assert.equal(publicCustomRitualShareUrl('https://twinsology.com/share.html?practiceShare=abc123'), want);
  assert.equal(publicCustomRitualShareUrl('focus-tiger://app/'), '');
  assert.equal(publicCustomRitualShareUrl(''), '');
});

test('ritual share card renders title and link, footer opt-in', () => {
  const { create } = fakeCanvasFactory();
  const c = buildCustomRitualShareCardCanvas({ createElement: create, title: 'Evening sit', url: 'abc123', locale: 'en' });
  assert.equal(c.width, 1080);
  assert.equal(c.height, 1350);
  const texts = c.ctx.calls.filter((x) => x[0] === 'fillText').map((x) => x[1]);
  assert.ok(texts.includes('Evening sit'));
  assert.ok(texts.includes('twinsology.com/share.html?practiceShare=abc123'));
  assert.equal(footerTexts(c).length, 0);
});

test('all five surfaces wire the unified share sheet', () => {
  const quiet = src('./DailyZenQuoteCardUI.js');
  assert.match(quiet, /openSocialShareSheet/);
  assert.match(quiet, /daily-zen-quote-share/);
  const wall = src('./DigitalWallpapersCardUI.js');
  assert.match(wall, /openSocialShareSheet/);
  assert.match(wall, /digital-wallpapers-share/);
  assert.match(wall, /saveDigitalWallpaperImage/);
  const post = src('./quietRoomPostcardSheet.js');
  assert.match(post, /openSocialShareSheet/);
  assert.match(post, /quiet-room-postcard-share/);
  const art = src('./ArtCollectionPanelUI.js');
  assert.match(art, /openSocialShareSheet/);
  assert.match(art, /art-collection-share-/);
  const ritual = src('./CustomRitualsLibraryPanelUI.js');
  assert.match(ritual, /openSocialShareSheet/);
  assert.match(ritual, /custom-rituals-share-social/);
});

test('art share uses the public preview only and never the paid HD original', () => {
  const art = src('./ArtCollectionPanelUI.js');
  const shareFn = art.slice(art.indexOf('  _share(setId) {'), art.indexOf('The per-card notice line'));
  assert.ok(shareFn.length > 100);
  assert.match(shareFn, /previewSrc: sheet\.previewSrc/);
  assert.doesNotMatch(shareFn, /hdUrl|readArtHd|ensureArtSheetHd/);
  // Paid HD download path unchanged.
  assert.match(art, /const filename = `focus-tiger-art-\$\{sheetId\}\.png`;/);
});

test('private .samatia-practice.json export gets no social share', () => {
  const ritual = src('./CustomRitualsLibraryPanelUI.js');
  assert.doesNotMatch(ritual, /samatia-practice\.json[^\n]*social/i);
  const social = ritual.slice(ritual.indexOf('_openSocialShare() {'), ritual.indexOf('async _copyShareUrl'));
  assert.doesNotMatch(social, /practice\.json|exportRitual|fileIo/i);
});
