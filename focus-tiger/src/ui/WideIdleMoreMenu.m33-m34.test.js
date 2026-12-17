/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  injectMenuFavoritesSection,
  shouldInjectMenuFavoritesForList,
  writeMenuFavoritesState
} from '../core/menuFavoritesStore.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');

function memoryStorage() {
  /** @type {Record<string, string>} */
  const data = {};
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    removeItem(key) {
      delete data[key];
    }
  };
}

describe('M-33 flat remembers expanded secondary groups in-session', () => {
  it('keeps a session memory set and restores it on full flat openMenu', () => {
    assert.match(src, /_rememberedFlatExpandedGroups/);
    assert.match(
      src,
      /if \(!this\._rememberedFlatExpandedGroups\) \{[\s\S]*DEFAULT_EXPANDED_MENU_GROUPS/
    );
    assert.match(
      src,
      /if \(!this\._homeRailListOnly\) \{[\s\S]*_expandedGroups = new Set\(this\._rememberedFlatExpandedGroups\)/
    );
    assert.match(
      src,
      /if \(this\._menuFlat && !this\._homeRailListOnly\) \{[\s\S]*_rememberedFlatExpandedGroups = new Set\(this\._expandedGroups\)/
    );
    const closeIdx = src.indexOf('closeMenu() {');
    const closeBody = src.slice(closeIdx, closeIdx + 500);
    assert.doesNotMatch(closeBody, /_expandedGroups\s*=/);
    assert.doesNotMatch(closeBody, /_rememberedFlatExpandedGroups\s*=/);
  });
});

describe('M-34 standalone Preferences hides My Favorites and keeps original groups', () => {
  it('wires shouldInjectMenuFavoritesForList before injectMenuFavoritesSection', () => {
    assert.match(src, /shouldInjectMenuFavoritesForList/);
    const injectIdx = src.indexOf('injectMenuFavoritesSection(entries, storage)');
    const helperIdx = src.indexOf('shouldInjectMenuFavoritesForList({');
    assert.ok(helperIdx > 0 && helperIdx < injectIdx);
  });

  it('root menu still injects My Favorites; Preferences standalone does not', () => {
    assert.equal(
      shouldInjectMenuFavoritesForList({
        radialListOnly: false,
        activeListGroup: null
      }),
      true
    );
    assert.equal(
      shouldInjectMenuFavoritesForList({
        radialListOnly: true,
        activeListGroup: 'MENU_GROUP_PREFERENCES'
      }),
      false
    );
    assert.equal(
      shouldInjectMenuFavoritesForList({
        radialListOnly: true,
        activeListGroup: 'MENU_GROUP_MY_FAVORITES'
      }),
      true
    );

    const storage = memoryStorage();
    writeMenuFavoritesState({ itemIds: ['account'] }, storage);
    const base = [
      { kind: 'group-label', labelKey: 'MENU_GROUP_PREFERENCES' },
      {
        kind: 'item',
        proxy: 'account',
        labelKey: 'ACCOUNT_MENU_LABEL'
      },
      { kind: 'group-label', labelKey: 'MENU_GROUP_PRACTICE' },
      {
        kind: 'item',
        proxy: 'daily-quote',
        labelKey: 'DAILY_QUOTE_MENU_LABEL'
      }
    ];

    const root = injectMenuFavoritesSection(base, storage);
    assert.equal(root[0].labelKey, 'MENU_GROUP_MY_FAVORITES');
    assert.ok(root.some((row) => row.proxy === 'account'));
    const prefBlockStart = root.findIndex(
      (row) => row.labelKey === 'MENU_GROUP_PREFERENCES'
    );
    const prefBlockEnd = root.findIndex(
      (row, index) => index > prefBlockStart && row.kind === 'group-label'
    );
    const prefRows = root.slice(
      prefBlockStart + 1,
      prefBlockEnd === -1 ? undefined : prefBlockEnd
    );
    assert.equal(
      prefRows.some((row) => row.proxy === 'account'),
      false
    );

    const standalone = shouldInjectMenuFavoritesForList({
      radialListOnly: true,
      activeListGroup: 'MENU_GROUP_PREFERENCES'
    })
      ? injectMenuFavoritesSection(base, storage)
      : base;
    assert.equal(
      standalone.some((row) => row.labelKey === 'MENU_GROUP_MY_FAVORITES'),
      false
    );
    assert.ok(standalone.some((row) => row.proxy === 'account'));
  });
});
