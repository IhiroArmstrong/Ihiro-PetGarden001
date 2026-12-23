/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Direct unit tests for src/core/onboardingHintAutoSync.js (idle onboarding hint
 * sync extracted from main.js). Covers: missing hints no-op, visit-gen / scene /
 * ids ordering, optional hint methods, deferred rAF reposition, re-entrancy
 * guard, and recovery after a throwing dependency.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { createOnboardingHintAutoSync } from './onboardingHintAutoSync.js';

function withRaf(fn) {
  const prev = globalThis.requestAnimationFrame;
  const queue = [];
  globalThis.requestAnimationFrame = (cb) => {
    queue.push(cb);
    return queue.length;
  };
  const flush = () => {
    const pending = queue.splice(0, queue.length);
    for (const cb of pending) cb(0);
  };
  try {
    return fn({ queue, flush });
  } finally {
    if (prev === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prev;
  }
}

function makeHints(log) {
  return {
    syncVisibleAutos(ids) {
      log.push(['syncVisibleAutos', ids]);
    },
    noteDiscoveryIdleVisit(gen) {
      log.push(['noteDiscoveryIdleVisit', gen]);
    },
    repositionAll() {
      log.push(['repositionAll']);
    },
    syncDiscoveryDots() {
      log.push(['syncDiscoveryDots']);
    }
  };
}

test('factory returns a sync function and does nothing until called', () => {
  let reads = 0;
  const sync = createOnboardingHintAutoSync({
    getHints: () => {
      reads += 1;
      return null;
    },
    getScene: () => ({}),
    resolveAutoHintIds: () => [],
    discoveryIdleVisit: { bumpBeforeHintSync: () => 1 }
  });
  assert.equal(typeof sync, 'function');
  assert.equal(reads, 0);
});

test('missing hints (null / undefined) is a no-op and does not bump the idle visit', () => {
  withRaf(({ queue }) => {
    for (const missing of [null, undefined]) {
      let bumps = 0;
      let resolves = 0;
      const sync = createOnboardingHintAutoSync({
        getHints: () => missing,
        getScene: () => ({}),
        resolveAutoHintIds: () => {
          resolves += 1;
          return [];
        },
        discoveryIdleVisit: {
          bumpBeforeHintSync: () => {
            bumps += 1;
            return bumps;
          }
        }
      });
      assert.equal(sync(), undefined);
      assert.equal(bumps, 0);
      assert.equal(resolves, 0);
    }
    assert.equal(queue.length, 0);
  });
});

test('sync bumps visit gen before resolving ids, forwards ids and gen, defers reposition to rAF', () => {
  withRaf(({ queue, flush }) => {
    const log = [];
    const scene = { idle: true };
    const hints = makeHints(log);
    const sync = createOnboardingHintAutoSync({
      getHints: () => {
        log.push(['getHints']);
        return hints;
      },
      getScene: () => {
        log.push(['getScene']);
        return scene;
      },
      resolveAutoHintIds: (s) => {
        log.push(['resolveAutoHintIds', s === scene]);
        return ['a', 'b'];
      },
      discoveryIdleVisit: {
        bumpBeforeHintSync: () => {
          log.push(['bumpBeforeHintSync']);
          return 7;
        }
      }
    });

    sync();
    assert.deepEqual(log, [
      ['getHints'],
      ['bumpBeforeHintSync'],
      ['getScene'],
      ['resolveAutoHintIds', true],
      ['syncVisibleAutos', ['a', 'b']],
      ['noteDiscoveryIdleVisit', 7]
    ]);
    assert.equal(queue.length, 1, 'reposition is deferred, not synchronous');

    flush();
    assert.deepEqual(log.slice(6), [['repositionAll'], ['syncDiscoveryDots']]);
  });
});

test('optional hint methods may be absent without throwing', () => {
  withRaf(({ flush }) => {
    const calls = [];
    const hints = {
      syncVisibleAutos(ids) {
        calls.push(ids);
      }
    };
    const sync = createOnboardingHintAutoSync({
      getHints: () => hints,
      getScene: () => ({}),
      resolveAutoHintIds: () => ['x'],
      discoveryIdleVisit: { bumpBeforeHintSync: () => 1 }
    });
    assert.doesNotThrow(() => sync());
    assert.doesNotThrow(() => flush());
    assert.deepEqual(calls, [['x']]);
  });
});

test('re-entrant sync from inside syncVisibleAutos is ignored; later syncs still run', () => {
  withRaf(({ queue }) => {
    let bumps = 0;
    let sync;
    let reenter = true;
    const hints = {
      syncVisibleAutos() {
        if (reenter) {
          reenter = false;
          sync();
        }
      }
    };
    sync = createOnboardingHintAutoSync({
      getHints: () => hints,
      getScene: () => ({}),
      resolveAutoHintIds: () => [],
      discoveryIdleVisit: {
        bumpBeforeHintSync: () => {
          bumps += 1;
          return bumps;
        }
      }
    });
    sync();
    assert.equal(bumps, 1, 'nested call must not re-run the sync body');
    assert.equal(queue.length, 1);

    sync();
    assert.equal(bumps, 2, 'guard is released after the outer sync returns');
    assert.equal(queue.length, 2);
  });
});

test('a throwing dependency propagates but releases the re-entrancy guard', () => {
  withRaf(() => {
    let bumps = 0;
    let fail = true;
    const synced = [];
    const hints = {
      syncVisibleAutos(ids) {
        synced.push(ids);
      }
    };
    const sync = createOnboardingHintAutoSync({
      getHints: () => hints,
      getScene: () => ({}),
      resolveAutoHintIds: () => {
        if (fail) {
          fail = false;
          throw new Error('resolve boom');
        }
        return ['ok'];
      },
      discoveryIdleVisit: {
        bumpBeforeHintSync: () => {
          bumps += 1;
          return bumps;
        }
      }
    });
    assert.throws(() => sync(), /resolve boom/);
    assert.deepEqual(synced, []);
    assert.doesNotThrow(() => sync());
    assert.equal(bumps, 2);
    assert.deepEqual(synced, [['ok']]);
  });
});

test('hints instance is read fresh on every call (late-mounted hints)', () => {
  withRaf(() => {
    const log = [];
    let hints = null;
    const sync = createOnboardingHintAutoSync({
      getHints: () => hints,
      getScene: () => ({}),
      resolveAutoHintIds: () => ['late'],
      discoveryIdleVisit: { bumpBeforeHintSync: () => 3 }
    });
    sync();
    assert.deepEqual(log, []);
    hints = makeHints(log);
    sync();
    assert.deepEqual(log.slice(0, 2), [
      ['syncVisibleAutos', ['late']],
      ['noteDiscoveryIdleVisit', 3]
    ]);
  });
});
