/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guards: home idle greeting, Home V2 practice hooks, memorabilia preview,
// sanctuary nav gate / pulse chrome, cold-start Yin greeting hold.

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  HOME_IDLE_GREETING_KEYS,
  pickHomeIdleGreetingKey
} from './homeIdleGreeting.js';
import {
  bindHomeLayoutV2MicroRitualFromMain,
  createHomeLayoutV2MicroRitualHandler,
  openFiveMomentsWithLastPractice,
  recordLastHomePracticeFromDefaultStorage,
  recordLastHomePracticeOnBreathBegin,
  recordLastHomePracticeOnFiveMoments,
  recordLastHomePracticeOnFocusBegin,
  recordLastHomePracticeOnGroundSelect,
  wrapGroundExerciseOnSelect
} from './homeLayoutV2PracticeHooks.js';
import {
  LAST_HOME_PRACTICE_STORAGE_KEY,
  readLastHomePracticeKind,
  setPendingLastHomePracticeWrite
} from './lastHomePractice.js';
import { listHomeMemorabiliaPreview } from './homeMemorabiliaPreview.js';
import { MUSTARD_SEED_SEAL_STORAGE_KEY } from './mustardSeedSeal.js';
import { PRACTICE_IMPRINT_STORAGE_KEY } from './practiceImprint.js';
import { CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY } from './contemplativeArchiveSeal.js';
import {
  HOME_SANCTUARY_NAV_SEEN_KEY,
  hasSeenHomeSanctuaryNav,
  markHomeSanctuaryNavSeen,
  shouldShowHomeSanctuaryNavPulse
} from './homeSanctuaryNavGate.js';
import {
  SANCTUARY_NAV_COMPASS_FAB_ID,
  removeOrphanSanctuaryNavPulses,
  resolveSanctuaryNavCompassFab,
  syncSanctuaryNavPulseChrome
} from './homeSanctuaryNavPulseChrome.js';
import {
  COLD_START_FIRST_CARD_IDS,
  COLD_START_GOAL_SEEN_KEY,
  FIVE_MOMENTS_COMPASS_SEEN_KEY,
  hasPendingColdStartFirstCard,
  isColdStartFirstCardVisible,
  shouldHoldHomeYinGreetingForColdStart
} from './homeYinGreetingColdStartHold.js';

const PULSE = 'ft-home-sanctuary-nav-pulse';

function memStorage(seed = {}) {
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

const saved = new Map();
function swapGlobal(name, value) {
  if (!saved.has(name)) {
    saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  }
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true
  });
}
function swapGlobalGetterThrow(name) {
  if (!saved.has(name)) {
    saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  }
  Object.defineProperty(globalThis, name, {
    configurable: true,
    get() {
      throw new Error('SecurityError: blocked');
    }
  });
}
afterEach(() => {
  for (const [name, desc] of saved) {
    if (desc) Object.defineProperty(globalThis, name, desc);
    else delete globalThis[name];
  }
  saved.clear();
  setPendingLastHomePracticeWrite(null);
});

// ---------------------------------------------------------------- idle greeting
describe('homeIdleGreeting edge guard', () => {
  it('pool is frozen with four unique keys', () => {
    assert.equal(Object.isFrozen(HOME_IDLE_GREETING_KEYS), true);
    assert.equal(HOME_IDLE_GREETING_KEYS.length, 4);
    assert.equal(new Set(HOME_IDLE_GREETING_KEYS).size, 4);
  });

  it('invalid / nullish / garbage dates fall back to today instead of throwing', () => {
    const today = pickHomeIdleGreetingKey(new Date());
    for (const bad of [new Date(NaN), null, 'not-a-date', {}, NaN, Infinity]) {
      const key = pickHomeIdleGreetingKey(/** @type {any} */ (bad));
      assert.equal(key, today, String(bad));
      assert.ok(HOME_IDLE_GREETING_KEYS.includes(key));
    }
  });

  it('accepts timestamps for the same local day', () => {
    const noon = new Date(2026, 5, 10, 12, 0, 0);
    const expected = pickHomeIdleGreetingKey(noon);
    assert.equal(pickHomeIdleGreetingKey(/** @type {any} */ (noon.getTime())), expected);
    assert.equal(pickHomeIdleGreetingKey(new Date(2026, 5, 10, 0, 0, 1)), expected);
  });

  it('is stable across the whole local day and across leap day / year boundary', () => {
    for (const [y, m, d] of [
      [2024, 1, 29],
      [2026, 11, 31],
      [2027, 0, 1],
      [2025, 1, 28]
    ]) {
      const start = pickHomeIdleGreetingKey(new Date(y, m, d, 0, 0, 0, 0));
      const end = pickHomeIdleGreetingKey(new Date(y, m, d, 23, 59, 59, 999));
      assert.equal(start, end);
      assert.ok(HOME_IDLE_GREETING_KEYS.includes(start));
    }
  });

  it('uses every key in the pool over a long span and is deterministic', () => {
    const seen = new Set();
    for (let i = 0; i < 120; i += 1) {
      const day = new Date(2026, 0, 1 + i, 9);
      const a = pickHomeIdleGreetingKey(day);
      assert.equal(a, pickHomeIdleGreetingKey(new Date(day.getTime())));
      seen.add(a);
    }
    assert.equal(seen.size, HOME_IDLE_GREETING_KEYS.length);
  });
});

// ---------------------------------------------------------------- practice hooks
describe('homeLayoutV2PracticeHooks edge guard', () => {
  it('records each practice kind with its own fallback', () => {
    const cases = [
      [recordLastHomePracticeOnFocusBegin, 'sit'],
      [recordLastHomePracticeOnBreathBegin, 'micro-ritual'],
      [recordLastHomePracticeOnFiveMoments, 'five-moments'],
      [recordLastHomePracticeOnGroundSelect, 'ground-exercise']
    ];
    for (const [fn, kind] of cases) {
      setPendingLastHomePracticeWrite(null);
      const s = memStorage();
      fn(s);
      assert.equal(readLastHomePracticeKind(s), kind);
    }
  });

  it('pending quick-start write wins once, then the fallback applies', () => {
    const s = memStorage();
    setPendingLastHomePracticeWrite('quickstart');
    recordLastHomePracticeOnFocusBegin(s);
    assert.equal(readLastHomePracticeKind(s), 'quickstart');
    recordLastHomePracticeOnFocusBegin(s);
    assert.equal(readLastHomePracticeKind(s), 'sit');
  });

  it('null storage and quota / read failures never throw', () => {
    for (const fn of [
      recordLastHomePracticeOnFocusBegin,
      recordLastHomePracticeOnBreathBegin,
      recordLastHomePracticeOnFiveMoments,
      recordLastHomePracticeOnGroundSelect
    ]) {
      assert.doesNotThrow(() => fn(null));
      assert.doesNotThrow(() =>
        fn({
          getItem() {
            throw new Error('read');
          },
          setItem() {
            throw new Error('QuotaExceededError');
          }
        })
      );
    }
  });

  it('corrupt stored kind is read back as sit', () => {
    const s = memStorage({ [LAST_HOME_PRACTICE_STORAGE_KEY]: '{broken' });
    assert.equal(readLastHomePracticeKind(s), 'sit');
  });

  it('default-storage recorder ignores unknown kinds and a throwing localStorage getter', () => {
    const s = memStorage();
    swapGlobal('localStorage', s);
    recordLastHomePracticeFromDefaultStorage('constructor');
    recordLastHomePracticeFromDefaultStorage(undefined);
    recordLastHomePracticeFromDefaultStorage('sit');
    assert.equal(s.map.size, 0);
    recordLastHomePracticeFromDefaultStorage('five-moments');
    assert.equal(readLastHomePracticeKind(s), 'five-moments');
    swapGlobalGetterThrow('localStorage');
    assert.doesNotThrow(() => recordLastHomePracticeFromDefaultStorage('ground-exercise'));
  });

  it('wrapGroundExerciseOnSelect records ground-exercise then forwards the route', () => {
    const s = memStorage();
    swapGlobal('localStorage', s);
    const routes = [];
    const wrapped = wrapGroundExerciseOnSelect((r) => routes.push(r));
    wrapped('breath');
    wrapped('breath');
    assert.deepEqual(routes, ['breath', 'breath']);
    assert.equal(readLastHomePracticeKind(s), 'ground-exercise');
  });

  it('wrapGroundExerciseOnSelect propagates a throwing onSelect (caller owns it)', () => {
    swapGlobal('localStorage', memStorage());
    const wrapped = wrapGroundExerciseOnSelect(() => {
      throw new Error('select boom');
    });
    assert.throws(() => wrapped('x'), /select boom/);
  });

  it('openFiveMomentsWithLastPractice records and opens with markSeenOnOpen', () => {
    const s = memStorage();
    swapGlobal('localStorage', s);
    const opens = [];
    const ui = { open: (o) => opens.push(o) };
    openFiveMomentsWithLastPractice(ui);
    openFiveMomentsWithLastPractice(ui);
    assert.deepEqual(opens, [{ markSeenOnOpen: true }, { markSeenOnOpen: true }]);
    assert.equal(readLastHomePracticeKind(s), 'five-moments');
  });

  function microDeps(state, over = {}) {
    const calls = [];
    const deps = {
      stateManager: { state },
      STATES: { FOCUSING: 'focusing', CELEBRATE: 'celebrate' },
      bootAmbientHints: {
        onboardingHints: { markSeen: (id) => calls.push(['seen', id]) }
      },
      beginMicroRitualChrome: () => calls.push(['chrome']),
      microRitualUI: () => ({ openDurationPicker: () => calls.push(['picker']) }),
      resyncSessionChrome: () => calls.push(['resync']),
      syncOnboardingAutoHints: () => calls.push(['hints']),
      ...over
    };
    return { deps, calls };
  }

  it('micro-ritual handler is a no-op while focusing or celebrating', () => {
    for (const state of ['focusing', 'celebrate']) {
      const { deps, calls } = microDeps(state);
      createHomeLayoutV2MicroRitualHandler(deps)();
      assert.deepEqual(calls, [], state);
    }
  });

  it('micro-ritual handler runs steps in order, tolerates missing hints / UI, repeats safely', () => {
    const { deps, calls } = microDeps('idle', {
      bootAmbientHints: {},
      microRitualUI: () => null
    });
    const handler = bindHomeLayoutV2MicroRitualFromMain(deps);
    handler();
    handler();
    assert.deepEqual(calls, [
      ['chrome'],
      ['resync'],
      ['hints'],
      ['chrome'],
      ['resync'],
      ['hints']
    ]);

    const full = microDeps('idle');
    createHomeLayoutV2MicroRitualHandler(full.deps)();
    assert.deepEqual(full.calls, [
      ['seen', 'micro-ritual'],
      ['chrome'],
      ['picker'],
      ['resync'],
      ['hints']
    ]);
  });
});

// ---------------------------------------------------------------- memorabilia preview
describe('homeMemorabiliaPreview edge guard', () => {
  const mustard = (ids, at = '2026-01-01T00:00:00.000Z') =>
    JSON.stringify({ revealed: true, revealedAt: at, revealedCaseIds: ids });

  it('corrupt JSON in every store yields an empty preview', () => {
    const s = memStorage({
      [MUSTARD_SEED_SEAL_STORAGE_KEY]: '{bad',
      [PRACTICE_IMPRINT_STORAGE_KEY]: 'undefined',
      [CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY]: '[1,2'
    });
    assert.deepEqual(listHomeMemorabiliaPreview({ storage: s }), {
      count: 0,
      latest: null
    });
  });

  it('non-array id lists and unknown / prototype ids are ignored', () => {
    const s = memStorage({
      [MUSTARD_SEED_SEAL_STORAGE_KEY]: JSON.stringify({
        revealed: false,
        revealedCaseIds: 'mustard-seed-sumeru'
      }),
      [PRACTICE_IMPRINT_STORAGE_KEY]: JSON.stringify({
        awardedIds: ['constructor', '__proto__', 'toString', 42, null],
        awardedAt: {}
      }),
      [CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY]: JSON.stringify({
        revealedEntryIds: { 0: 'ca-01-old-pond' }
      })
    });
    const p = listHomeMemorabiliaPreview({ storage: s });
    assert.equal(p.count, 0);
    assert.equal(p.latest, null);
  });

  it('unknown ids mixed with valid ones only count valid pieces', () => {
    const s = memStorage({
      [MUSTARD_SEED_SEAL_STORAGE_KEY]: mustard([
        'mustard-seed-sumeru',
        'constructor',
        'nope'
      ]),
      [CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY]: JSON.stringify({
        revealedEntryIds: ['ca-01-old-pond', 'mustard-seed-sumeru', '__proto__']
      })
    });
    const p = listHomeMemorabiliaPreview({ storage: s });
    assert.equal(p.count, 2);
    assert.equal(p.latest?.id, 'seal:mustard-seed-sumeru');
  });

  it('picks the newest timestamped piece; undated archive pieces never outrank dated ones', () => {
    const s = memStorage({
      [MUSTARD_SEED_SEAL_STORAGE_KEY]: mustard(
        ['mustard-seed-sumeru'],
        '2026-03-01T00:00:00.000Z'
      ),
      [PRACTICE_IMPRINT_STORAGE_KEY]: JSON.stringify({
        awardedIds: ['imprint-minutes-600', 'imprint-minutes-3000'],
        revealedIds: [],
        awardedAt: {
          'imprint-minutes-600': '2026-02-01T00:00:00.000Z',
          'imprint-minutes-3000': '2026-07-01T00:00:00.000Z'
        }
      }),
      [CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY]: JSON.stringify({
        revealedEntryIds: ['ca-02-cherry-blossoms']
      })
    });
    const p = listHomeMemorabiliaPreview({ storage: s });
    assert.equal(p.count, 4);
    assert.equal(p.latest?.id, 'imprint:imprint-minutes-3000');
    assert.equal(p.latest?.at, '2026-07-01T00:00:00.000Z');
    assert.ok(p.latest?.nameKey);
    assert.match(p.latest?.badgeSrc || '', /\.png$/);
  });

  it('archive-only preview returns the archive piece with a badge', () => {
    const s = memStorage({
      [CONTEMPLATIVE_ARCHIVE_SEAL_STORAGE_KEY]: JSON.stringify({
        revealedEntryIds: ['ca-03-morning-field']
      })
    });
    const p = listHomeMemorabiliaPreview({ storage: s });
    assert.equal(p.count, 1);
    assert.equal(p.latest?.id, 'archive:ca-03-morning-field');
    assert.equal(p.latest?.nameKey, 'HOME_MEMORABILIA_ARCHIVE');
    assert.ok(p.latest?.badgeSrc);
  });

  it('non-string awardedAt falls back to empty timestamp without throwing', () => {
    const s = memStorage({
      [PRACTICE_IMPRINT_STORAGE_KEY]: JSON.stringify({
        awardedIds: ['imprint-minutes-600'],
        awardedAt: { 'imprint-minutes-600': 12345 }
      })
    });
    const p = listHomeMemorabiliaPreview({ storage: s });
    assert.equal(p.count, 1);
    assert.equal(p.latest?.at, '');
  });

  it('throwing storage, primitive deps and explicit null storage are safe', () => {
    assert.deepEqual(
      listHomeMemorabiliaPreview({
        storage: {
          getItem() {
            throw new Error('SecurityError');
          }
        }
      }),
      { count: 0, latest: null }
    );
    for (const deps of [null, 5, 'x', []]) {
      assert.doesNotThrow(() => listHomeMemorabiliaPreview(deps));
    }
    swapGlobalGetterThrow('localStorage');
    assert.deepEqual(listHomeMemorabiliaPreview(), { count: 0, latest: null });
    assert.deepEqual(listHomeMemorabiliaPreview({ storage: null }), {
      count: 0,
      latest: null
    });
  });
});

// ---------------------------------------------------------------- sanctuary nav gate
describe('homeSanctuaryNavGate edge guard', () => {
  it('null / undefined / partial storage reads as unseen and marks are ignored', () => {
    for (const s of [null, undefined, {}, { getItem: null }]) {
      assert.equal(hasSeenHomeSanctuaryNav(s), false);
      assert.equal(shouldShowHomeSanctuaryNavPulse(s), true);
      assert.doesNotThrow(() => markHomeSanctuaryNavSeen(s));
    }
  });

  it('only the exact value "1" counts as seen; marking twice is idempotent', () => {
    for (const v of ['true', '0', '', 'yes', ' 1', '1 ']) {
      const s = memStorage({ [HOME_SANCTUARY_NAV_SEEN_KEY]: v });
      assert.equal(hasSeenHomeSanctuaryNav(s), false, JSON.stringify(v));
    }
    const s = memStorage();
    markHomeSanctuaryNavSeen(s);
    markHomeSanctuaryNavSeen(s);
    assert.equal(s.map.get(HOME_SANCTUARY_NAV_SEEN_KEY), '1');
    assert.equal(hasSeenHomeSanctuaryNav(s), true);
    assert.equal(shouldShowHomeSanctuaryNavPulse(s), false);
  });

  it('throwing getItem / setItem (privacy mode, quota) degrade silently', () => {
    const s = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      }
    };
    assert.equal(hasSeenHomeSanctuaryNav(s), false);
    assert.equal(shouldShowHomeSanctuaryNavPulse(s), true);
    assert.doesNotThrow(() => markHomeSanctuaryNavSeen(s));
  });
});

// ---------------------------------------------------------------- pulse chrome
function makeEl(opts = {}) {
  const el = {
    id: opts.id || '',
    hidden: Boolean(opts.hidden),
    parentElement: null,
    children: [],
    attrs: { ...(opts.attrs || {}) },
    classes: new Set(opts.classes || []),
    removed: false,
    getAttribute(n) {
      return n in this.attrs ? this.attrs[n] : null;
    },
    classList: null,
    append(child) {
      child.parentElement = this;
      this.children.push(child);
    },
    remove() {
      this.removed = true;
      const p = this.parentElement;
      if (p) p.children = p.children.filter((c) => c !== this);
      this.parentElement = null;
    },
    querySelectorAll(sel) {
      const cls = sel.replace(':scope > .', '');
      return this.children.filter((c) => !c.removed && c.classes.has(cls));
    }
  };
  el.classList = {
    remove: (c) => el.classes.delete(c),
    contains: (c) => el.classes.has(c)
  };
  return el;
}

function installFakeDocument(body, styles = {}) {
  const all = () => {
    const out = [];
    const walk = (n) => {
      for (const c of n.children) {
        if (!c.removed) {
          out.push(c);
          walk(c);
        }
      }
    };
    walk(body);
    return out;
  };
  swapGlobal('document', {
    body,
    getElementById: (id) => all().find((e) => e.id === id) || null,
    querySelectorAll: (sel) => {
      const cls = sel.replace(/^\./, '');
      return all().filter((e) => e.classes.has(cls));
    }
  });
  swapGlobal(
    'getComputedStyle',
    (el) => styles[el.id] || { display: 'block', visibility: 'visible' }
  );
}

describe('homeSanctuaryNavPulseChrome edge guard', () => {
  it('without document, orphan removal and FAB resolve are safe no-ops', () => {
    assert.equal(typeof globalThis.document, 'undefined');
    assert.doesNotThrow(() => removeOrphanSanctuaryNavPulses());
    assert.equal(resolveSanctuaryNavCompassFab(), null);
  });

  it('resolveSanctuaryNavCompassFab rejects missing, hidden, aria-hidden and CSS-hidden FABs', () => {
    const body = makeEl();
    installFakeDocument(body);
    assert.equal(resolveSanctuaryNavCompassFab(), null);

    const fab = makeEl({ id: SANCTUARY_NAV_COMPASS_FAB_ID });
    body.append(fab);
    assert.equal(resolveSanctuaryNavCompassFab(), fab);

    fab.hidden = true;
    assert.equal(resolveSanctuaryNavCompassFab(), null);
    fab.hidden = false;

    fab.attrs['aria-hidden'] = 'true';
    assert.equal(resolveSanctuaryNavCompassFab(), null);
    delete fab.attrs['aria-hidden'];

    installFakeDocument(body, {
      [SANCTUARY_NAV_COMPASS_FAB_ID]: { display: 'none', visibility: 'visible' }
    });
    assert.equal(resolveSanctuaryNavCompassFab(), null);
    installFakeDocument(body, {
      [SANCTUARY_NAV_COMPASS_FAB_ID]: { display: 'block', visibility: 'hidden' }
    });
    assert.equal(resolveSanctuaryNavCompassFab(), null);
  });

  it('orphan pulses are removed with their host class; FAB-mounted pulse is kept', () => {
    const body = makeEl();
    const fab = makeEl({
      id: SANCTUARY_NAV_COMPASS_FAB_ID,
      classes: ['has-sanctuary-nav-pulse']
    });
    const keep = makeEl({ classes: [PULSE] });
    fab.append(keep);
    const dock = makeEl({ classes: ['has-sanctuary-nav-pulse'] });
    const stray = makeEl({ classes: [PULSE] });
    dock.append(stray);
    const loose = makeEl({ classes: [PULSE] });
    body.append(fab);
    body.append(dock);
    body.append(loose);
    installFakeDocument(body);

    removeOrphanSanctuaryNavPulses();
    assert.equal(stray.removed, true);
    assert.equal(loose.removed, true);
    assert.equal(dock.classes.has('has-sanctuary-nav-pulse'), false);
    assert.equal(keep.removed, false);
    assert.equal(fab.classes.has('has-sanctuary-nav-pulse'), true);

    assert.doesNotThrow(() => removeOrphanSanctuaryNavPulses());
    assert.equal(keep.removed, false);
  });

  it('sync with nav disabled clears FAB and orphan pulses, repeatedly and without a FAB', () => {
    const body = makeEl();
    installFakeDocument(body);
    assert.doesNotThrow(() => syncSanctuaryNavPulseChrome(null));

    const fab = makeEl({
      id: SANCTUARY_NAV_COMPASS_FAB_ID,
      classes: ['has-sanctuary-nav-pulse']
    });
    const dot = makeEl({ classes: [PULSE] });
    fab.append(dot);
    const nestedHost = makeEl();
    const nested = makeEl({ classes: [PULSE] });
    nestedHost.append(nested);
    fab.append(nestedHost);
    const orphan = makeEl({ classes: [PULSE] });
    body.append(fab);
    body.append(orphan);

    syncSanctuaryNavPulseChrome(undefined);
    syncSanctuaryNavPulseChrome(undefined);
    assert.equal(dot.removed, true);
    assert.equal(orphan.removed, true);
    assert.equal(fab.classes.has('has-sanctuary-nav-pulse'), false);
    // Nested pulse inside the FAB has a non-FAB parent, so orphan cleanup removes it too.
    assert.equal(nested.removed, true);
    assert.equal(fab.children.some((c) => c.classes.has(PULSE)), false);
  });
});

// ---------------------------------------------------------------- cold-start hold
function cardEl(id, o = {}) {
  return {
    id,
    hidden: Boolean(o.hidden),
    getAttribute: (n) => (n === 'aria-hidden' ? o.aria ?? null : null),
    style: o.style || {},
    classList: { contains: (c) => c === 'is-visible' && Boolean(o.visible) }
  };
}
const docOf = (els) => ({ getElementById: (id) => els[id] ?? null });
const SEEN_BOTH = () =>
  memStorage({
    [COLD_START_GOAL_SEEN_KEY]: '1',
    [FIVE_MOMENTS_COMPASS_SEEN_KEY]: '1'
  });

describe('homeYinGreetingColdStartHold edge guard', () => {
  it('first-card id list is frozen and covers the five cold-start surfaces', () => {
    assert.equal(Object.isFrozen(COLD_START_FIRST_CARD_IDS), true);
    assert.deepEqual(
      [...COLD_START_FIRST_CARD_IDS].sort(),
      [
        'cold-start-goal-card',
        'cold-start-opening-stage',
        'five-moments-compass',
        'flower-blow-welcome-bubble',
        'why-samatia-deck-card'
      ]
    );
  });

  it('no document / malformed document / throwing lookup => not visible', () => {
    assert.equal(isColdStartFirstCardVisible(null), false);
    assert.equal(isColdStartFirstCardVisible(undefined), false);
    assert.equal(isColdStartFirstCardVisible({}), false);
    assert.equal(
      isColdStartFirstCardVisible({
        getElementById() {
          throw new Error('dom');
        }
      }),
      false
    );
  });

  it('deck / compass / goal cards count only while painted with is-visible', () => {
    for (const id of ['why-samatia-deck-card', 'five-moments-compass', 'cold-start-goal-card']) {
      assert.equal(isColdStartFirstCardVisible(docOf({ [id]: cardEl(id, { visible: true }) })), true, id);
      assert.equal(isColdStartFirstCardVisible(docOf({ [id]: cardEl(id, { visible: false }) })), false, id);
      assert.equal(
        isColdStartFirstCardVisible(docOf({ [id]: cardEl(id, { visible: true, hidden: true }) })),
        false,
        id
      );
      assert.equal(
        isColdStartFirstCardVisible(docOf({ [id]: cardEl(id, { visible: true, aria: 'true' }) })),
        false,
        id
      );
      assert.equal(
        isColdStartFirstCardVisible(
          docOf({ [id]: cardEl(id, { visible: true, style: { visibility: 'hidden' } }) })
        ),
        false,
        id
      );
    }
  });

  it('welcome bubble counts while mounted and not hidden (it has no is-visible class)', () => {
    const id = 'flower-blow-welcome-bubble';
    assert.equal(isColdStartFirstCardVisible(docOf({ [id]: cardEl(id) })), true);
    assert.equal(isColdStartFirstCardVisible(docOf({ [id]: cardEl(id, { hidden: true }) })), false);
    assert.equal(isColdStartFirstCardVisible(docOf({ [id]: cardEl(id, { aria: 'true' }) })), false);
  });

  it('pending first card: unseen => pending; both seen => none; missing storage => false', () => {
    assert.equal(hasPendingColdStartFirstCard(memStorage()), true);
    assert.equal(
      hasPendingColdStartFirstCard(memStorage({ [COLD_START_GOAL_SEEN_KEY]: '1' })),
      true
    );
    assert.equal(
      hasPendingColdStartFirstCard(memStorage({ [FIVE_MOMENTS_COMPASS_SEEN_KEY]: '1' })),
      true
    );
    assert.equal(hasPendingColdStartFirstCard(SEEN_BOTH()), false);
    assert.equal(hasPendingColdStartFirstCard(null), false);
    assert.equal(
      hasPendingColdStartFirstCard({
        getItem() {
          throw new Error('SecurityError');
        }
      }),
      true,
      'unreadable storage is treated as unseen; the banner bounds the wait with its own timeout'
    );
  });

  it('shouldHold combines visible card and pending state; explicit null doc/storage are honoured', () => {
    const seen = SEEN_BOTH();
    assert.equal(
      shouldHoldHomeYinGreetingForColdStart({ doc: docOf({}), storage: seen }),
      false
    );
    assert.equal(
      shouldHoldHomeYinGreetingForColdStart({
        doc: docOf({
          'why-samatia-deck-card': cardEl('why-samatia-deck-card', { visible: true })
        }),
        storage: seen
      }),
      true
    );
    assert.equal(
      shouldHoldHomeYinGreetingForColdStart({ doc: docOf({}), storage: memStorage() }),
      true
    );
    assert.equal(shouldHoldHomeYinGreetingForColdStart({ doc: null, storage: null }), false);
    assert.equal(shouldHoldHomeYinGreetingForColdStart(), false, 'no DOM/storage in Node');
  });

  it('reads are side-effect free', () => {
    const s = memStorage();
    const before = [...s.map.entries()];
    hasPendingColdStartFirstCard(s);
    shouldHoldHomeYinGreetingForColdStart({ doc: docOf({}), storage: s });
    assert.deepEqual([...s.map.entries()], before);
  });
});
