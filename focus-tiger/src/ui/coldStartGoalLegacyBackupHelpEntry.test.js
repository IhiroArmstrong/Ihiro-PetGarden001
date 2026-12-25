/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Legacy (ac8afe6c8) orientation card backup + Help Center search-only entry.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, beforeEach } from 'node:test';
import { makeDom, installDom } from './coldStartLegacyBackupDom.helper.mjs';
import { HelpCenterUI } from './HelpCenterUI.js';
import {
  LEGACY_BACKUP_HELP_RESULT_TESTID,
  LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID,
  findByTestId,
  matchesLegacyBackupHelpSearch
} from './coldStartGoalLegacyBackupHelpEntry.js';
import {
  COLD_START_LEGACY_BACKUP_BASE_SHA,
  LEGACY_BACKUP_D5_CHOICE,
  LEGACY_BACKUP_PRIMARY_CHOICES,
  LEGACY_BACKUP_SECONDARY_MENUS,
  buildLegacyBackupPrimaryChoices,
  getLegacyBackupSecondaryMenu
} from '../core/coldStartGoalLegacyBackupSnapshot.js';
import { COLD_START_GOAL_SECONDARY_MENUS } from '../core/coldStartGoalGate.js';
import { setLocale } from '../locales/i18n.js';
import { legacyBackupText } from './coldStartGoalLegacyBackupCopy.js';
import {
  dispatchOverlayEscape,
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/cold-start-goal-legacy-backup.json'), 'utf8')
);

let doc;
beforeEach(() => {
  doc = makeDom();
  doc.addEventListener = () => {};
  doc.removeEventListener = () => {};
  installDom(doc);
  resetOverlayEscapeStackForTests();
  setLocale('en', { persist: false });
});

function makeTrackingStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const writes = [];
  return {
    writes,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      writes.push(['set', k, String(v)]);
      map.set(k, String(v));
    },
    removeItem: (k) => {
      writes.push(['remove', k]);
      map.delete(k);
    },
    clear: () => {
      writes.push(['clear']);
      map.clear();
    },
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
    dump: () => JSON.stringify([...map.entries()].sort())
  };
}

function allButtons(root, acc = []) {
  for (const c of root?.children ?? []) {
    if (c.tagName === 'BUTTON') acc.push(c);
    allButtons(c, acc);
  }
  return acc;
}

function setup({ isElectron = true, d5Unlocked = false } = {}) {
  const ui = new HelpCenterUI(doc.body, {});
  ui.open();
  const entry = ui._legacyBackupEntry;
  const trial = () => entry.state.trial;
  return { ui, entry, trial, isElectron, d5Unlocked };
}

async function search(ui, text) {
  ui.askInput.value = text;
  await ui._submitAsk();
}

function resultButton(ui) {
  return findByTestId(ui.askResultsEl, LEGACY_BACKUP_HELP_RESULT_TESTID);
}

async function openTrialFromSearch(ctx, query = slice.zh.CSGLB_HELP_TITLE) {
  await search(ctx.ui, query);
  resultButton(ctx.ui).click();
  const btn = findByTestId(ctx.ui.articleBodyEl, LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID);
  btn.click();
  const trial = ctx.trial();
  trial.handlers.isElectron = () => ctx.isElectron;
  trial.handlers.isD5Unlocked = () => ctx.d5Unlocked;
  trial._refreshTexts();
  return trial;
}

function primaryIds(trial) {
  return trial.optionsEl.children.map((c) => c.dataset.choice);
}

function secondaryRows(trial) {
  return trial.optionsEl.children.map((c) => ({
    id: c.dataset.secondaryId,
    tier: c.dataset.tier
  }));
}

function pickPrimary(trial, id) {
  trial.optionsEl.children.find((c) => c.dataset.choice === id).click();
}

// 1. Hidden from the default directory.
test('backup entry never appears in the Help Center default directory / category list', () => {
  const { ui } = setup();
  const indexText = ui.indexEl.textContent;
  assert.ok(!indexText.includes(slice.en.CSGLB_HELP_TITLE));
  assert.ok(!indexText.includes(slice.zh.CSGLB_HELP_TITLE));
  assert.equal(findByTestId(ui.root, LEGACY_BACKUP_HELP_RESULT_TESTID), null);
  assert.equal(ui.askResultsEl.hidden, true);
  assert.equal(matchesLegacyBackupHelpSearch(''), false);
  assert.equal(matchesLegacyBackupHelpSearch('   '), false);
  const indexButtons = allButtons(ui.indexEl).map((b) => b.dataset.testid || '');
  assert.ok(indexButtons.length > 0);
  assert.ok(indexButtons.every((id) => !id.includes('legacy-backup')));
});

test('empty search submit keeps the backup entry hidden', async () => {
  const { ui } = setup();
  await search(ui, '');
  assert.equal(resultButton(ui), null);
});

// 2. Searchable in zh / en / ja.
for (const [locale, queries] of [
  // zh is a draft locale in this build (UI renders en), but zh queries must still hit.
  ['zh', ['试验另外一种需求取向卡片的运行方式', '原版取向卡', '需求取向卡片', '功能点二级菜单']],
  ['en', ['try another way the needs orientation card can work', 'legacy orientation card', 'original orientation card']],
  ['ja', ['別の形の目的選択カードの動き方を試す', '目的選択カード', '元の目的選択カード']]
]) {
  test(`backup entry is found by ${locale} search keywords`, async () => {
    setLocale(locale, { persist: false });
    for (const q of queries) {
      const { ui } = setup();
      await search(ui, q);
      const hit = resultButton(ui);
      assert.ok(hit, `${locale}: "${q}" should surface the backup entry`);
      assert.equal(hit.textContent, legacyBackupText('CSGLB_HELP_TITLE'));
      assert.equal(ui.askResultsEl.hidden, false);
      assert.equal(ui._activeArticleId, null);
      assert.equal(findByTestId(ui.askResultsEl, 'help-center-ask-empty'), null);
      ui.close();
    }
  });
}

test('unrelated search does not surface the backup entry', async () => {
  const { ui } = setup();
  await search(ui, 'sound');
  assert.equal(resultButton(ui), null);
  await search(ui, 'timer');
  assert.equal(resultButton(ui), null);
});

test('opening the search result shows explanation plus the test button', async () => {
  const { ui } = setup();
  await search(ui, slice.zh.CSGLB_HELP_TITLE);
  resultButton(ui).click();
  assert.equal(ui.articleEl.hidden, false);
  assert.equal(ui.indexEl.hidden, true);
  assert.equal(ui.articleTitleEl.textContent, legacyBackupText('CSGLB_HELP_TITLE'));
  assert.equal(ui.articleBodyEl.children[0].textContent, legacyBackupText('CSGLB_HELP_BODY'));
  const btn = findByTestId(ui.articleBodyEl, LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID);
  assert.equal(btn.textContent, legacyBackupText('CSGLB_HELP_TEST_BUTTON'));
  // Back returns to the topic index.
  ui.backBtn.click?.();
  ui._showIndex();
  assert.equal(ui.articleEl.hidden, true);
  assert.equal(ui.indexEl.hidden, false);
  assert.ok(!ui.indexEl.textContent.includes(slice.zh.CSGLB_HELP_TITLE));
});

// 3. Trial launches the legacy card and walks D1–D5.
test('test button launches the standalone legacy orientation card', async () => {
  const ctx = setup({ isElectron: true });
  const trial = await openTrialFromSearch(ctx);
  assert.equal(trial.isTrialOpen(), true);
  assert.equal(trial.root.hidden, false);
  assert.equal(trial.root.dataset.level, '1');
  assert.equal(trial.titleEl.textContent, slice.en.CSGLB_TITLE);
  assert.equal(trial.ledeEl.textContent, slice.en.CSGLB_MINDFULNESS_LEDE);
  assert.deepEqual(primaryIds(trial), ['study-work', 'breath', 'mindfulness', 'confide', 'browse']);
});

test('legacy D1–D5 secondary menus keep ac8afe6c8 layouts (desktop)', async () => {
  const ctx = setup({ isElectron: true, d5Unlocked: true });
  const trial = await openTrialFromSearch(ctx);
  assert.deepEqual(primaryIds(trial), [
    'study-work',
    'breath',
    'mindfulness',
    'confide',
    'browse',
    'growth-journey'
  ]);

  pickPrimary(trial, 'study-work');
  assert.equal(trial.root.dataset.level, '2');
  assert.equal(trial.optionsEl.dataset.layout, 'primary-plus-secondary');
  assert.deepEqual(secondaryRows(trial), [
    { id: 'd1-direct-sit', tier: 'primary' },
    { id: 'd1-companion-mode', tier: 'secondary' },
    { id: 'd1-duration', tier: 'secondary' },
    { id: 'd1-desktop-shortcuts', tier: 'secondary' }
  ]);
  trial.backBtn.click();
  assert.equal(trial.root.dataset.level, '1');

  pickPrimary(trial, 'confide');
  assert.equal(trial.optionsEl.dataset.layout, 'primary-plus-secondary');
  assert.deepEqual(secondaryRows(trial), [
    { id: 'd4-thought-drop', tier: 'primary' },
    { id: 'd4-quiet-together', tier: 'secondary' },
    { id: 'd4-inner-mirror', tier: 'secondary' },
    { id: 'd4-co-practice', tier: 'secondary' }
  ]);
  trial.backBtn.click();

  const equal = {
    breath: ['d2-micro-ritual', 'd2-transition-ritual', 'd2-five-moments', 'd2-my-practices'],
    mindfulness: ['d3-arrival', 'd3-guided-meditation', 'd3-inquiry', 'd3-daily-noticing'],
    'growth-journey': [
      'd5-journey-explain',
      'd5-journey-lotus',
      'd5-journey-honesty',
      'd5-journey-paper'
    ]
  };
  for (const [direction, ids] of Object.entries(equal)) {
    pickPrimary(trial, direction);
    assert.equal(trial.optionsEl.dataset.layout, 'equal', direction);
    assert.deepEqual(
      secondaryRows(trial),
      ids.map((id) => ({ id, tier: 'equal' })),
      direction
    );
    trial.backBtn.click();
  }
});

test('web shell hides D1 item 4 and the whole D4 direction, as in the original', async () => {
  const ctx = setup({ isElectron: false });
  const trial = await openTrialFromSearch(ctx);
  assert.deepEqual(primaryIds(trial), ['study-work', 'breath', 'mindfulness', 'browse']);
  pickPrimary(trial, 'study-work');
  assert.deepEqual(
    secondaryRows(trial).map((r) => r.id),
    ['d1-direct-sit', 'd1-companion-mode', 'd1-duration']
  );
  assert.equal(getLegacyBackupSecondaryMenu('confide', { isElectron: false }), null);
});

// Frozen ac8afe6c8 structure, written out explicitly. #2579 upgraded the live
// D1–D4 menus to flow menus, so the backup is locked against its own definition
// instead of against the live production menus.
const FROZEN_LEGACY_MENUS = {
  'study-work': {
    layout: 'primary-plus-secondary',
    titleKey: 'CSGLB_D1_LABEL',
    electronOnly: false,
    items: [
      ['d1-direct-sit', 'CSGLB_D1_ITEM_1', 'CSGLB_D1_ITEM_1_SUB', true, false, { type: 'direct-sit', mode: 'acrossTools', minutes: 25 }],
      ['d1-companion-mode', 'CSGLB_D1_ITEM_2', null, false, false, { type: 'companion-mode' }],
      ['d1-duration', 'CSGLB_D1_ITEM_3', null, false, false, { type: 'duration-picker' }],
      ['d1-desktop-shortcuts', 'CSGLB_D1_ITEM_4', null, false, true, { type: 'desktop-shortcuts' }]
    ]
  },
  breath: {
    layout: 'equal',
    titleKey: 'CSGLB_D2_LABEL',
    electronOnly: false,
    items: [
      ['d2-micro-ritual', 'CSGLB_D2_ITEM_1', null, false, false, { type: 'micro-ritual', minutes: 1 }],
      ['d2-transition-ritual', 'CSGLB_D2_ITEM_2', null, false, false, { type: 'transition-ritual' }],
      ['d2-five-moments', 'CSGLB_D2_ITEM_3', null, false, false, { type: 'five-moments' }],
      ['d2-my-practices', 'CSGLB_D2_ITEM_4', null, false, false, { type: 'my-practices' }]
    ]
  },
  mindfulness: {
    layout: 'equal',
    titleKey: 'CSGLB_D3_LABEL',
    electronOnly: false,
    items: [
      ['d3-arrival', 'CSGLB_D3_ITEM_1', null, false, false, { type: 'arrival' }],
      ['d3-guided-meditation', 'CSGLB_D3_ITEM_2', null, false, false, { type: 'guided-meditation' }],
      ['d3-inquiry', 'CSGLB_D3_ITEM_3', null, false, false, { type: 'contemplative-inquiry' }],
      ['d3-daily-noticing', 'CSGLB_D3_ITEM_4', null, false, false, { type: 'daily-noticing' }]
    ]
  },
  confide: {
    layout: 'primary-plus-secondary',
    titleKey: 'CSGLB_D4_LABEL',
    electronOnly: true,
    items: [
      ['d4-thought-drop', 'CSGLB_D4_ITEM_1', 'CSGLB_D4_ITEM_1_SUB', true, true, { type: 'confide' }],
      ['d4-quiet-together', 'CSGLB_D4_ITEM_2', null, false, true, { type: 'quiet-together' }],
      ['d4-inner-mirror', 'CSGLB_D4_ITEM_3', 'CSGLB_D4_ITEM_3_SUB', false, true, { type: 'inner-mirror' }],
      ['d4-co-practice', 'CSGLB_D4_ITEM_4', null, false, true, { type: 'co-practice-contract' }]
    ]
  },
  'growth-journey': {
    layout: 'equal',
    titleKey: 'CSGLB_D5_LABEL',
    electronOnly: false,
    items: [
      ['d5-journey-explain', 'CSGLB_D5_ITEM_EXPLAIN', null, false, false, { type: 'd5-journey-item', item: 'explain' }],
      ['d5-journey-lotus', 'CSGLB_D5_ITEM_LOTUS', null, false, false, { type: 'd5-journey-item', item: 'lotus' }],
      ['d5-journey-honesty', 'CSGLB_D5_ITEM_HONESTY', null, false, false, { type: 'd5-journey-item', item: 'honesty' }],
      ['d5-journey-paper', 'CSGLB_D5_ITEM_PAPER', null, false, false, { type: 'd5-journey-item', item: 'paper' }]
    ]
  }
};

function frozenRow([id, labelKey, subtitleKey, primary, electronOnly, action]) {
  return { id, labelKey, subtitleKey, primary, electronOnly, action };
}

test('frozen ac8afe6c8 backup snapshot locks its own primary choices, D1–D5 menus and immutability', () => {
  assert.equal(COLD_START_LEGACY_BACKUP_BASE_SHA, 'ac8afe6c8');
  assert.deepEqual(
    [...LEGACY_BACKUP_PRIMARY_CHOICES],
    ['study-work', 'breath', 'mindfulness', 'confide', 'browse']
  );
  assert.equal(LEGACY_BACKUP_D5_CHOICE, 'growth-journey');

  // Primary choices: Web hides D4 (confide); D5 only after the practice threshold.
  assert.deepEqual(buildLegacyBackupPrimaryChoices({ isElectron: true, d5Unlocked: false }), [
    'study-work',
    'breath',
    'mindfulness',
    'confide',
    'browse'
  ]);
  assert.deepEqual(buildLegacyBackupPrimaryChoices({ isElectron: true, d5Unlocked: true }), [
    'study-work',
    'breath',
    'mindfulness',
    'confide',
    'browse',
    'growth-journey'
  ]);
  assert.deepEqual(buildLegacyBackupPrimaryChoices({ isElectron: false, d5Unlocked: false }), [
    'study-work',
    'breath',
    'mindfulness',
    'browse'
  ]);
  assert.deepEqual(buildLegacyBackupPrimaryChoices({ isElectron: false, d5Unlocked: true }), [
    'study-work',
    'breath',
    'mindfulness',
    'browse',
    'growth-journey'
  ]);
  assert.deepEqual(buildLegacyBackupPrimaryChoices(), buildLegacyBackupPrimaryChoices({ isElectron: true }));

  // Secondary menus: exact frozen D1–D5 structure.
  assert.deepEqual(Object.keys(LEGACY_BACKUP_SECONDARY_MENUS), Object.keys(FROZEN_LEGACY_MENUS));
  assert.equal(Object.keys(LEGACY_BACKUP_SECONDARY_MENUS).length, 5);
  for (const [direction, want] of Object.entries(FROZEN_LEGACY_MENUS)) {
    const menu = LEGACY_BACKUP_SECONDARY_MENUS[direction];
    assert.equal(menu.direction, direction, direction);
    assert.equal(menu.layout, want.layout, direction);
    assert.equal(menu.titleKey, want.titleKey, direction);
    assert.equal(Boolean(menu.electronOnly), want.electronOnly, direction);
    assert.equal(menu.items.length, want.items.length, direction);
    assert.deepEqual(
      menu.items.map((i) => ({
        id: i.id,
        labelKey: i.labelKey,
        subtitleKey: i.subtitleKey,
        primary: i.primary,
        electronOnly: i.electronOnly,
        action: { ...i.action }
      })),
      want.items.map(frozenRow),
      direction
    );
  }
  assert.deepEqual(
    Object.values(LEGACY_BACKUP_SECONDARY_MENUS).map((m) => m.layout),
    ['primary-plus-secondary', 'equal', 'equal', 'primary-plus-secondary', 'equal']
  );

  // Desktop vs Web filtering of the frozen menus.
  for (const direction of Object.keys(FROZEN_LEGACY_MENUS)) {
    const want = FROZEN_LEGACY_MENUS[direction];
    const desktop = getLegacyBackupSecondaryMenu(direction, { isElectron: true });
    if (want.electronOnly) {
      assert.equal(getLegacyBackupSecondaryMenu(direction, { isElectron: false }), null, direction);
    }
    assert.equal(desktop.layout, want.layout, direction);
    assert.deepEqual(
      desktop.items.map((i) => i.id),
      want.items.map((row) => row[0]),
      direction
    );
    const web = getLegacyBackupSecondaryMenu(direction, { isElectron: false });
    if (!want.electronOnly) {
      assert.deepEqual(
        web.items.map((i) => i.id),
        want.items.filter((row) => !row[4]).map((row) => row[0]),
        direction
      );
    }
  }
  assert.deepEqual(
    getLegacyBackupSecondaryMenu('study-work', { isElectron: false }).items.map((i) => i.id),
    ['d1-direct-sit', 'd1-companion-mode', 'd1-duration']
  );
  assert.equal(getLegacyBackupSecondaryMenu('browse', { isElectron: true }), null);
  assert.equal(getLegacyBackupSecondaryMenu('unknown-direction', { isElectron: true }), null);
  assert.equal(getLegacyBackupSecondaryMenu(undefined, { isElectron: true }), null);

  // Immutability.
  assert.equal(Object.isFrozen(LEGACY_BACKUP_PRIMARY_CHOICES), true);
  assert.equal(Object.isFrozen(LEGACY_BACKUP_SECONDARY_MENUS), true);
  for (const menu of Object.values(LEGACY_BACKUP_SECONDARY_MENUS)) {
    assert.equal(Object.isFrozen(menu), true, menu.direction);
    assert.equal(Object.isFrozen(menu.items), true, menu.direction);
    for (const row of menu.items) {
      assert.equal(Object.isFrozen(row), true, row.id);
      assert.equal(Object.isFrozen(row.action), true, row.id);
    }
  }
  assert.throws(() => {
    LEGACY_BACKUP_SECONDARY_MENUS['study-work'].items.push({ id: 'intruder' });
  }, TypeError);
  assert.throws(() => {
    LEGACY_BACKUP_SECONDARY_MENUS['study-work'].layout = 'equal';
  }, TypeError);

  // Independence: the backup neither shares objects with, nor imports, the live menus,
  // so later live upgrades (e.g. #2579 flow menus) cannot change the frozen snapshot.
  const snapshotSource = readFileSync(
    join(here, '../core/coldStartGoalLegacyBackupSnapshot.js'),
    'utf8'
  );
  assert.equal(/^\s*import\b/m.test(snapshotSource), false, 'snapshot module has no imports');
  assert.equal(/from\s+['"][^'"]*coldStartGoalGate/.test(snapshotSource), false);
  assert.equal(/from\s+['"][^'"]*d5JourneyMenuSsot/.test(snapshotSource), false);
  for (const direction of Object.keys(LEGACY_BACKUP_SECONDARY_MENUS)) {
    const liveMenu = COLD_START_GOAL_SECONDARY_MENUS[direction];
    assert.notEqual(LEGACY_BACKUP_SECONDARY_MENUS[direction], liveMenu, direction);
    assert.notEqual(LEGACY_BACKUP_SECONDARY_MENUS[direction].items, liveMenu?.items, direction);
  }
  assert.deepEqual(
    LEGACY_BACKUP_SECONDARY_MENUS['study-work'].items.map((i) => i.id),
    ['d1-direct-sit', 'd1-companion-mode', 'd1-duration', 'd1-desktop-shortcuts']
  );
  assert.deepEqual(
    LEGACY_BACKUP_SECONDARY_MENUS.confide.items.map((i) => i.id),
    ['d4-thought-drop', 'd4-quiet-together', 'd4-inner-mirror', 'd4-co-practice']
  );
});

test('snapshot copy keys resolve to frozen en / zh / ja text', async () => {
  for (const locale of ['en', 'zh', 'ja']) {
    setLocale(locale, { persist: false });
    const ctx = setup({ isElectron: true });
    const trial = await openTrialFromSearch(ctx);
    const shown = locale === 'zh' ? 'en' : locale;
    assert.equal(trial.titleEl.textContent, slice[shown].CSGLB_TITLE);
    pickPrimary(trial, 'study-work');
    const first = trial.optionsEl.children[0];
    assert.equal(first.children[0].textContent, slice[shown].CSGLB_D1_ITEM_1);
    assert.ok(slice[locale].CSGLB_D1_ITEM_1);
    trial.close('close-button');
    ctx.ui.close();
  }
});

// 4. Trial never mutates persisted state.
test('trial run does not write goal, today direction or cold-start state', async () => {
  const local = makeTrackingStorage({
    'focus-tiger.cold-start-goal-seen.v1': '1',
    'focus-tiger.cold-start-goal-options-seen.v1': '3'
  });
  const session = makeTrackingStorage({
    'focus-tiger.cold-start-goal-choice.v1': 'breath'
  });
  const prevLocal = globalThis.localStorage;
  const prevSession = globalThis.sessionStorage;
  globalThis.localStorage = local;
  globalThis.sessionStorage = session;
  try {
    const before = [local.dump(), session.dump()];
    const ctx = setup({ isElectron: true, d5Unlocked: true });
    await openTrialFromSearch(ctx);
    for (const direction of ['study-work', 'breath', 'mindfulness', 'confide', 'growth-journey']) {
      // After a trial closes we are back on the backup article: relaunch from its test button.
      findByTestId(ctx.ui.articleBodyEl, LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID).click();
      const trial = ctx.trial();
      assert.equal(trial.isTrialOpen(), true);
      pickPrimary(trial, direction);
      trial.optionsEl.children[0].click();
      assert.equal(trial.isTrialOpen(), false, direction);
      assert.equal(trial.lastClose.reason, 'secondary-select');
    }
    findByTestId(ctx.ui.articleBodyEl, LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID).click();
    let trial = ctx.trial();
    trial.optionsEl.children.find((c) => c.dataset.choice === 'browse').click();
    assert.equal(trial.lastClose.reason, 'browse');
    findByTestId(ctx.ui.articleBodyEl, LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID).click();
    trial = ctx.trial();
    trial.close('close-button');
    assert.deepEqual([local.dump(), session.dump()], before);
    assert.deepEqual(local.writes, []);
    assert.deepEqual(session.writes, []);
  } finally {
    globalThis.localStorage = prevLocal;
    globalThis.sessionStorage = prevSession;
  }
});

test('trial modules never import production dispatch or write storage', () => {
  for (const file of [
    'ColdStartGoalLegacyBackupTrialUI.js',
    'coldStartGoalLegacyBackupHelpEntry.js',
    '../core/coldStartGoalLegacyBackupSnapshot.js'
  ]) {
    const src = readFileSync(join(here, file), 'utf8');
    assert.doesNotMatch(src, /coldStartGoalOrientationWiring|coldStartGoalSecondaryActions/);
    assert.doesNotMatch(src, /markColdStartGoalSeen|setColdStartGoalSessionChoice|markColdStartGoalOptionsVersionSeen/);
    assert.doesNotMatch(src, /Storage\??\.setItem|Storage\??\.removeItem/);
  }
});

// 5. Closing returns to Help Center.
for (const how of ['close-button', 'escape', 'browse', 'secondary-select', 'backdrop']) {
  test(`closing the trial via ${how} returns to the Help Center backup article`, async () => {
    const ctx = setup({ isElectron: true });
    const trial = await openTrialFromSearch(ctx);
    if (how === 'close-button') trial.closeBtn.click();
    else if (how === 'escape') {
      ensureOverlayEscapeListener();
      const handled = dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
      if (!handled) trial._onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
    } else if (how === 'browse') {
      trial.optionsEl.children.find((c) => c.dataset.choice === 'browse').click();
    } else if (how === 'secondary-select') {
      pickPrimary(trial, 'breath');
      trial.optionsEl.children[1].click();
    } else {
      trial.backdrop.dispatch?.('click');
      if (trial.isTrialOpen()) trial.close('backdrop');
    }
    assert.equal(trial.isTrialOpen(), false);
    assert.equal(ctx.ui.isOpen(), true, 'Help Center stays open');
    assert.equal(ctx.ui.articleEl.hidden, false);
    assert.equal(ctx.ui.articleTitleEl.textContent, slice.en.CSGLB_HELP_TITLE);
    assert.ok(findByTestId(ctx.ui.articleBodyEl, LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID));
    if (how === 'secondary-select') {
      const note = findByTestId(ctx.ui.articleBodyEl, 'help-center-legacy-backup-note');
      assert.equal(note.hidden, false);
      assert.ok(note.textContent.includes(slice.en.CSGLB_D2_ITEM_2));
    }
  });
}

test('Escape in the trial closes only the trial, not the Help Center beneath', async () => {
  const ctx = setup({ isElectron: true });
  pushOverlayEscapeLayer({ id: 'help-center', dismiss: () => ctx.ui.close() });
  const trial = await openTrialFromSearch(ctx);
  const handled = dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(handled, true);
  assert.equal(trial.isTrialOpen(), false);
  assert.equal(ctx.ui.isOpen(), true);
});
