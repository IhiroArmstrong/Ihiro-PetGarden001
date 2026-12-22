/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// U3 / U8b audit guards: Custom Practice editor add-step row vs footer layout (B),
// Five moments first card across locale switches (C), ambient master switch across reload (D).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AmbientSoundscapeController,
  AMBIENT_PREF_STORAGE_KEY
} from '../audio/AmbientSoundscapeController.js';
import {
  FIVE_MOMENTS_COMPASS_SEEN_KEY,
  hasSeenFiveMomentsCompass,
  markFiveMomentsCompassSeen,
  shouldOfferFiveMomentsCompassFirstCard
} from '../core/fiveMomentsCompassGate.js';
import { setLocale, getLocale } from '../locales/i18n.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');

function mapStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

// ---- B: editor "add step" row lives in the scroll body, footer is a separate flex sibling.
test('B: library panel body scrolls and footer is a non-overlapping flex sibling', () => {
  const src = read('./CustomRitualsLibraryPanelUI.js');
  assert.match(src, /this\.bodyEl\.append\(this\.listView, this\.editorView, this\.previewHost\);/);
  assert.match(src, /this\.root\.append\(this\.headerEl, this\.bodyEl, this\.footerEl\);/);
  assert.match(
    src,
    /\.custom-rituals-library-panel__body \{[^}]*min-height: 0;[^}]*overflow-y: auto;/s
  );
  assert.match(
    src,
    /\.custom-rituals-library-panel__header,\s*\.custom-rituals-library-panel__footer \{\s*flex-shrink: 0;/s
  );
  // Footer is in normal flow (not absolutely positioned over the body).
  const footerRule = src.match(/\.custom-rituals-library-panel__footer \{[^}]*\}/g) || [];
  for (const rule of footerRule) assert.doesNotMatch(rule, /position:\s*(absolute|fixed|sticky)/);
  // Add-step row is appended inside the editor view (scroll content), not the footer.
  assert.match(src, /this\.editorView\.append\(\s*this\.titleField,[\s\S]*?addStepRow,/);
});

// ---- C: locale switching never resets the Five moments first-card seen flag.
test('C: ja → en locale switch keeps five-moments-compass-seen and does not re-offer the card', () => {
  const storage = mapStorage();
  const before = getLocale();
  try {
    markFiveMomentsCompassSeen(storage);
    assert.equal(storage.getItem(FIVE_MOMENTS_COMPASS_SEEN_KEY), '1');
    setLocale('ja', { persist: true, storage });
    setLocale('en', { persist: true, storage });
    assert.equal(storage.getItem(FIVE_MOMENTS_COMPASS_SEEN_KEY), '1');
    assert.equal(hasSeenFiveMomentsCompass(storage), true);
    assert.equal(shouldOfferFiveMomentsCompassFirstCard(storage), false);
  } finally {
    setLocale(before, { persist: false });
  }
});

test('C: locale listeners and language preference never clear the compass seen key', () => {
  const main = read('../main.js');
  const lang = read('./LanguagePreferenceUI.js');
  const compass = read('./FiveMomentsCompassUI.js');
  for (const src of [main, lang, compass]) {
    assert.doesNotMatch(src, /removeItem\(\s*(FIVE_MOMENTS_COMPASS_SEEN_KEY|'focus-tiger\.five-moments-compass-seen\.v1')/);
  }
  assert.doesNotMatch(lang, /location\.reload/);
  // Offer is gated only by product chrome / blockers / seen flag — no locale condition.
  const offer = main.slice(
    main.indexOf('function maybeOfferFiveMomentsCompassFirstCard()'),
    main.indexOf('function scheduleFirstCardOffers(')
  );
  assert.ok(offer.length > 0);
  assert.doesNotMatch(offer, /getLocale|locale/);
  assert.match(offer, /shouldOfferFiveMomentsCompassFirstCard\(storage\)/);
});

// ---- D: reload keeps the persisted ambient master switch, boot stays silent.
test('D: boot after reload keeps ambient-pref.v1.enabled=true but does not autoplay', async () => {
  const storage = mapStorage({
    [AMBIENT_PREF_STORAGE_KEY]: JSON.stringify({ enabled: true, trackId: 'singing-bowl' })
  });
  const ctrl = new AmbientSoundscapeController({ storage, mountToDocument: false });
  await ctrl.startPreferredTrack();
  assert.equal(ctrl.isAudiblePlaying(), false);
  assert.equal(ctrl.wantsEnabled(), false);
  assert.deepEqual(JSON.parse(storage.getItem(AMBIENT_PREF_STORAGE_KEY)), {
    enabled: true,
    trackId: 'singing-bowl'
  });
  assert.equal(ctrl.isStoredPrefEnabled(), true);
});

test('D: explicit user mute still persists enabled=false', async () => {
  const storage = mapStorage({
    [AMBIENT_PREF_STORAGE_KEY]: JSON.stringify({ enabled: true, trackId: 'singing-bowl' })
  });
  const ctrl = new AmbientSoundscapeController({ storage, mountToDocument: false });
  await ctrl.startPreferredTrack();
  ctrl.mute();
  assert.equal(JSON.parse(storage.getItem(AMBIENT_PREF_STORAGE_KEY)).enabled, false);
});

test('D: boot with stored enabled=false stays off', async () => {
  const storage = mapStorage({
    [AMBIENT_PREF_STORAGE_KEY]: JSON.stringify({ enabled: false, trackId: 'singing-bowl' })
  });
  const ctrl = new AmbientSoundscapeController({ storage, mountToDocument: false });
  await ctrl.startPreferredTrack();
  assert.equal(ctrl.isStoredPrefEnabled(), false);
  assert.equal(ctrl.isAudiblePlaying(), false);
});
