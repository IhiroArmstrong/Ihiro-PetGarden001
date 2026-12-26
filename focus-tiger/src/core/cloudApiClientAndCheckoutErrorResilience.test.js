/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Regression guard: cloud API client + checkout / art error paths never carry
 * raw transport text (`Failed to fetch`, `HTTP 502`, HTML snippets, IPC stacks)
 * in `err.message`, while keeping status / body / stable snake_case codes and
 * the `timeout` / `cloud_api_unconfigured` caller contract.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { postCloudJson } from './cloudApiClient.js';
import { resolveCheckoutErrorOverlay } from './checkoutErrorOverlayPolicy.js';
import {
  noteCloudPresenceNetworkFailure,
  noteCloudPresenceNetworkSuccess,
  resetCloudPresenceDegradedHintForTests,
  setCloudPresenceDegradedHintNotifier
} from './cloudPresenceDegradedHint.js';
import {
  normalizeArtPurchaseEmail,
  requestArtPurchase,
  resolveArtHd
} from './artCollectionPurchase.js';
import { cacheIssuedArtHd, createMemoryArtHdCache, readArtHd } from './artCollectionHd.js';

const RAW_TEXT_RE =
  /Failed to fetch|fetch failed|HTTP\s*\d|<html|<!doctype|SyntaxError|TypeError|Error:|\n\s*at\s|\[object Object\]|aborted|ECONNREFUSED/i;

function withWebBase(fn) {
  const origShell = globalThis.desktopShell;
  const origFetch = globalThis.fetch;
  globalThis.desktopShell = { isDesktop: true };
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.fetch = origFetch;
      if (origShell === undefined) delete globalThis.desktopShell;
      else globalThis.desktopShell = origShell;
    });
}

async function capture(promise) {
  try {
    const value = await promise;
    return { resolved: true, value };
  } catch (err) {
    return { resolved: false, err };
  }
}

function assertStable(err, expectedMessage) {
  assert.ok(err instanceof Error, 'throws an Error');
  assert.equal(err.message, expectedMessage);
  assert.doesNotMatch(err.message, RAW_TEXT_RE);
}

const web = { timeoutMs: 0, desktopShell: null };

describe('cloudApiClient web fetch error convergence', () => {
  it('offline / DNS failure becomes cloud_network_error', async () => {
    await withWebBase(async () => {
      globalThis.fetch = async () => {
        throw new TypeError('Failed to fetch');
      };
      const r = await capture(postCloudJson('/api/x', { body: '{}' }, web));
      assert.equal(r.resolved, false);
      assertStable(r.err, 'cloud_network_error');
    });
  });

  it('aborted fetch keeps AbortError name but drops the raw aborted text', async () => {
    await withWebBase(async () => {
      globalThis.fetch = async () => {
        const e = new Error('This operation was aborted');
        e.name = 'AbortError';
        throw e;
      };
      const r = await capture(postCloudJson('/api/x', { body: '{}' }, web));
      assert.equal(r.resolved, false);
      assert.equal(r.err.name, 'AbortError');
      assertStable(r.err, 'cloud_network_error');
    });
  });

  it('non-JSON thrown values become an Error with a stable code', async () => {
    await withWebBase(async () => {
      globalThis.fetch = async () => {
        throw 'fetch failed ECONNREFUSED 127.0.0.1';
      };
      const r = await capture(postCloudJson('/api/x', { body: '{}' }, web));
      assert.equal(r.resolved, false);
      assertStable(r.err, 'cloud_network_error');
    });
  });

  it('502 / 504 HTML error pages become cloud_http_error with status kept', async () => {
    await withWebBase(async () => {
      for (const status of [502, 504, 500, 403]) {
        globalThis.fetch = async () => ({
          ok: false,
          status,
          json: async () => JSON.parse('<html><body>Bad gateway</body></html>')
        });
        const r = await capture(postCloudJson('/api/x', { body: '{}' }, web));
        assert.equal(r.resolved, false);
        assertStable(r.err, 'cloud_http_error');
        assert.equal(r.err.status, status);
        assert.equal(r.err.body, null);
      }
    });
  });

  it('server detail that is exception text, HTML or an object never becomes the message', async () => {
    await withWebBase(async () => {
      const details = [
        'Error: KV exploded at worker.js:12',
        '<!DOCTYPE html><html>502</html>',
        'HTTP 500',
        { msg: 'internal' },
        ['a'],
        42,
        null
      ];
      for (const detail of details) {
        globalThis.fetch = async () => ({
          ok: false,
          status: 500,
          json: async () => ({ detail })
        });
        const r = await capture(postCloudJson('/api/x', { body: '{}' }, web));
        assert.equal(r.resolved, false);
        assertStable(r.err, 'cloud_http_error');
        assert.equal(r.err.status, 500);
        assert.deepEqual(r.err.body, { detail });
      }
    });
  });

  it('snake_case server detail codes are preserved for callers', async () => {
    await withWebBase(async () => {
      for (const code of ['rate_limited', 'wrong_passphrase', 'edition_closed']) {
        globalThis.fetch = async () => ({
          ok: false,
          status: 429,
          json: async () => ({ detail: code, code })
        });
        const r = await capture(postCloudJson('/api/x', { body: '{}' }, web));
        assert.equal(r.resolved, false);
        assert.equal(r.err.message, code);
        assert.equal(r.err.body.code, code);
      }
    });
  });

  it('204 / empty / malformed / null success bodies resolve to null without SyntaxError', async () => {
    await withWebBase(async () => {
      const bodies = [
        () => JSON.parse(''),
        () => JSON.parse('{bad'),
        () => null
      ];
      for (const parse of bodies) {
        globalThis.fetch = async () => ({ ok: true, status: 204, json: async () => parse() });
        const r = await capture(postCloudJson('/api/x', { body: '{}' }, web));
        assert.equal(r.resolved, true);
        assert.equal(r.value, null);
      }
      globalThis.fetch = async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new TypeError('terminated');
        }
      });
      const dropped = await capture(postCloudJson('/api/x', { body: '{}' }, web));
      assert.equal(dropped.resolved, true);
      assert.equal(dropped.value, null);
    });
  });

  it('timeout still rejects with timeout / 408 and aborts the fetch', async () => {
    await withWebBase(async () => {
      let aborted = false;
      globalThis.fetch = (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            aborted = true;
            const e = new Error('This operation was aborted');
            e.name = 'AbortError';
            reject(e);
          });
        });
      const r = await capture(
        postCloudJson('/api/x', { body: '{}' }, { timeoutMs: 15, desktopShell: null })
      );
      assert.equal(r.resolved, false);
      assert.equal(r.err.message, 'timeout');
      assert.equal(r.err.status, 408);
      assert.equal(aborted, true);
    });
  });

  it('missing base URL still reports cloud_api_unconfigured', async () => {
    const origShell = globalThis.desktopShell;
    delete globalThis.desktopShell;
    try {
      const r = await capture(postCloudJson('/api/x', { body: '{}' }, web));
      assert.equal(r.resolved, false);
      assert.equal(r.err.message, 'cloud_api_unconfigured');
    } finally {
      if (origShell !== undefined) globalThis.desktopShell = origShell;
    }
  });
});

describe('cloudApiClient desktop IPC error convergence', () => {
  it('thrown IPC transport / remote-method errors become stable codes, status kept', async () => {
    const thrown = [
      new TypeError('fetch failed'),
      Object.assign(new Error("Error invoking remote method 'desktop:cloud-post': Error: boom\n    at x"), {}),
      'ipc exploded: <html>'
    ];
    for (const value of thrown) {
      const r = await capture(
        postCloudJson('/api/x', { body: '{}' }, {
          timeoutMs: 0,
          desktopShell: {
            cloudPostJson: async () => {
              throw value;
            }
          }
        })
      );
      assert.equal(r.resolved, false);
      assertStable(r.err, 'cloud_network_error');
    }
    const withStatus = await capture(
      postCloudJson('/api/x', { body: '{}' }, {
        timeoutMs: 0,
        desktopShell: {
          cloudPostJson: async () => {
            throw Object.assign(new Error('HTTP 503 upstream'), { status: 503, body: { a: 1 } });
          }
        }
      })
    );
    assertStable(withStatus.err, 'cloud_http_error');
    assert.equal(withStatus.err.status, 503);
    assert.deepEqual(withStatus.err.body, { a: 1 });
  });

  it('thrown IPC snake_case codes and timeout stay unchanged', async () => {
    for (const code of ['ipc_down', 'timeout', 'cloud_path_blocked']) {
      const r = await capture(
        postCloudJson('/api/x', { body: '{}' }, {
          timeoutMs: 0,
          desktopShell: {
            cloudPostJson: async () => {
              throw new Error(code);
            }
          }
        })
      );
      assert.equal(r.err.message, code);
    }
  });

  it('envelope failure with raw detail / HTML / status text becomes a stable code', async () => {
    const cases = [
      [{ ok: false, status: 500, detail: 'TypeError: fetch failed <html>' }, 'cloud_http_error'],
      [{ ok: false, status: 502, detail: 'HTTP 502' }, 'cloud_http_error'],
      [{ ok: false, status: 0, detail: '' }, 'cloud_network_error'],
      [{ ok: false, status: 0, detail: 'cloud_network_error' }, 'cloud_network_error'],
      [{ ok: false, status: 400, detail: 'cloud_path_blocked' }, 'cloud_path_blocked']
    ];
    for (const [envelope, expected] of cases) {
      const r = await capture(
        postCloudJson('/api/x', { body: '{}' }, {
          timeoutMs: 0,
          desktopShell: { cloudPostJson: async () => envelope }
        })
      );
      assert.equal(r.resolved, false);
      assertStable(r.err, expected);
      assert.equal(r.err.status, envelope.status);
    }
  });
});

describe('checkout / presence / art modules expose only controlled codes', () => {
  it('checkout overlay policy returns only closed decision tokens', () => {
    const decisions = new Set(['show-on-open', 'leave-closed']);
    for (const opts of [
      undefined,
      {},
      { overlayOpen: true },
      { overlayOpen: true, userDismissed: true },
      { overlayOpen: false, userDismissed: false },
      { detail: 'HTTP 502', message: 'Failed to fetch' }
    ]) {
      assert.ok(decisions.has(resolveCheckoutErrorOverlay(opts)));
    }
  });

  it('presence degraded hint notifier receives no error text', () => {
    resetCloudPresenceDegradedHintForTests();
    const calls = [];
    setCloudPresenceDegradedHintNotifier((...args) => calls.push(args));
    const opts = {
      storage: null,
      sessionStorage: null,
      search: '',
      getBaseUrl: () => 'https://example.test'
    };
    noteCloudPresenceNetworkSuccess();
    const results = [
      noteCloudPresenceNetworkFailure(opts),
      noteCloudPresenceNetworkFailure(opts),
      noteCloudPresenceNetworkFailure(opts)
    ];
    for (const result of results) {
      assert.equal(typeof result.notified, 'boolean');
      if (result.reason !== undefined) assert.match(result.reason, /^[a-z_]+$/);
    }
    for (const args of calls) assert.equal(args.length, 0);
    resetCloudPresenceDegradedHintForTests();
  });

  it('art purchase rules return controlled reason codes only', () => {
    const bad = requestArtPurchase({ sheetId: '<html>HTTP 502</html>', email: 'Failed to fetch' });
    assert.equal(bad.ok, false);
    assert.match(bad.reason, /^(unknown_sheet|email_required)$/);
    assert.equal(normalizeArtPurchaseEmail('  A@B.C '), 'a@b.c');
    const hd = resolveArtHd({ sheetId: 'Failed to fetch' });
    assert.equal(hd.ok, false);
    assert.equal(hd.bytes, null);
  });

  it('art HD download failures resolve to controlled reasons without throwing', async () => {
    const cache = createMemoryArtHdCache();
    const base = { artId: 'a', receiptId: 'r', url: '/hd', cache };
    const offline = await cacheIssuedArtHd({
      ...base,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      }
    });
    assert.deepEqual(offline, { ok: false, reason: 'unavailable' });
    const denied = await cacheIssuedArtHd({
      ...base,
      fetchImpl: async () => ({
        ok: false,
        status: 502,
        blob: async () => new Blob(['<html>Bad gateway</html>'])
      })
    });
    assert.deepEqual(denied, { ok: false, reason: 'denied' });
    const broken = await cacheIssuedArtHd({
      ...base,
      fetchImpl: async () => ({
        ok: true,
        blob: async () => {
          throw new Error('network error while reading body');
        }
      })
    });
    assert.deepEqual(broken, { ok: false, reason: 'unavailable' });
    assert.equal(await readArtHd('a', cache), null);
  });
});
