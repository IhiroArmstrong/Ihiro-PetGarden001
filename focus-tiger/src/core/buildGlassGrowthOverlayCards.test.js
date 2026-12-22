/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 9 — direct unit tests for
 * buildGlassGrowthOverlayCards.js (growth glass overlay deck closed by
 * main.js closeGrowthOverlayCards; spans UJ-28 回看成长 / UJ-32 里程碑纪念,
 * UJ-40 珍藏与艺术收藏, UJ-44 帮助中心, UJ-46 数据主权 local-backup /
 * email-journey-restore, UJ-24 yin-memory, UJ-49 practice-study, UJ-26
 * quiet-together / focus-circle and the in-app notification center).
 *
 * The builder maps live UI instances from main.js onto the SSOT deck order in
 * glassGrowthOverlayCardRegistry.js and gives each card a close(). Pure
 * node:test with fake UI objects, no DOM.
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const CHILD_FLAG_OFF = 'FT_WAVE9_GIFT_ART_SURFACE_OFF_CHILD';

// The gift-art card is gated by the compile-time constant
// CO_PRACTICE_GIFT_ART_SURFACE_ENABLED (currently true). To exercise the
// surface-off branch without touching production code, one test re-runs this
// file in a child node process with --experimental-test-module-mocks, where the
// catalog module is mocked with the flag off. Child coverage is merged by
// NODE_V8_COVERAGE when the parent collects coverage.
if (process.env[CHILD_FLAG_OFF] === '1') {
  const { mock } = await import('node:test');
  const catalogUrl = new URL('./coPracticeGiftArtCatalog.js', import.meta.url).href;
  const realCatalog = await import(catalogUrl);
  // Node 20 (CI) reads mocked named exports from `namedExports`; the newer
  // `exports` key is ignored there and leaves the mocked module with no named
  // exports. `namedExports` is honoured by both Node 20 and newer Node.
  mock.module(catalogUrl, {
    namedExports: { ...realCatalog, CO_PRACTICE_GIFT_ART_SURFACE_ENABLED: false }
  });
}

const { buildGlassGrowthOverlayCards } = await import('./buildGlassGrowthOverlayCards.js');

import {
  GLASS_GROWTH_OVERLAY_CARD_IDS,
  MENU_PROXY_TO_GROWTH_OVERLAY_CARD_ID
} from './glassGrowthOverlayCardRegistry.js';
import { CO_PRACTICE_GIFT_ART_SURFACE_ENABLED } from './coPracticeGiftArtCatalog.js';
import {
  getInAppNotificationCenterPanelRef,
  setInAppNotificationCenterPanelRef
} from './inAppNotificationPanelRef.js';

const BACKUP_IDS = ['local-backup', 'co-practice-contract', 'email-journey-restore'];

function fakeUi(name, log, extra = {}) {
  return {
    name,
    close() {
      log.push(name);
    },
    ...extra
  };
}

/** Full fake dependency bag shaped like the object main.js passes in. */
function makeDeps(log = [], overrides = {}) {
  const ui = (n, extra) => fakeUi(n, log, extra);
  const backup = BACKUP_IDS.map((id) => {
    const u = ui(id, { closePanel: () => log.push(id) });
    return { id, ui: u, close: () => u.closePanel() };
  });
  return {
    log,
    bootMomentHosts: {
      supportYinModalUI: ui('support'),
      fiveMomentsCompassUI: ui('moments')
    },
    dailyZenQuoteCardUI: ui('quote'),
    contemplativeInquiryUI: ui('contemplative-inquiry'),
    mustardSeedSealCardUI: ui('mustard-seed'),
    practiceImprintCardUI: ui('practice-imprint'),
    coPracticeGiftArtCardUI: ui('co-practice-gift-art'),
    digitalWallpapersCardUI: ui('wallpapers'),
    artCollectionPanelUI: ui('art-collection'),
    sanctuaryUnlockUI: ui('sanctuary'),
    membershipUnlockUI: ui('membership'),
    tipJarUI: ui('tip'),
    newsletterCaptureUI: ui('newsletter'),
    confideToYinUI: ui('confide'),
    dailyNoticingUI: ui('daily-noticing'),
    zenCinemaCardUI: ui('cinema'),
    groundExerciseChoiceUI: ui('ground-exercise'),
    guidedMeditationUI: ui('guided-meditation'),
    coldStartGoalCardUI: ui('cold-start-goal'),
    whySamatiaDeckUI: ui('why-samatia-deck'),
    journeyLogUI: ui('journey'),
    helpCenterUI: ui('help-center'),
    growthJourneyDetailUI: ui('growth-journey'),
    presenceSignalsPanelUI: ui('presence'),
    getPracticeMarksPanelUI: () => practiceMarks,
    getCustomRitualsLibraryPanelUI: () => myPractices,
    yinPersonalMemoryUI: ui('yin-memory'),
    yinCoinPanelUI: ui('yin-coin'),
    preferenceBackupPanels: { overlayCards: backup },
    practiceStudyConsentPanelUI: ui('practice-study', { closePanel: () => log.push('practice-study') }),
    quietTogetherPanelUI: ui('quiet-together', { closePanel: () => log.push('quiet-together') }),
    focusCirclePanelUI: ui('focus-circle', { closePanel: () => log.push('focus-circle') }),
    inAppNotificationCenterUI: ui('in-app-notifications'),
    ...overrides
  };
}
let practiceMarks;
let myPractices;

beforeEach(() => {
  practiceMarks = fakeUi('practice-marks', []);
  myPractices = fakeUi('my-practices', []);
  setInAppNotificationCenterPanelRef(null);
});

afterEach(() => {
  setInAppNotificationCenterPanelRef(null);
});

const byId = (cards, id) => cards.find((c) => c.id === id);

describe('buildGlassGrowthOverlayCards · deck membership and order', { skip: process.env[CHILD_FLAG_OFF] === '1' }, () => {
  it('returns exactly the SSOT deck ids in registry order', () => {
    const cards = buildGlassGrowthOverlayCards(makeDeps());
    assert.deepEqual(cards.map((c) => c.id), [...GLASS_GROWTH_OVERLAY_CARD_IDS]);
    assert.equal(cards.length, 35);
  });

  it('gift-art card is present while the surface flag is on', () => {
    assert.equal(CO_PRACTICE_GIFT_ART_SURFACE_ENABLED, true);
    const cards = buildGlassGrowthOverlayCards(makeDeps());
    assert.ok(byId(cards, 'co-practice-gift-art'));
  });

  it('ids are unique and every menu-mapped growth card id is in the deck', () => {
    const ids = buildGlassGrowthOverlayCards(makeDeps()).map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of Object.values(MENU_PROXY_TO_GROWTH_OVERLAY_CARD_ID)) {
      assert.ok(ids.includes(id), id);
    }
  });

  it('every card exposes ui and a close function', () => {
    for (const card of buildGlassGrowthOverlayCards(makeDeps())) {
      assert.equal(typeof card.close, 'function', card.id);
      assert.ok('ui' in card, card.id);
    }
  });

  it('is idempotent: repeated builds give the same ids and fresh card objects', () => {
    const d = makeDeps();
    const a = buildGlassGrowthOverlayCards(d);
    const b = buildGlassGrowthOverlayCards(d);
    assert.notEqual(a, b);
    assert.deepEqual(a.map((c) => c.id), b.map((c) => c.id));
    assert.equal(byId(a, 'quote').ui, byId(b, 'quote').ui);
  });

  it('splices the preference/backup overlay cards (same objects) between yin-coin and practice-study', () => {
    const d = makeDeps();
    const cards = buildGlassGrowthOverlayCards(d);
    const ids = cards.map((c) => c.id);
    assert.deepEqual(ids.slice(ids.indexOf('yin-coin') + 1, ids.indexOf('practice-study')), BACKUP_IDS);
    BACKUP_IDS.forEach((id, i) => assert.equal(byId(cards, id), d.preferenceBackupPanels.overlayCards[i]));
  });

  it('resolves lazily-created panels through their getters', () => {
    const cards = buildGlassGrowthOverlayCards(makeDeps());
    assert.equal(byId(cards, 'practice-marks').ui, practiceMarks);
    assert.equal(byId(cards, 'my-practices').ui, myPractices);
  });

  it('reads the boot moment hosts for support and moments', () => {
    const d = makeDeps();
    const cards = buildGlassGrowthOverlayCards(d);
    assert.equal(byId(cards, 'support').ui, d.bootMomentHosts.supportYinModalUI);
    assert.equal(byId(cards, 'moments').ui, d.bootMomentHosts.fiveMomentsCompassUI);
  });
});

describe('buildGlassGrowthOverlayCards · close wiring', { skip: process.env[CHILD_FLAG_OFF] === '1' }, () => {
  it('closing every card closes each underlying UI exactly once', () => {
    const log = [];
    practiceMarks = fakeUi('practice-marks', log);
    myPractices = fakeUi('my-practices', log);
    const cards = buildGlassGrowthOverlayCards(makeDeps(log));
    for (const card of cards) card.close();
    assert.deepEqual([...log].sort(), [...GLASS_GROWTH_OVERLAY_CARD_IDS].sort());
  });

  it('close routes to the right UI (spot checks incl. closePanel-style panels)', () => {
    const log = [];
    const cards = buildGlassGrowthOverlayCards(makeDeps(log));
    for (const id of ['support', 'help-center', 'growth-journey', 'practice-study', 'quiet-together', 'focus-circle', 'local-backup']) {
      byId(cards, id).close();
    }
    assert.deepEqual(log, ['support', 'help-center', 'growth-journey', 'practice-study', 'quiet-together', 'focus-circle', 'local-backup']);
  });

  it('optional-chained close tolerates a null / undefined UI (daily-noticing, ground-exercise, guided-meditation, why-samatia, growth-journey, yin-coin)', () => {
    const log = [];
    const d = makeDeps(log, {
      dailyNoticingUI: null,
      groundExerciseChoiceUI: undefined,
      guidedMeditationUI: null,
      whySamatiaDeckUI: undefined,
      growthJourneyDetailUI: undefined,
      yinCoinPanelUI: null
    });
    const cards = buildGlassGrowthOverlayCards(d);
    for (const id of ['daily-noticing', 'ground-exercise', 'guided-meditation', 'why-samatia-deck', 'growth-journey', 'yin-coin']) {
      assert.doesNotThrow(() => byId(cards, id).close(), id);
    }
    assert.deepEqual(log, []);
  });

  it('OBSERVATION: optional chaining guards a missing UI but not a UI object without close() (throws TypeError)', () => {
    // Current behavior, locked as-is: optional chaining skips null/undefined,
    // but an object lacking close throws. main.js always passes real UI instances. Not changed here.
    const cards = buildGlassGrowthOverlayCards(makeDeps([], { dailyNoticingUI: {}, yinCoinPanelUI: {} }));
    assert.throws(() => byId(cards, 'daily-noticing').close(), TypeError);
    assert.throws(() => byId(cards, 'yin-coin').close(), TypeError);
  });

  it('practice-marks / my-practices close call the getter again at close time', () => {
    const log = [];
    let marksCalls = 0;
    const d = makeDeps(log, {
      getPracticeMarksPanelUI: () => {
        marksCalls += 1;
        return fakeUi('practice-marks', log);
      }
    });
    const cards = buildGlassGrowthOverlayCards(d);
    assert.equal(marksCalls, 1);
    byId(cards, 'practice-marks').close();
    assert.equal(marksCalls, 2);
    assert.deepEqual(log, ['practice-marks']);
  });
});

describe('buildGlassGrowthOverlayCards · in-app notification center fallback', { skip: process.env[CHILD_FLAG_OFF] === '1' }, () => {
  it('uses the explicit inAppNotificationCenterUI when provided', () => {
    const log = [];
    const ref = fakeUi('ref-panel', log);
    setInAppNotificationCenterPanelRef(ref);
    const d = makeDeps(log);
    const card = byId(buildGlassGrowthOverlayCards(d), 'in-app-notifications');
    assert.equal(card.ui, d.inAppNotificationCenterUI);
    card.close();
    assert.deepEqual(log, ['in-app-notifications']);
  });

  it('falls back to the shared panel ref when the dep is null or undefined', () => {
    for (const missing of [null, undefined]) {
      const log = [];
      const ref = fakeUi('ref-panel', log);
      setInAppNotificationCenterPanelRef(ref);
      const card = byId(
        buildGlassGrowthOverlayCards(makeDeps(log, { inAppNotificationCenterUI: missing })),
        'in-app-notifications'
      );
      assert.equal(card.ui, ref);
      card.close();
      assert.deepEqual(log, ['ref-panel']);
    }
  });

  it('resolves the panel ref lazily at close time', () => {
    const log = [];
    const card = byId(
      buildGlassGrowthOverlayCards(makeDeps(log, { inAppNotificationCenterUI: null })),
      'in-app-notifications'
    );
    assert.equal(card.ui, null);
    const late = fakeUi('late-panel', log);
    setInAppNotificationCenterPanelRef(late);
    assert.equal(getInAppNotificationCenterPanelRef(), late);
    card.close();
    assert.deepEqual(log, ['late-panel']);
  });

  it('close is a no-op when neither the dep nor the panel ref exists', () => {
    const card = byId(
      buildGlassGrowthOverlayCards(makeDeps([], { inAppNotificationCenterUI: undefined })),
      'in-app-notifications'
    );
    assert.equal(card.ui, null);
    assert.doesNotThrow(() => card.close());
  });

  it('OBSERVATION: a falsy non-null dep is kept as ui (?? only falls back on null/undefined) and close throws', () => {
    setInAppNotificationCenterPanelRef(fakeUi('ref-panel', []));
    const card = byId(
      buildGlassGrowthOverlayCards(makeDeps([], { inAppNotificationCenterUI: false })),
      'in-app-notifications'
    );
    assert.equal(card.ui, false);
    assert.throws(() => card.close(), TypeError);
  });
});

describe('buildGlassGrowthOverlayCards · deck drift and malformed deps', { skip: process.env[CHILD_FLAG_OFF] === '1' }, () => {
  it('throws the drift error when backup overlay cards are missing from the deck', () => {
    const d = makeDeps([], { preferenceBackupPanels: { overlayCards: [] } });
    assert.throws(() => buildGlassGrowthOverlayCards(d), /glass growth overlay deck drift/);
  });

  it('throws when backup overlay cards are reordered or duplicated', () => {
    const base = makeDeps();
    const [a, b, c] = base.preferenceBackupPanels.overlayCards;
    assert.throws(
      () => buildGlassGrowthOverlayCards(makeDeps([], { preferenceBackupPanels: { overlayCards: [b, a, c] } })),
      /deck drift/
    );
    assert.throws(
      () => buildGlassGrowthOverlayCards(makeDeps([], { preferenceBackupPanels: { overlayCards: [a, a, b, c] } })),
      /deck drift/
    );
  });

  it('throws when preferenceBackupPanels is absent (spread of undefined)', () => {
    assert.throws(() => buildGlassGrowthOverlayCards(makeDeps([], { preferenceBackupPanels: undefined })), TypeError);
  });

  it('throws when a lazy getter is missing at build time', () => {
    assert.throws(() => buildGlassGrowthOverlayCards(makeDeps([], { getPracticeMarksPanelUI: undefined })), TypeError);
  });
});

describe('buildGlassGrowthOverlayCards · gift-art surface off (child process)', () => {
  if (process.env[CHILD_FLAG_OFF] === '1') {
    it('omits the co-practice-gift-art card and then fails the deck-order assertion', () => {
      assert.throws(
        () => buildGlassGrowthOverlayCards(makeDeps()),
        (err) =>
          err instanceof Error &&
          /glass growth overlay deck drift/.test(err.message) &&
          !/got \[[^\]]*co-practice-gift-art/.test(err.message)
      );
    });
    return;
  }

  it('with the surface flag mocked off, the deck drops gift-art and the order assertion throws', () => {
    const res = spawnSync(
      process.execPath,
      [
        '--experimental-test-module-mocks',
        '--test',
        '--test-reporter=tap',
        fileURLToPath(import.meta.url)
      ],
      {
        env: { ...process.env, [CHILD_FLAG_OFF]: '1', NODE_TEST_CONTEXT: undefined },
        encoding: 'utf8',
        timeout: 60_000
      }
    );
    const out = res.stdout + '\n' + res.stderr;
    assert.equal(res.status, 0, out);
    assert.match(res.stdout, /# fail 0/);
    assert.match(res.stdout, /omits the co-practice-gift-art card/);
  });
});
