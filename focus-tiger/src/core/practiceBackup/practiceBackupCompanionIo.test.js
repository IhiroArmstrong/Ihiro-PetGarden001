/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First-pack core coverage wave 3 — practiceBackupCompanionIo (UJ-46 local backup, Electron companion files).

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  readCompanionBackupBundle,
  writeCompanionBackupBundle
} from './practiceBackupCompanionIo.js';

const hadOwn = Object.prototype.hasOwnProperty.call(globalThis, 'desktopShell');
const original = globalThis.desktopShell;

function setBridge(localBackup) {
  globalThis.desktopShell =
    localBackup === undefined ? { isDesktop: true } : { isDesktop: true, localBackup };
}

beforeEach(() => {
  delete globalThis.desktopShell;
});

afterEach(() => {
  if (hadOwn) globalThis.desktopShell = original;
  else delete globalThis.desktopShell;
});

describe('practiceBackupCompanionIo · readCompanionBackupBundle without desktop bridge', () => {
  it('returns null on web (no desktopShell)', async () => {
    assert.equal(await readCompanionBackupBundle(), null);
  });

  it('returns null when bridge has no localBackup', async () => {
    setBridge(undefined);
    assert.equal(await readCompanionBackupBundle(), null);
  });

  it('returns null when readCompanionFiles is not a function', async () => {
    setBridge({ readCompanionFiles: 'nope' });
    assert.equal(await readCompanionBackupBundle(), null);
  });

  it('returns null when desktopShell is not an object', async () => {
    globalThis.desktopShell = 'desktop';
    assert.equal(await readCompanionBackupBundle(), null);
  });
});

describe('practiceBackupCompanionIo · readCompanionBackupBundle with bridge', () => {
  it('returns normalized companion files and drops unknown keys', async () => {
    let calls = 0;
    setBridge({
      readCompanionFiles: async () => {
        calls += 1;
        return {
          yinPersonalMemory: { memories: [{ id: '1' }] },
          confideTurnsJsonl: '{"a":1}\n',
          extra: 'dropped'
        };
      }
    });
    const out = await readCompanionBackupBundle();
    assert.deepEqual(out, {
      yinPersonalMemory: { memories: [{ id: '1' }] },
      confideTurnsJsonl: '{"a":1}\n'
    });
    assert.equal(calls, 1);
  });

  it('keeps explicit null fields', async () => {
    setBridge({ readCompanionFiles: async () => ({ yinPersonalMemory: null }) });
    assert.deepEqual(await readCompanionBackupBundle(), { yinPersonalMemory: null });
  });

  it('coerces a non-string confideTurnsJsonl to null', async () => {
    setBridge({
      readCompanionFiles: async () => ({ yinPersonalMemory: null, confideTurnsJsonl: 5 })
    });
    assert.deepEqual(await readCompanionBackupBundle(), {
      yinPersonalMemory: null,
      confideTurnsJsonl: null
    });
  });

  it('returns null for null, non-object, or unrelated payloads', async () => {
    for (const raw of [null, undefined, 'str', 7, [], { unrelated: 1 }, {}]) {
      setBridge({ readCompanionFiles: async () => raw });
      assert.equal(await readCompanionBackupBundle(), null, JSON.stringify(raw));
    }
  });

  it('swallows read errors and returns null', async () => {
    setBridge({
      readCompanionFiles: async () => {
        throw new Error('io');
      }
    });
    assert.equal(await readCompanionBackupBundle(), null);
    setBridge({
      readCompanionFiles: () => {
        throw 'sync-throw';
      }
    });
    assert.equal(await readCompanionBackupBundle(), null);
  });

  it('is idempotent across repeated reads', async () => {
    setBridge({ readCompanionFiles: async () => ({ yinPersonalMemory: { memories: [] } }) });
    const a = await readCompanionBackupBundle();
    const b = await readCompanionBackupBundle();
    assert.deepEqual(a, b);
  });
});

describe('practiceBackupCompanionIo · writeCompanionBackupBundle', () => {
  it('is a no-op success for null / undefined bundles and never calls the bridge', async () => {
    let calls = 0;
    setBridge({
      writeCompanionFiles: async () => {
        calls += 1;
        return { ok: true };
      }
    });
    assert.deepEqual(await writeCompanionBackupBundle(null), { ok: true });
    assert.deepEqual(await writeCompanionBackupBundle(undefined), { ok: true });
    assert.equal(calls, 0);
  });

  it('succeeds without a bridge (web) and without writeCompanionFiles', async () => {
    assert.deepEqual(await writeCompanionBackupBundle({ yinPersonalMemory: null }), { ok: true });
    setBridge(undefined);
    assert.deepEqual(await writeCompanionBackupBundle({ yinPersonalMemory: null }), { ok: true });
    setBridge({ writeCompanionFiles: 'nope' });
    assert.deepEqual(await writeCompanionBackupBundle({ yinPersonalMemory: null }), { ok: true });
  });

  it('writes the normalized bundle', async () => {
    let written;
    setBridge({
      writeCompanionFiles: async (b) => {
        written = b;
        return { ok: true };
      }
    });
    const res = await writeCompanionBackupBundle({
      yinPersonalMemory: { memories: [] },
      confideTurnsJsonl: 'x',
      extra: 1
    });
    assert.deepEqual(res, { ok: true });
    assert.deepEqual(written, { yinPersonalMemory: { memories: [] }, confideTurnsJsonl: 'x' });
  });

  it('normalizes a non-string confideTurnsJsonl to null before writing', async () => {
    let written;
    setBridge({
      writeCompanionFiles: async (b) => {
        written = b;
        return { ok: true };
      }
    });
    await writeCompanionBackupBundle({ confideTurnsJsonl: 5 });
    assert.deepEqual(written, { confideTurnsJsonl: null });
  });

  it('treats a missing / undefined bridge result as success', async () => {
    setBridge({ writeCompanionFiles: async () => undefined });
    assert.deepEqual(await writeCompanionBackupBundle({ yinPersonalMemory: null }), { ok: true });
  });

  it('reports bridge failure with its reason, or a default reason', async () => {
    setBridge({ writeCompanionFiles: async () => ({ ok: false, reason: 'denied' }) });
    assert.deepEqual(await writeCompanionBackupBundle({ yinPersonalMemory: null }), {
      ok: false,
      reason: 'denied'
    });
    setBridge({ writeCompanionFiles: async () => ({ ok: false }) });
    assert.deepEqual(await writeCompanionBackupBundle({ yinPersonalMemory: null }), {
      ok: false,
      reason: 'companion_write_failed'
    });
  });

  it('maps thrown errors to { ok: false, reason }', async () => {
    setBridge({
      writeCompanionFiles: async () => {
        throw new Error('disk full');
      }
    });
    assert.deepEqual(await writeCompanionBackupBundle({ yinPersonalMemory: null }), {
      ok: false,
      reason: 'disk full'
    });
    setBridge({
      writeCompanionFiles: async () => {
        throw 'strfail';
      }
    });
    assert.deepEqual(await writeCompanionBackupBundle({ yinPersonalMemory: null }), {
      ok: false,
      reason: 'companion_write_failed'
    });
  });

  it('does not mutate the caller bundle', async () => {
    setBridge({ writeCompanionFiles: async () => ({ ok: true }) });
    const bundle = { yinPersonalMemory: { memories: [{ id: 'a' }] }, confideTurnsJsonl: 'z', extra: 1 };
    const snapshot = structuredClone(bundle);
    await writeCompanionBackupBundle(bundle);
    assert.deepEqual(bundle, snapshot);
  });

  it('round-trips what was written back through read', async () => {
    let stored = null;
    setBridge({
      writeCompanionFiles: async (b) => {
        stored = b;
        return { ok: true };
      },
      readCompanionFiles: async () => stored
    });
    const bundle = { yinPersonalMemory: { memories: [{ id: 'm' }] }, confideTurnsJsonl: 'line\n' };
    assert.deepEqual(await writeCompanionBackupBundle(bundle), { ok: true });
    assert.deepEqual(await readCompanionBackupBundle(), bundle);
  });

  it('observation: malformed non-object bundles are forwarded to the bridge as-is', async () => {
    const seen = [];
    setBridge({
      writeCompanionFiles: async (b) => {
        seen.push(b);
        return { ok: true };
      }
    });
    assert.deepEqual(await writeCompanionBackupBundle('garbage'), { ok: true });
    assert.deepEqual(await writeCompanionBackupBundle([1]), { ok: true });
    assert.deepEqual(seen, ['garbage', [1]]);
  });
});
