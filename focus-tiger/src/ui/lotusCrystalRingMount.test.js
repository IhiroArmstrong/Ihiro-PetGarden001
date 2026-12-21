/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  LOTUS_CRYSTAL_RING_ART_SRC,
  LOTUS_CRYSTAL_RING_MOUNT_ID,
  lotusCrystalRingMountState
} from './LotusPondChrome.js';
import { LotusPondStore } from '../core/LotusPondStore.js';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');

describe('Slice B crystallized ring mount (T123, no placeholder art)', () => {
  it('exposes a read-only mount descriptor that never renders a placeholder', () => {
    const store = new LotusPondStore({ storage: null });
    store.replaceLifetimeMinutes(1725);
    const state = lotusCrystalRingMountState(store.getCrystallizedRingProgress());
    assert.equal(state.mountId, LOTUS_CRYSTAL_RING_MOUNT_ID);
    assert.equal(state.artSrc, LOTUS_CRYSTAL_RING_ART_SRC);
    assert.equal(state.artReady, false);
    assert.equal(state.rendersPlaceholder, false);
    assert.equal(state.unlocked, true);
    assert.equal(state.ringCount, 2);
    assert.equal(lotusCrystalRingMountState(null).ringCount, 0);
    assert.equal(lotusCrystalRingMountState({ ringCount: -3 }).ringCount, 0);
  });

  it('chrome and Where you are draw no ring placeholder while the real art is absent', () => {
    assert.equal(
      fs.existsSync(new URL('../public/textures/lotus-crystal-ring.png', import.meta.url)),
      false
    );
    const chrome = read('./LotusPondChrome.js');
    const detail = read('./GrowthJourneyDetailUI.js');
    // The reserved mount id is only a constant; nothing creates that element.
    assert.equal(chrome.includes("getElementById('" + LOTUS_CRYSTAL_RING_MOUNT_ID), false);
    assert.equal(detail.includes(LOTUS_CRYSTAL_RING_MOUNT_ID), false);
    for (const src of [chrome, detail]) {
      assert.equal(/createElementNS\(/.test(src), false);
      assert.equal(/lotus-crystal-ring-placeholder|crystal-ring-outline/.test(src), false);
    }
  });
});
