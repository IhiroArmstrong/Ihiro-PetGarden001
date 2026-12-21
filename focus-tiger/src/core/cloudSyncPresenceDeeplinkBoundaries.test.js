/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { postCloudJson } from './cloudApiClient.js';
import { attachDesktopShellDeepLinks } from './desktopShellDeepLinks.js';
import { attachDesktopUpdater } from './desktopUpdaterAttach.js';
import {
  prefetchGrowthMetricsConfig,
  resetGrowthMetricsConfigSyncForTests
} from './growthMetricsConfigSync.js';
import {
  getGrowthMetricsConfigOverlay,
  resetGrowthMetricsConfigOverlayForTests
} from './growthMetricsConfigOverlay.js';
import { createGuidedMeditationScriptEngine } from './guidedMeditationScriptEngine.js';
import { unlockPracticeBackupKeySessionWithPassphrase } from './practiceBackup/practiceBackupKeySession.js';
import {
  disablePracticeBackupAndDeleteCloud,
  enablePracticeBackupOptIn,
  flushPracticeBackupUpload,
  resetPracticeBackupSyncForTests
} from './practiceBackup/practiceBackupSync.js';
import { readPracticeBackupOptIn } from './practiceBackup/practiceBackupOptIn.js';
import { createPracticeDeepLinkWebHost } from './practiceDeepLinkWebHost.js';
import {
  getLanternSittingSnapshot,
  resetLanternPresenceForTests,
  startLanternHeartbeat,
  startLanternIdleObserverPeek,
  stopLanternHeartbeat,
  stopLanternIdleObserverPeek
} from './quietTogetherPresence.js';
import { setT54ResearchConsent } from './t54ResearchLedger.js';
import {
  flushT54ResearchIngest,
  resetT54ResearchIngestScheduleForTests
} from './t54ResearchUpload.js';
import {
  flushPendingTasteLayerApply,
  getTasteLayerStatus,
  prefetchTasteLayer,
  resetTasteLayerSyncForTests
} from './tasteLayerSync.js';
import {
  HONESTY_LONG_MIN_MINUTES,
  LIGHT_COMPLETE_POOL,
  RISE_INTERRUPT_POOL,
  WELCOME_POOL
} from './sceneAnimationDispatcher.js';
import {
  resetTasteLayerOverlayForTests,
  TASTE_LAYER_SCHEMA_VERSION
} from './tasteLayerOverlay.js';
import {
  flushYpePersonalizationIngest,
  onYpeCloudPersonalizationConsentDisabled,
  resetYpePersonalizationSyncForTests,
  setYpePersonalizationBusyProbe
} from './ypePersonalizationSync.js';
import {
  setYpeCloudPersonalizationConsent
} from './ypeCloudPersonalizationConsent.js';
import { readCachedPersonalizationPack } from './ypePersonalizationPack.js';

function memStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Wave 11-E boundaries: cloudApiClient', () => {
  it('preserves content-type application/json when init.headers is passed and aborts fetch on timeout', async () => {
    const origFetch = globalThis.fetch;
    const origDesktopShell = globalThis.desktopShell;
    let seenHeaders = null;
    let abortedOnTimeout = false;

    globalThis.desktopShell = { isDesktop: true };
    try {
      globalThis.fetch = async (_url, options) => {
        seenHeaders = options.headers;
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true })
        };
      };
      await postCloudJson(
        '/api/test-headers',
        { headers: { 'x-trace': '1' }, body: '{}' },
        { desktopShell: null, timeoutMs: 2000 }
      );
      assert.equal(seenHeaders['content-type'], 'application/json');
      assert.equal(seenHeaders['x-trace'], '1');

      globalThis.fetch = (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            abortedOnTimeout = true;
            reject(new Error('aborted'));
          });
        });
      await assert.rejects(
        () => postCloudJson('/api/test-timeout', { body: '{}' }, { desktopShell: null, timeoutMs: 20 }),
        (err) => err.status === 408
      );
      assert.equal(abortedOnTimeout, true);
    } finally {
      globalThis.fetch = origFetch;
      if (origDesktopShell === undefined) delete globalThis.desktopShell;
      else globalThis.desktopShell = origDesktopShell;
    }
  });
});

describe('Wave 11-E boundaries: desktopShellDeepLinks', () => {
  it('returns a detach cleanup that removes listeners, shell unsubs, and interval', () => {
    const removedDoc = [];
    const removedWin = [];
    let clearedIntervalId = null;
    let shellUnsubs = 0;

    const doc = {
      visibilityState: 'visible',
      addEventListener() {},
      removeEventListener(type, fn) {
        removedDoc.push([type, fn]);
      }
    };
    const win = {
      location: { pathname: '/', hash: '', search: '' },
      history: { replaceState() {} },
      addEventListener() {},
      removeEventListener(type, fn) {
        removedWin.push([type, fn]);
      },
      setInterval() {
        return 42;
      },
      clearInterval(id) {
        clearedIntervalId = id;
      },
      dispatchEvent() {
        return true;
      }
    };

    const detach = attachDesktopShellDeepLinks({
      isDesktopShell: () => true,
      resumeCheckout: () => Promise.reject(new Error('network_down')),
      getShell: () => ({
        onShellVisibility: () => () => { shellUnsubs += 1; },
        onCheckoutReturn: () => () => { shellUnsubs += 1; },
        onPracticeDeepLink: () => () => { shellUnsubs += 1; }
      }),
      readCheckoutPending: () => false,
      doc,
      win
    });

    assert.equal(typeof detach, 'function');
    detach();
    assert.equal(removedDoc.length, 1);
    assert.equal(removedDoc[0][0], 'visibilitychange');
    assert.equal(removedWin.length, 1);
    assert.equal(removedWin[0][0], 'focus');
    assert.equal(clearedIntervalId, 42);
    assert.equal(shellUnsubs, 3);
  });
});

describe('Wave 11-E boundaries: desktopUpdaterAttach', () => {
  it('clears startup check timer on dispose, blocks post-dispose applyState, and sanitizes non-finite progressPercent', async () => {
    const states = [];
    let handlers = null;
    const ui = {
      setMode() {},
      setHandlers(h) { handlers = h; },
      setDesktopState(s) { states.push(s); }
    };
    const downloadDef = deferred();
    const checkDef = deferred();
    let onStateCb = null;

    const origSetTimeout = globalThis.setTimeout;
    const origClearTimeout = globalThis.clearTimeout;
    let scheduledTimerId = null;
    let scheduledFn = null;
    let clearedTimerId = null;
    globalThis.setTimeout = (fn, _ms) => {
      scheduledTimerId = 999;
      scheduledFn = fn;
      return scheduledTimerId;
    };
    globalThis.clearTimeout = (id) => {
      clearedTimerId = id;
    };

    try {
      const ctrl = attachDesktopUpdater({
        softUpdatePromptUI: ui,
        getBusySession: () => false,
        updater: {
          onState(cb) {
            onStateCb = cb;
            // Deliberately return undefined to verify dispose() doesn't throw
            return undefined;
          },
          check: () => checkDef.promise,
          download: () => downloadDef.promise
        }
      });

      // Non-finite progressPercent must become null
      onStateCb({ phase: 'downloading', version: '1.2.3', progressPercent: 'not-a-number' });
      assert.equal(ctrl.state.progressPercent, null);

      // Start download, then dispose before it resolves
      onStateCb({ phase: 'available', version: '1.2.3', progressPercent: null });
      handlers.onUpdate();
      const countBeforeDispose = states.length;

      ctrl.dispose();
      assert.equal(clearedTimerId, scheduledTimerId);

      // Even if download resolves after dispose, UI must not receive ghost update
      downloadDef.resolve({ phase: 'ready_to_install', version: '1.2.3', progressPercent: 100 });
      await Promise.resolve();
      await Promise.resolve();
      assert.equal(states.length, countBeforeDispose);
      assert.equal(scheduledFn !== null, true);
    } finally {
      globalThis.setTimeout = origSetTimeout;
      globalThis.clearTimeout = origClearTimeout;
    }
  });
});

describe('Wave 11-E boundaries: growthMetricsConfigSync', () => {
  it('does not hang on non-finite waitApplyMs and ignores stale response after reset', async () => {
    resetGrowthMetricsConfigSyncForTests();
    resetGrowthMetricsConfigOverlayForTests();

    const req = deferred();
    const p = prefetchGrowthMetricsConfig({
      search: '',
      cloudBaseUrl: 'https://example.test',
      canApply: () => false,
      waitApplyMs: Number.NaN,
      timeoutMs: 5000,
      postJson: () => req.promise
    });

    // Give microtask a turn to enter postJson (proving waitUntilCanApply didn't hang on NaN)
    await new Promise((r) => setTimeout(r, 10));
    resetGrowthMetricsConfigSyncForTests();

    req.resolve({
      schemaVersion: 1,
      dailyScoreCapMinutes: 90,
      lotusFirstBloomMinutes: 5,
      lotusEarlyStepMinutes: 5,
      lotusEarlyBloomLast: 30,
      lotusLaterStepMinutes: 10,
      lotusRingCapacity: 12
    });
    const out = await p;
    assert.equal(out.growthMetrics, false);
    assert.equal(getGrowthMetricsConfigOverlay(), null);
    resetGrowthMetricsConfigSyncForTests();
    resetGrowthMetricsConfigOverlayForTests();
  });
});

describe('Wave 11-E boundaries: guidedMeditationScriptEngine', () => {
  it('does not leak/clobber speakTimeoutId when speak invokes onFinished synchronously, and ignores fractional skip', () => {
    const timers = new Map();
    let seq = 0;
    const setTimeoutFn = (fn, ms) => {
      const id = ++seq;
      timers.set(id, { fn, ms });
      return id;
    };
    const clearTimeoutFn = (id) => {
      timers.delete(id);
    };

    let calls = 0;
    const engine = createGuidedMeditationScriptEngine({
      lesson: {
        id: 'sync-test',
        steps: [
          { id: 's1', pauseSec: 2, sentences: ['First.', 'Second.'] },
          { id: 's2', pauseSec: 0, sentences: ['Third.'] }
        ]
      },
      now: () => 0,
      setTimeoutFn,
      clearTimeoutFn,
      speak(_text, { onFinished }) {
        calls += 1;
        if (calls === 1) {
          // Synchronous completion before returning true
          onFinished();
        }
        return true;
      },
      stopSpeak() {}
    });

    engine.start();
    // Fractional skip must truncate to integer stepIndex
    engine.skip(1.5);
    assert.equal(engine.getSnapshot().stepIndex, 1);
    assert.equal(engine.getSnapshot().sentence, 'Third.');

    // Aborting must clear ALL active timers (no leaked timer from synchronous first sentence)
    engine.abort();
    assert.equal(timers.size, 0);
  });
});

describe('Wave 11-E boundaries: practiceBackupSync', () => {
  it('resets inFlight when storage throws and does not resurrect opt-in after disable during in-flight upload', async () => {
    resetPracticeBackupSyncForTests();
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'a@b.test',
      deviceToken: 'tok-1',
      consentedAt: '2026-10-01T00:00:00.000Z'
    });
    await unlockPracticeBackupKeySessionWithPassphrase('a@b.test', 'wave11e-pass-123', { iterations: 1000 });

    const uploadDef = deferred();
    const uploadPromise = flushPracticeBackupUpload({
      storage,
      force: true,
      postJson: () => uploadDef.promise
    });

    // While upload is in-flight, user disables and deletes cloud backup
    const disabled = await disablePracticeBackupAndDeleteCloud({
      storage,
      code: '123456',
      postJson: async () => ({ ok: true })
    });
    assert.equal(disabled.ok, true);
    assert.equal(readPracticeBackupOptIn(storage).enabled, false);

    // Now the stale in-flight upload resolves — must NOT resurrect opt-in!
    uploadDef.resolve({ ok: true });
    await uploadPromise;
    assert.equal(readPracticeBackupOptIn(storage).enabled, false);
    assert.equal(readPracticeBackupOptIn(storage).email, null);
    resetPracticeBackupSyncForTests();
  });
});

describe('Wave 11-E boundaries: practiceDeepLinkWebHost', () => {
  it('exposes dispose() to clear deferred poll interval', () => {
    let cleared = null;
    const host = createPracticeDeepLinkWebHost({
      getSearch: () => '?product=1&start=sit&min=5',
      isUiReady: () => true,
      isOverlayBusy: () => false,
      getSessionState: () => 'IDLE',
      isCompletionPending: () => false,
      isDeferColdStart: () => true,
      isAlreadyOnSitPath: () => false,
      resolveSitClickWhenIdle: () => 'start-arrival',
      startSitArrival: () => true,
      showToast: () => {},
      schedule: () => 77,
      clearSchedule: (id) => { cleared = id; }
    });

    assert.equal(host.noteReady(), 'defer');
    assert.equal(typeof host.dispose, 'function');
    host.dispose();
    assert.equal(cleared, 77);
  });
});

describe('Wave 11-E boundaries: quietTogetherPresence', () => {
  it('ignores stale heartbeat response arriving after stopLanternHeartbeat', async () => {
    resetLanternPresenceForTests();
    const storage = memStorage();
    const hbDef = deferred();
    let leaveCalled = false;

    startLanternHeartbeat({
      storage,
      getBaseUrl: () => 'https://example.test',
      joinDelayMs: 5,
      heartbeatMs: 50000,
      postJson: (_path, init) => {
        const body = JSON.parse(init.body);
        if (body.action === 'heartbeat') return hbDef.promise;
        if (body.action === 'leave') {
          leaveCalled = true;
          return Promise.resolve({ schemaVersion: 1, sitting: 2 });
        }
        return Promise.resolve({ schemaVersion: 1, sitting: 2 });
      }
    });

    await new Promise((r) => setTimeout(r, 20));
    await stopLanternHeartbeat({
      getBaseUrl: () => 'https://example.test',
      postJson: async () => {
        leaveCalled = true;
        return { schemaVersion: 1, sitting: 2 };
      }
    });
    assert.equal(leaveCalled, true);
    assert.equal(getLanternSittingSnapshot(), 2);

    // Now stale heartbeat resolves with old count 9 — must NOT overwrite 2
    hbDef.resolve({ schemaVersion: 1, sitting: 9 });
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(getLanternSittingSnapshot(), 2);
    resetLanternPresenceForTests();
  });

  it('prevents restarted idle observer from spawning duplicate poll chain', async () => {
    resetLanternPresenceForTests();
    const storage = memStorage();
    const firstPeek = deferred();
    let peekCalls = 0;

    startLanternIdleObserverPeek({
      storage,
      delayMs: 5,
      intervalMs: 10000,
      getBaseUrl: () => 'https://example.test',
      postJson: () => {
        peekCalls += 1;
        return firstPeek.promise;
      }
    });

    await new Promise((r) => setTimeout(r, 20));
    assert.equal(peekCalls, 1);

    // Stop and restart with a long delay while first peek is still in flight
    stopLanternIdleObserverPeek();
    startLanternIdleObserverPeek({
      storage,
      delayMs: 10000,
      intervalMs: 5,
      getBaseUrl: () => 'https://example.test',
      postJson: async () => {
        peekCalls += 1;
        return { schemaVersion: 1, sitting: 1 };
      }
    });

    // Resolve the stale first peek — must NOT cancel/override the restarted observer's 10s delay with 5ms interval
    firstPeek.resolve({ schemaVersion: 1, sitting: 1 });
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(peekCalls, 1);
    resetLanternPresenceForTests();
  });
});

describe('Wave 11-E boundaries: t54ResearchUpload', () => {
  it('prevents duplicate concurrent POSTs before fingerprint is persisted', async () => {
    resetT54ResearchIngestScheduleForTests();
    const storage = memStorage();
    setT54ResearchConsent(storage, true, () => new Date('2026-10-26T00:00:00.000Z'));

    const postDef = deferred();
    let posts = 0;
    const postJson = () => {
      posts += 1;
      return postDef.promise;
    };

    const p1 = flushT54ResearchIngest({
      storage,
      postJson,
      getBaseUrl: () => 'https://example.test'
    });
    const p2 = flushT54ResearchIngest({
      storage,
      postJson,
      getBaseUrl: () => 'https://example.test'
    });

    postDef.resolve({ ok: true });
    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(posts, 1);
    assert.equal(r1.ok, true);
    assert.equal(r2.skipped, true);
    assert.equal(r2.reason, 'in_flight');
  });
});

describe('Wave 11-E boundaries: tasteLayerSync', () => {
  it('marks cloud confirmed when deferred overlay flushes via flushPendingTasteLayerApply', async () => {
    resetTasteLayerSyncForTests();
    resetTasteLayerOverlayForTests();

    let ready = false;
    await prefetchTasteLayer({
      search: '',
      cloudBaseUrl: 'https://example.test',
      canApply: () => ready,
      waitApplyMs: 0,
      timeoutMs: 2000,
      postJson: async (path) => {
        if (path === '/api/emotion-weight') {
          return {
            schemaVersion: TASTE_LAYER_SCHEMA_VERSION,
            honestyLongMinMinutes: HONESTY_LONG_MIN_MINUTES + 1,
            riseInterruptPool: RISE_INTERRUPT_POOL.map((e) => ({ ...e })),
            welcomePool: WELCOME_POOL.map((e) => ({ ...e })),
            lightCompletePool: LIGHT_COMPLETE_POOL.map((e) => ({ ...e }))
          };
        }
        throw new Error('skip');
      }
    });

    assert.equal(getTasteLayerStatus().weights, false);
    ready = true;
    const applied = flushPendingTasteLayerApply(() => ready);
    assert.equal(applied, true);
    assert.equal(getTasteLayerStatus().weights, true);

    resetTasteLayerSyncForTests();
    resetTasteLayerOverlayForTests();
  });
});

describe('Wave 11-E boundaries: ypePersonalizationSync', () => {
  it('tracks busy retry timer for cancellation and does not write cached pack after consent disabled mid-flight', async () => {
    resetYpePersonalizationSyncForTests();
    const storage = memStorage();
    setYpeCloudPersonalizationConsent(storage, true, () => new Date('2026-10-01T00:00:00.000Z'));

    // 1. Busy retry timer must be tracked so reset cancels it
    setYpePersonalizationBusyProbe(() => ({ busy: true, retry: true }));
    const origSetTimeout = globalThis.setTimeout;
    const origClearTimeout = globalThis.clearTimeout;
    let clearedIds = [];
    let nextId = 500;
    globalThis.setTimeout = () => ++nextId;
    globalThis.clearTimeout = (id) => { clearedIds.push(id); };
    try {
      const busyRes = await flushYpePersonalizationIngest({
        storage,
        force: true,
        getBaseUrl: () => 'https://example.test',
        postJson: async () => ({ ok: true })
      });
      assert.equal(busyRes.reason, 'busy');
      resetYpePersonalizationSyncForTests();
      assert.ok(clearedIds.includes(501));
    } finally {
      globalThis.setTimeout = origSetTimeout;
      globalThis.clearTimeout = origClearTimeout;
    }

    // 2. Stale in-flight ingest must NOT write cached pack after opt-out
    setYpeCloudPersonalizationConsent(storage, true, () => new Date('2026-10-01T00:00:00.000Z'));
    const ingestDef = deferred();
    const p = flushYpePersonalizationIngest({
      storage,
      force: true,
      getBaseUrl: () => 'https://example.test',
      postJson: () => ingestDef.promise
    });

    setYpeCloudPersonalizationConsent(storage, false, () => new Date('2026-10-01T00:01:00.000Z'));
    onYpeCloudPersonalizationConsentDisabled(storage);

    ingestDef.resolve({
      ok: true,
      pack: {
        schemaVersion: 1,
        packVersion: 3,
        generatedAt: '2026-10-01T00:00:00.000Z',
        expiresAt: '2026-11-01T00:00:00.000Z',
        rules: []
      }
    });
    await p;
    assert.equal(readCachedPersonalizationPack(storage), null);
    resetYpePersonalizationSyncForTests();
  });
});
