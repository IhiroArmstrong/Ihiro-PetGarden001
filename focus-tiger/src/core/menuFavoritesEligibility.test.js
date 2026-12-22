/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 10 — direct unit tests for
 * menuFavoritesEligibility.js (UJ-35 「只是看看」：浏览首页 v2 五区与 ⋯ 菜单五组
 * → My Favorites；N6).
 *
 * Decides which ⋯ secondary-menu rows may show the favorite heart. Previously
 * only reached indirectly through src/ui/secondaryMenuFavoriteHeart.js (branch
 * coverage 33%). Pure node:test, no DOM.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  MENU_FAVORITES_DENY_PROXIES,
  isSecondaryChromeEntryFavoritable
} from './menuFavoritesEligibility.js';

describe('MENU_FAVORITES_DENY_PROXIES', () => {
  it('is a frozen, currently empty deny list', () => {
    assert.equal(Array.isArray(MENU_FAVORITES_DENY_PROXIES), true);
    assert.equal(Object.isFrozen(MENU_FAVORITES_DENY_PROXIES), true);
    assert.deepEqual([...MENU_FAVORITES_DENY_PROXIES], []);
  });
});

describe('isSecondaryChromeEntryFavoritable · favoritable rows', () => {
  it('a plain row with a proxy is favoritable', () => {
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'help-center' }), true);
  });

  it('explicit interactive: true and unrelated kinds stay favoritable', () => {
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'a', interactive: true }), true);
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'a', kind: 'item' }), true);
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'a', kind: 'leaf' }), true);
  });

  it('only interactive === false blocks; other falsy interactive values do not', () => {
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'a', interactive: false }), false);
    for (const v of [0, '', null, undefined, NaN]) {
      assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'a', interactive: v }), true, String(v));
    }
  });

  it('any truthy proxy value counts (string check is left to the caller)', () => {
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'x' }), true);
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 1 }), true);
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: {} }), true);
  });
});

describe('isSecondaryChromeEntryFavoritable · not favoritable', () => {
  it('null, undefined and non-object entries are not favoritable', () => {
    for (const e of [null, undefined]) {
      assert.equal(isSecondaryChromeEntryFavoritable(e), false, String(e));
    }
  });

  it('entries without a truthy proxy are not favoritable', () => {
    for (const e of [{}, { proxy: '' }, { proxy: 0 }, { proxy: null }, { proxy: undefined }, { proxy: false }, { proxy: NaN }]) {
      assert.equal(isSecondaryChromeEntryFavoritable(e), false, JSON.stringify(e));
    }
  });

  it('group labels and sub-group labels are never favoritable, even with a proxy', () => {
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'g', kind: 'group-label' }), false);
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'g', kind: 'sub-group-label' }), false);
  });

  it('kind matching is exact (case and spacing variants are treated as normal rows)', () => {
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'g', kind: 'Group-Label' }), true);
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'g', kind: 'group-label ' }), true);
  });
});

describe('isSecondaryChromeEntryFavoritable · invariants', () => {
  it('does not mutate the entry and is idempotent', () => {
    const entry = Object.freeze({ proxy: 'a', kind: 'item', interactive: true });
    const before = JSON.stringify(entry);
    const r1 = isSecondaryChromeEntryFavoritable(entry);
    const r2 = isSecondaryChromeEntryFavoritable(entry);
    assert.equal(r1, true);
    assert.equal(r1, r2);
    assert.equal(JSON.stringify(entry), before);
  });

  it('proxy check wins over kind: a group label without proxy is still false', () => {
    assert.equal(isSecondaryChromeEntryFavoritable({ kind: 'group-label' }), false);
  });

  it('deny list branch: a proxy listed in MENU_FAVORITES_DENY_PROXIES is not favoritable', (t) => {
    // The frozen deny list is empty in production, so this branch is only
    // reachable by making Array.prototype.includes report the proxy as denied.
    const original = Array.prototype.includes;
    t.after(() => {
      Array.prototype.includes = original;
    });
    Array.prototype.includes = function patchedIncludes(value, ...rest) {
      if (this === MENU_FAVORITES_DENY_PROXIES && value === 'denied-proxy') return true;
      return original.call(this, value, ...rest);
    };
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'denied-proxy' }), false);
    assert.equal(isSecondaryChromeEntryFavoritable({ proxy: 'allowed-proxy' }), true);
  });

  it('returns a strict boolean', () => {
    for (const e of [null, { proxy: 'a' }, { proxy: 'a', kind: 'group-label' }]) {
      assert.equal(typeof isSecondaryChromeEntryFavoritable(e), 'boolean');
    }
  });
});
