/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MENU_FAVORITES_EMPTY_COPY,
  MENU_FAVORITES_EMPTY_TESTID,
  createMenuFavoritesEmptyState,
  menuFavoritesEmptyCopy,
  shouldShowMenuFavoritesEmptyState
} from './menuFavoritesEmptyState.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');

const entries = [
  { kind: 'group-label', labelKey: 'MENU_GROUP_PRACTICE' },
  { proxy: 'companion' },
  { proxy: 'sound' }
];

test('U7-3: standalone My Favorites sheet with no favorites shows the empty state', () => {
  assert.equal(
    shouldShowMenuFavoritesEmptyState({
      radialListOnly: true,
      activeListGroup: 'MENU_GROUP_MY_FAVORITES',
      entries,
      favoriteIds: []
    }),
    true
  );
});

test('U7-3: saved favorites that no longer resolve also show the empty state', () => {
  assert.equal(
    shouldShowMenuFavoritesEmptyState({
      radialListOnly: true,
      activeListGroup: 'MENU_GROUP_MY_FAVORITES',
      entries,
      favoriteIds: ['gone-proxy']
    }),
    true
  );
});

test('U7-3: non-empty favorites, other groups and the root menu never show it', () => {
  assert.equal(
    shouldShowMenuFavoritesEmptyState({
      radialListOnly: true,
      activeListGroup: 'MENU_GROUP_MY_FAVORITES',
      entries,
      favoriteIds: ['companion']
    }),
    false
  );
  assert.equal(
    shouldShowMenuFavoritesEmptyState({
      radialListOnly: true,
      activeListGroup: 'MENU_GROUP_PREFERENCES',
      entries,
      favoriteIds: []
    }),
    false
  );
  assert.equal(
    shouldShowMenuFavoritesEmptyState({
      radialListOnly: false,
      activeListGroup: null,
      entries,
      favoriteIds: []
    }),
    false
  );
});

test('U7-3: empty-state copy is gentle and localized in en / zh / ja', () => {
  assert.equal(menuFavoritesEmptyCopy('en'), MENU_FAVORITES_EMPTY_COPY.en);
  assert.equal(menuFavoritesEmptyCopy('zh'), MENU_FAVORITES_EMPTY_COPY.zh);
  assert.equal(menuFavoritesEmptyCopy('zh-CN'), MENU_FAVORITES_EMPTY_COPY.zh);
  assert.equal(menuFavoritesEmptyCopy('ja'), MENU_FAVORITES_EMPTY_COPY.ja);
  assert.equal(menuFavoritesEmptyCopy(undefined), MENU_FAVORITES_EMPTY_COPY.en);
  assert.equal(menuFavoritesEmptyCopy('fr'), MENU_FAVORITES_EMPTY_COPY.en);
  for (const text of Object.values(MENU_FAVORITES_EMPTY_COPY)) {
    assert.ok(text.length > 0);
    assert.doesNotMatch(text, /MENU_|undefined|null|error/i);
  }
  assert.match(MENU_FAVORITES_EMPTY_COPY.zh, /[\u4e00-\u9fff]/);
  assert.match(MENU_FAVORITES_EMPTY_COPY.ja, /[\u3040-\u30ff]/);
  assert.notEqual(MENU_FAVORITES_EMPTY_COPY.ja, MENU_FAVORITES_EMPTY_COPY.en);
});

test('U7-3: empty-state element carries a stable test id and the localized text', () => {
  const make = (tag) => ({
    tag,
    children: [],
    attrs: {},
    dataset: {},
    style: {},
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    },
    appendChild(c) {
      this.children.push(c);
      return c;
    }
  });
  const li = createMenuFavoritesEmptyState({ createElement: make }, 'ja');
  assert.equal(li.dataset.testid, MENU_FAVORITES_EMPTY_TESTID);
  assert.equal(li.children.length, 1);
  assert.equal(li.children[0].textContent, MENU_FAVORITES_EMPTY_COPY.ja);
  assert.equal(li.children[0].attrs.role, 'status');
});

test('U7-3: WideIdleMoreMenu appends the empty state after rendering the list', () => {
  const src = read('WideIdleMoreMenu.js');
  assert.match(src, /shouldShowMenuFavoritesEmptyState\(\{/);
  assert.match(src, /createMenuFavoritesEmptyState\(document, getLocale\(\)\)/);
});

test('error copy rule: presence signals delete status uses unified notice-box tokens', () => {
  const src = read('PresenceSignalsPanelUI.js');
  assert.match(src, /classList\?\.toggle\?\.\('samatia-notice-box', Boolean\(this\._statusText\)\)/);
  assert.match(src, /classList\?\.toggle\?\.\('samatia-notice-error', Boolean\(this\._statusText\)\)/);
});

test('error copy rule: open-ended nudge save-failure line uses unified notice-box tokens', () => {
  const src = read('OpenEndedNudgeUI.js');
  assert.match(
    src,
    /fail\.className = 'open-ended-nudge__fail samatia-notice-box samatia-notice-error'/
  );
});

test('error copy rule: input rhythm failure / denied status uses notice-box tokens only on errors', () => {
  const src = read('InputRhythmPreferenceUI.js');
  assert.match(src, /this\._saveFailed === true \|\|/);
  assert.match(src, /classList\?\.toggle\?\.\('samatia-notice-box', statusIsError\)/);
  assert.match(src, /classList\?\.toggle\?\.\('samatia-notice-error', statusIsError\)/);
});
