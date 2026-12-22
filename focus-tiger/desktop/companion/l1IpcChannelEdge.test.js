/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guard for desktop/companion/l1Ipc.js channel wiring (beyond the paid gate
 * already covered by companionMainEntitlementGate.test.js):
 * sync allowed flag, status / ensure / unload delegation, set-focusing coercion,
 * payload normalization on ungated companion channels, personal-memory channels
 * and local-backup companion file channels. Offline: temp userData dir only.
 */

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { attachCompanionL1Ipc, isCompanionL1Allowed } from './l1Ipc.js';
import { isCompanionL1Allowed as capabilityAllowed } from './l1Capability.js';
import {
  readYinPersonalMemoryState,
  setYinPersonalMemoryConsent
} from './yinPersonalMemoryPersistence.js';

let userDataDir = '';

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'ft-l1ipc-edge-'));
});

afterEach(() => {
  if (userDataDir) rmSync(userDataDir, { recursive: true, force: true });
  userDataDir = '';
});

function setup({ mainWindow = null } = {}) {
  const handlers = new Map();
  const listeners = new Map();
  const runtime = attachCompanionL1Ipc({
    ipcMain: {
      on: (ch, fn) => listeners.set(ch, fn),
      handle: (ch, fn) => handlers.set(ch, fn)
    },
    app: { getPath: () => userDataDir, isPackaged: false },
    getMainWindow: () => mainWindow
  });
  return { handlers, listeners, runtime };
}

const BAD_PAYLOADS = [undefined, null, 'str', 42, true, ['a']];

describe('l1Ipc edge: registration and runtime channels', () => {
  it('registers the sync allowed channel and every expected handle channel once', () => {
    const { handlers, listeners } = setup();
    assert.equal(typeof listeners.get('desktop:companion-allowed'), 'function');
    for (const ch of [
      'desktop:companion-status',
      'desktop:companion-ensure',
      'desktop:companion-unload',
      'desktop:companion-set-focusing',
      'desktop:companion-generate',
      'desktop:companion-classify-read-tool',
      'desktop:companion-semantic-shadow-classify',
      'desktop:companion-semantic-live-classify',
      'desktop:companion-product-knowledge-gate',
      'desktop:companion-semantic-crisis-score',
      'desktop:companion-append-turn-log',
      'desktop:yin-personal-memory-get',
      'desktop:yin-personal-memory-set-consent',
      'desktop:yin-personal-memory-remember-from-confide',
      'desktop:yin-personal-memory-record-opt-out',
      'desktop:yin-personal-memory-suppress-post-recall',
      'desktop:yin-personal-memory-forget',
      'desktop:local-backup-read-companion-files',
      'desktop:local-backup-write-companion-files'
    ]) {
      assert.equal(typeof handlers.get(ch), 'function', ch);
    }
  });

  it('sync desktop:companion-allowed returns the runtime allowed flag', () => {
    const { listeners, runtime } = setup();
    const event = {};
    listeners.get('desktop:companion-allowed')(event);
    assert.equal(typeof event.returnValue, 'boolean');
    assert.equal(event.returnValue, runtime.allowed);
  });

  it('re-exports the capability gate unchanged', () => {
    assert.equal(isCompanionL1Allowed, capabilityAllowed);
  });

  it('status returns the runtime snapshot object', async () => {
    const { handlers, runtime } = setup();
    const snap = await handlers.get('desktop:companion-status')({});
    assert.equal(typeof snap, 'object');
    assert.deepEqual(snap, runtime.snapshot());
  });

  it('set-focusing coerces truthy / falsy payloads to booleans', async () => {
    const { handlers, runtime } = setup();
    const seen = [];
    runtime.setFocusing = async (v) => {
      seen.push(v);
      return v;
    };
    for (const v of [true, 1, 'yes', {}, false, 0, '', null, undefined]) {
      await handlers.get('desktop:companion-set-focusing')({}, v);
    }
    assert.deepEqual(seen, [true, true, true, true, false, false, false, false, false]);
  });

  it('ungated companion channels normalize non-object payloads to {} (arrays pass through as objects)', async () => {
    const { handlers, runtime } = setup();
    const map = {
      'desktop:companion-semantic-shadow-classify': 'semanticShadowClassify',
      'desktop:companion-semantic-live-classify': 'semanticLiveClassify',
      'desktop:companion-product-knowledge-gate': 'semanticProductKnowledgeGate',
      'desktop:companion-semantic-crisis-score': 'scoreSemanticCrisis',
      'desktop:companion-append-turn-log': 'appendTurnLogFromRenderer'
    };
    for (const [ch, method] of Object.entries(map)) {
      const calls = [];
      runtime[method] = async (p) => {
        calls.push(p);
        return { ok: true };
      };
      for (const bad of BAD_PAYLOADS) {
        const res = await handlers.get(ch)({}, bad);
        assert.deepEqual(res, { ok: true }, ch);
      }
      BAD_PAYLOADS.forEach((bad, i) => {
        if (Array.isArray(bad)) assert.equal(calls[i], bad, ch);
        else assert.deepEqual(calls[i], {}, ch);
      });
      const good = { text: 'hello' };
      await handlers.get(ch)({}, good);
      assert.equal(calls.at(-1), good, ch);
    }
  });

  it('runtime constructed with a destroyed or missing main window does not throw on snapshot', () => {
    for (const win of [null, { isDestroyed: () => true, webContents: {} }]) {
      const { runtime } = setup({ mainWindow: win });
      assert.equal(typeof runtime.snapshot(), 'object');
    }
  });
});

describe('l1Ipc edge: personal memory channels', () => {
  it('get returns the default state for a fresh userData dir', async () => {
    const { handlers } = setup();
    const state = await handlers.get('desktop:yin-personal-memory-get')({});
    assert.deepEqual(state, await readYinPersonalMemoryState(userDataDir));
  });

  it('set-consent coerces to boolean and persists', async () => {
    const { handlers } = setup();
    await handlers.get('desktop:yin-personal-memory-set-consent')({}, 'truthy');
    const on = await readYinPersonalMemoryState(userDataDir);
    await handlers.get('desktop:yin-personal-memory-set-consent')({}, 0);
    const off = await readYinPersonalMemoryState(userDataDir);
    assert.equal(on.consent, 'granted');
    assert.notEqual(off.consent, 'granted');
    await handlers.get('desktop:yin-personal-memory-set-consent')({}, true);
    assert.equal((await readYinPersonalMemoryState(userDataDir)).consent, 'granted');
  });

  it('remember / opt-out / suppress / forget tolerate non-object or non-string payloads without throwing', async () => {
    const { handlers } = setup();
    for (const ch of [
      'desktop:yin-personal-memory-remember-from-confide',
      'desktop:yin-personal-memory-record-opt-out',
      'desktop:yin-personal-memory-suppress-post-recall'
    ]) {
      for (const bad of BAD_PAYLOADS) {
        await assert.doesNotReject(async () => handlers.get(ch)({}, bad), `${ch} ${String(bad)}`);
      }
    }
    for (const bad of [undefined, null, 42, {}, ['x']]) {
      await assert.doesNotReject(async () => handlers.get('desktop:yin-personal-memory-forget')({}, bad));
    }
  });

  it('remember-from-confide without consent does not persist memory entries', async () => {
    const { handlers } = setup();
    await setYinPersonalMemoryConsent(userDataDir, false);
    await handlers.get('desktop:yin-personal-memory-remember-from-confide')({}, {
      text: 'I like quiet mornings by the river'
    });
    const state = await readYinPersonalMemoryState(userDataDir);
    const entries = Array.isArray(state?.entries) ? state.entries : [];
    assert.equal(entries.length, 0);
  });
});

describe('l1Ipc edge: local backup companion file channels', () => {
  it('read on a fresh dir returns null memory', async () => {
    const { handlers } = setup();
    assert.deepEqual(await handlers.get('desktop:local-backup-read-companion-files')({}), {
      yinPersonalMemory: null
    });
  });

  it('write then read round-trips yinPersonalMemory; non-object bundles are ignored', async () => {
    const { handlers } = setup();
    const mem = { version: 1, entries: [{ id: 'm1', text: 'tea' }] };
    assert.deepEqual(
      await handlers.get('desktop:local-backup-write-companion-files')({}, { yinPersonalMemory: mem }),
      { ok: true }
    );
    assert.deepEqual(
      (await handlers.get('desktop:local-backup-read-companion-files')({})).yinPersonalMemory,
      mem
    );
    for (const bad of BAD_PAYLOADS) {
      assert.deepEqual(await handlers.get('desktop:local-backup-write-companion-files')({}, bad), { ok: true });
    }
    assert.deepEqual(
      (await handlers.get('desktop:local-backup-read-companion-files')({})).yinPersonalMemory,
      mem
    );
  });

  it('legacy confideTurnsJsonl is never written back to disk', async () => {
    const { handlers } = setup();
    await handlers.get('desktop:local-backup-write-companion-files')({}, {
      confideTurnsJsonl: '{"turn":1}\n'
    });
    assert.equal(existsSync(join(userDataDir, 'companion-l2', 'turns.jsonl')), false);
    const read = await handlers.get('desktop:local-backup-read-companion-files')({});
    assert.equal('confideTurnsJsonl' in read, false);
  });

  it('write with yinPersonalMemory null clears the stored file content', async () => {
    const { handlers } = setup();
    await handlers.get('desktop:local-backup-write-companion-files')({}, {
      yinPersonalMemory: { entries: [1] }
    });
    await handlers.get('desktop:local-backup-write-companion-files')({}, { yinPersonalMemory: null });
    const file = join(userDataDir, 'companion-l2', 'yin-personal-memory.json');
    assert.equal(readFileSync(file, 'utf8'), '');
    assert.equal((await handlers.get('desktop:local-backup-read-companion-files')({})).yinPersonalMemory, null);
  });
});
