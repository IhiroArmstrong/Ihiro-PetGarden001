/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for cloudApiClient / appVersionCheck / checkoutErrorOverlayPolicy /
 * artCollectionPurchase / alwaysOnTopBridge / RetentionTelemetry.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CLOUD_JSON_DEFAULT_TIMEOUT_MS,
  postCloudJson,
  resolveCloudJsonTimeoutMs,
  withCloudJsonTimeout
} from './cloudApiClient.js';
import {
  formatSoftUpdateLabel,
  isUpdateAvailable,
  parseVersionManifest,
  readForceUpdatePromptFlag,
  shouldRevealSoftUpdatePrompt
} from './appVersionCheck.js';
import { resolveCheckoutErrorOverlay } from './checkoutErrorOverlayPolicy.js';
import {
  normalizeArtPurchaseEmail,
  requestArtPurchase,
  resolveArtHd
} from './artCollectionPurchase.js';
import {
  canUseAlwaysOnTop,
  readAlwaysOnTopEnabled,
  writeAlwaysOnTopEnabled
} from './alwaysOnTopBridge.js';
import {
  RETENTION_EVENTS,
  RETENTION_FUNNEL_STORAGE_KEY,
  RetentionFunnelStore,
  calendarDaysBetween
} from './RetentionTelemetry.js';

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

function memoryStorage(initial) {
  const map = new Map(initial ? Object.entries(initial) : []);
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

describe('cloudApiClient edge guards', () => {
  it('resolveCloudJsonTimeoutMs falls back for invalid values and honours 0', () => {
    assert.equal(resolveCloudJsonTimeoutMs(), CLOUD_JSON_DEFAULT_TIMEOUT_MS);
    for (const bad of [-1, NaN, Infinity, '50', null, {}]) {
      assert.equal(
        resolveCloudJsonTimeoutMs({ timeoutMs: bad }),
        CLOUD_JSON_DEFAULT_TIMEOUT_MS
      );
    }
    assert.equal(resolveCloudJsonTimeoutMs({ timeoutMs: 0 }), 0);
    assert.equal(resolveCloudJsonTimeoutMs({ timeoutMs: 250 }), 250);
  });

  it('withCloudJsonTimeout rejects with 408 and swallows the late rejection', async () => {
    const unhandled = [];
    const onUnhandled = (err) => unhandled.push(err);
    process.on('unhandledRejection', onUnhandled);
    try {
      await assert.rejects(
        () =>
          withCloudJsonTimeout(
            new Promise((_, reject) => setTimeout(() => reject(new Error('late')), 40)),
            10
          ),
        (err) => err.message === 'timeout' && err.status === 408
      );
      await tick(80);
      assert.deepEqual(unhandled, []);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
    assert.equal(await withCloudJsonTimeout(Promise.resolve('ok'), 0), 'ok');
  });

  it('desktop envelope failure without detail / status falls back to HTTP 0', async () => {
    await assert.rejects(
      () =>
        postCloudJson('/api/x', { body: '{}' }, {
          timeoutMs: 0,
          desktopShell: { cloudPostJson: async () => ({ ok: false }) }
        }),
      (err) => err.message === 'cloud_network_error'
    );
  });

  it('desktop envelope non-string detail is not stringified into the message', async () => {
    await assert.rejects(
      () =>
        postCloudJson('/api/x', { body: '{}' }, {
          timeoutMs: 0,
          desktopShell: {
            cloudPostJson: async () => ({ ok: false, status: 502, detail: { raw: 1 } })
          }
        }),
      (err) => err.message === 'cloud_http_error' && err.status === 502
    );
  });

  it('desktop thrown non-Error becomes an Error', async () => {
    await assert.rejects(
      () =>
        postCloudJson('/api/x', { body: '{}' }, {
          timeoutMs: 0,
          desktopShell: {
            cloudPostJson: async () => {
              throw 'ipc_down';
            }
          }
        }),
      (err) => err instanceof Error && err.message === 'ipc_down'
    );
  });

  it('desktop null / missing envelope resolves to the raw value without throwing', async () => {
    assert.equal(
      await postCloudJson('/api/x', {}, {
        timeoutMs: 0,
        desktopShell: { cloudPostJson: async () => null }
      }),
      null
    );
    assert.deepEqual(
      await postCloudJson('/api/x', {}, {
        timeoutMs: 0,
        desktopShell: { cloudPostJson: async () => ({ ok: true, body: null }) }
      }),
      null
    );
  });

  it('GET sends an empty body and upper-cases the method', async () => {
    let seen = null;
    await postCloudJson('/api/x', { method: 'get', body: '{"a":1}' }, {
      timeoutMs: 0,
      desktopShell: {
        cloudPostJson: async (_p, raw, extra) => {
          seen = [raw, extra.method];
          return { ok: true, body: {} };
        }
      }
    });
    assert.deepEqual(seen, ['', 'GET']);
  });

  it('times out a hanging desktop IPC and ignores its late rejection', async () => {
    const unhandled = [];
    const onUnhandled = (err) => unhandled.push(err);
    process.on('unhandledRejection', onUnhandled);
    try {
      await assert.rejects(
        () =>
          postCloudJson('/api/x', { body: '{}' }, {
            timeoutMs: 15,
            desktopShell: {
              cloudPostJson: () =>
                new Promise((_, reject) => setTimeout(() => reject(new Error('late')), 50))
            }
          }),
        (err) => err.message === 'timeout' && err.status === 408
      );
      await tick(90);
      assert.deepEqual(unhandled, []);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('without desktop bridge and without base URL fails with cloud_api_unconfigured', async () => {
    await assert.rejects(
      () => postCloudJson('/api/x', { body: '{}' }, { timeoutMs: 0, desktopShell: null }),
      (err) => err.message === 'cloud_api_unconfigured'
    );
  });
});

describe('appVersionCheck edge guards', () => {
  it('rejects non-primitive buildId instead of "[object Object]"', () => {
    assert.equal(parseVersionManifest({ buildId: {} }), null);
    assert.equal(parseVersionManifest({ buildId: ['abc'] }), null);
    assert.equal(parseVersionManifest({ buildId: true }), null);
    assert.equal(parseVersionManifest({ buildId: NaN }), null);
    assert.equal(parseVersionManifest({ buildId: '   ' }), null);
    assert.equal(parseVersionManifest([]), null);
    assert.equal(parseVersionManifest('abc'), null);
  });

  it('accepts finite numeric buildId and falls back version for bad version types', () => {
    assert.deepEqual(parseVersionManifest({ buildId: 123, version: {} }), {
      buildId: '123',
      version: '123'
    });
    assert.deepEqual(parseVersionManifest({ buildId: ' sha ', version: ' 1.2 ' }), {
      buildId: 'sha',
      version: '1.2'
    });
  });

  it('isUpdateAvailable trims ids and never fires on missing remote', () => {
    assert.equal(isUpdateAvailable({ localBuildId: ' a ', remoteBuildId: 'a' }), false);
    assert.equal(isUpdateAvailable({ localBuildId: 'a', remoteBuildId: '  ' }), false);
    assert.equal(isUpdateAvailable({ localBuildId: 'a', remoteBuildId: null }), false);
    assert.equal(isUpdateAvailable(), false);
  });

  it('label / flag helpers tolerate null and malformed input', () => {
    assert.equal(formatSoftUpdateLabel(null, null), '');
    assert.equal(formatSoftUpdateLabel('v{version}/{version}', '2'), 'v2/2');
    assert.equal(readForceUpdatePromptFlag(null), false);
    assert.equal(readForceUpdatePromptFlag('forceUpdatePrompt=1'), true);
    assert.equal(readForceUpdatePromptFlag('?forceUpdatePrompt=true'), false);
    assert.equal(
      shouldRevealSoftUpdatePrompt({ updateAvailable: 'yes', busySession: false }),
      true
    );
  });
});

describe('checkoutErrorOverlayPolicy edge guards', () => {
  it('defaults and undefined input leave the card closed', () => {
    assert.equal(resolveCheckoutErrorOverlay(), 'leave-closed');
    assert.equal(resolveCheckoutErrorOverlay({}), 'leave-closed');
  });

  it('user dismissal wins over an open overlay', () => {
    assert.equal(
      resolveCheckoutErrorOverlay({ overlayOpen: true, userDismissed: true }),
      'leave-closed'
    );
  });

  it('only strict booleans count', () => {
    assert.equal(resolveCheckoutErrorOverlay({ overlayOpen: 1 }), 'leave-closed');
    assert.equal(resolveCheckoutErrorOverlay({ overlayOpen: 'true' }), 'leave-closed');
    assert.equal(
      resolveCheckoutErrorOverlay({ overlayOpen: true, userDismissed: 'yes' }),
      'show-on-open'
    );
  });
});

describe('artCollectionPurchase edge guards', () => {
  it('null / non-object input does not throw', () => {
    for (const bad of [null, 'x', 3]) {
      assert.deepEqual(requestArtPurchase(bad), {
        ok: false,
        reason: 'unknown_sheet',
        wroteOwnership: false
      });
      assert.deepEqual(resolveArtHd(bad), { ok: false, status: 404, bytes: null });
    }
  });

  it('email normalization rejects malformed addresses', () => {
    for (const bad of ['', '  ', '@b.c', 'a@', 'a@@b.c', null, undefined, {}]) {
      assert.equal(normalizeArtPurchaseEmail(bad), '');
    }
    assert.equal(normalizeArtPurchaseEmail('  Buyer@Example.COM '), 'buyer@example.com');
  });

  it('tea-gift art and non-string sheet ids are not purchasable', () => {
    assert.equal(
      requestArtPurchase({ sheetId: 'gold-duck-yi', email: 'a@b.co' }).reason,
      'unknown_sheet'
    );
    assert.equal(requestArtPurchase({ sheetId: {}, email: 'a@b.co' }).reason, 'unknown_sheet');
    assert.equal(requestArtPurchase({}).reason, 'unknown_sheet');
  });

  it('repeated purchase requests are pure and never write ownership', () => {
    const a = requestArtPurchase({ sheetId: 'celadon-relief-five', email: 'a@b.co' });
    const b = requestArtPurchase({ sheetId: 'celadon-relief-five', email: 'a@b.co' });
    assert.deepEqual(a, b);
    assert.equal(a.wroteOwnership, false);
    a.email = 'mutated';
    assert.equal(
      requestArtPurchase({ sheetId: 'celadon-relief-five', email: 'a@b.co' }).email,
      'a@b.co'
    );
  });

  it('HD never returns bytes; revoked or malformed ownership rows are denied', () => {
    const revoked = resolveArtHd({
      sheetId: 'celadon-taotie-gu',
      ownership: [{ sheetId: 'celadon-taotie-gu', email: 'a@b.co', revoked: true }]
    });
    assert.deepEqual(revoked, { ok: false, status: 403, bytes: null });
    assert.equal(
      resolveArtHd({ sheetId: 'celadon-taotie-gu', ownership: [null, 'x'] }).status,
      403
    );
    assert.equal(
      resolveArtHd({ sheetId: 'celadon-taotie-gu', ownership: 'nope' }).status,
      403
    );
    assert.equal(resolveArtHd({ sheetId: 'no-such-sheet' }).status, 404);
  });
});

describe('alwaysOnTopBridge edge guards', () => {
  const desktop = (extra) => ({ desktopShell: { isDesktop: true, ...extra } });

  it('missing bridge or throwing getter stays unavailable', async () => {
    assert.equal(canUseAlwaysOnTop(null), false);
    assert.equal(canUseAlwaysOnTop({ get desktopShell() { throw new Error('x'); } }), false);
    assert.equal(await readAlwaysOnTopEnabled({}), false);
    assert.deepEqual(await writeAlwaysOnTopEnabled(true, {}), {
      enabled: false,
      saved: false
    });
  });

  it('IPC read rejection / non-boolean resolves to false', async () => {
    assert.equal(
      await readAlwaysOnTopEnabled(
        desktop({ getAlwaysOnTop: async () => { throw new Error('ipc'); } })
      ),
      false
    );
    assert.equal(await readAlwaysOnTopEnabled(desktop({ getAlwaysOnTop: async () => 1 })), false);
    assert.equal(
      await readAlwaysOnTopEnabled(desktop({ getAlwaysOnTop: async () => 'true' })),
      false
    );
  });

  it('IPC write rejection reports saved:false and the previous value', async () => {
    const g = desktop({
      getAlwaysOnTop: async () => false,
      setAlwaysOnTop: async () => { throw new Error('ipc'); }
    });
    assert.deepEqual(await writeAlwaysOnTopEnabled(true, g), { enabled: false, saved: false });
    assert.deepEqual(await writeAlwaysOnTopEnabled(false, g), { enabled: true, saved: false });
  });

  it('missing setter reports failure instead of throwing', async () => {
    const g = desktop({ getAlwaysOnTop: async () => false });
    assert.deepEqual(await writeAlwaysOnTopEnabled(true, g), { enabled: false, saved: false });
  });

  it('coerces the requested value to boolean before sending', async () => {
    const sent = [];
    const g = desktop({
      getAlwaysOnTop: async () => false,
      setAlwaysOnTop: async (v) => {
        sent.push(v);
        return v;
      }
    });
    assert.deepEqual(await writeAlwaysOnTopEnabled(1, g), { enabled: true, saved: true });
    assert.deepEqual(await writeAlwaysOnTopEnabled(0, g), { enabled: false, saved: true });
    assert.deepEqual(sent, [true, false]);
  });
});

describe('RetentionTelemetry edge guards', () => {
  const K = RETENTION_FUNNEL_STORAGE_KEY;

  it('invalid clock does not persist NaN or duplicate app_first_open', () => {
    const storage = memoryStorage();
    const events = [];
    let calls = 0;
    const store = new RetentionFunnelStore({
      storage,
      now: () => (calls++ === 0 ? new Date(NaN) : new Date(2026, 6, 22)),
      track: (name) => events.push(name)
    });
    assert.equal(store.noteAppOpen().firstOpen, true);
    const saved = JSON.parse(storage.getItem(K));
    assert.equal(Number.isFinite(saved.firstOpenAt), true);
    assert.equal(store.noteAppOpen().firstOpen, false);
    assert.deepEqual(events, [RETENTION_EVENTS.APP_FIRST_OPEN]);
  });

  it('throwing or non-Date clock does not throw out of noteAppOpen / noteSessionComplete', () => {
    for (const now of [() => { throw new Error('clock'); }, () => 'yesterday', () => null]) {
      const storage = memoryStorage();
      const store = new RetentionFunnelStore({ storage, now, track: () => {} });
      assert.equal(store.noteAppOpen().firstOpen, true);
      assert.equal(Number.isFinite(store.getState().firstOpenAt), true);
      assert.equal(store.noteSessionComplete({ durationMinutes: 5 }), true);
      assert.equal(Number.isFinite(store.getState().firstSessionCompleteAt), true);
    }
  });

  it('corrupt stored date key is rebuilt from firstOpenAt so dayN returns work', () => {
    const firstOpenAt = new Date(2026, 6, 20, 9).getTime();
    const storage = memoryStorage({
      [K]: JSON.stringify({ firstOpenAt, firstOpenDateKey: 'garbage', emitted: {} })
    });
    const events = [];
    const store = new RetentionFunnelStore({
      storage,
      now: () => new Date(2026, 6, 22, 9),
      track: (name) => events.push(name)
    });
    assert.equal(store.getState().firstOpenDateKey, '2026-07-20');
    const res = store.noteAppOpen();
    assert.equal(res.firstOpen, false);
    assert.deepEqual(res.returnEvents, [RETENTION_EVENTS.DAY1_RETURN]);
  });

  it('impossible calendar key (2026-02-30) is treated as corrupt', () => {
    const storage = memoryStorage({
      [K]: JSON.stringify({ firstOpenAt: null, firstOpenDateKey: '2026-02-30', emitted: {} })
    });
    const store = new RetentionFunnelStore({
      storage,
      now: () => new Date(2026, 6, 22),
      track: () => {}
    });
    assert.equal(store.getState().firstOpenDateKey, null);
    assert.equal(store.noteAppOpen().firstOpen, true);
    assert.equal(store.getState().firstOpenDateKey, '2026-07-22');
  });

  it('corrupt JSON / array payload / throwing storage recover to empty state', () => {
    for (const raw of ['{bad', '[1,2]', '"str"', 'null']) {
      const store = new RetentionFunnelStore({
        storage: memoryStorage({ [K]: raw }),
        now: () => new Date(2026, 6, 22),
        track: () => {}
      });
      assert.equal(store.getState().firstOpenAt, null);
      assert.equal(store.noteAppOpen().firstOpen, true);
    }
    const throwing = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('QuotaExceededError'); }
    };
    const store = new RetentionFunnelStore({
      storage: throwing,
      now: () => new Date(2026, 6, 22),
      track: () => {}
    });
    assert.equal(store.noteAppOpen().firstOpen, true);
    assert.equal(store.noteAppOpen().firstOpen, false);
    assert.equal(store.noteSessionComplete({ durationMinutes: 3 }), true);
    assert.equal(store.noteSessionComplete({ durationMinutes: 3 }), false);
  });

  it('quota failure keeps in-memory state for the session', () => {
    const quota = {
      getItem: () => null,
      setItem: () => { throw new Error('QuotaExceededError'); }
    };
    const events = [];
    const store = new RetentionFunnelStore({
      storage: quota,
      now: () => new Date(2026, 6, 22),
      track: (name) => events.push(name)
    });
    store.noteAppOpen();
    store.noteAppOpen();
    assert.deepEqual(events, [RETENTION_EVENTS.APP_FIRST_OPEN]);
  });

  it('malformed session detail never emits first_session_complete', () => {
    const store = new RetentionFunnelStore({
      storage: memoryStorage(),
      now: () => new Date(2026, 6, 22),
      track: () => { throw new Error('should not track'); }
    });
    for (const detail of [null, undefined, {}, { durationMinutes: 'abc' }, { durationMinutes: -1 }, { durationMinutes: 0 }, { durationMinutes: Infinity }, { durationMinutes: NaN }]) {
      assert.equal(store.noteSessionComplete(detail), false);
    }
  });

  it('emitted flags only accept strict true and getState returns a copy', () => {
    const storage = memoryStorage({
      [K]: JSON.stringify({
        firstOpenAt: new Date(2026, 6, 21).getTime(),
        firstOpenDateKey: '2026-07-21',
        emitted: { day1: 'yes', day3: 1, bogus: true }
      })
    });
    const store = new RetentionFunnelStore({
      storage,
      now: () => new Date(2026, 6, 22),
      track: () => {}
    });
    assert.deepEqual(store.getState().emitted, {});
    const snap = store.getState();
    snap.emitted.day1 = true;
    assert.deepEqual(store.getState().emitted, {});
    assert.deepEqual(store.noteAppOpen().returnEvents, [RETENTION_EVENTS.DAY1_RETURN]);
  });

  it('calendarDaysBetween rejects impossible dates and null', () => {
    assert.equal(calendarDaysBetween('2026-02-30', '2026-03-01'), -1);
    assert.equal(calendarDaysBetween(null, undefined), -1);
    assert.equal(calendarDaysBetween('2026-3-1', '2026-03-02'), -1);
  });
});
