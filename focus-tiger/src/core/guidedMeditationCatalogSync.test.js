/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { GUIDED_MEDITATION_SCRIPT_LESSONS } from './guidedMeditationScriptCatalog.js';
import {
  GUIDED_MEDITATION_CATALOG_STORAGE_KEY,
  getActiveGuidedMeditationScriptLessons,
  resetGuidedMeditationCatalogOverlayForTests
} from './guidedMeditationCatalogOverlay.js';
import {
  GUIDED_MEDITATION_CATALOG_ENDPOINT,
  refreshGuidedMeditationCatalog,
  resetGuidedMeditationCatalogSyncForTests
} from './guidedMeditationCatalogSync.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const ids = (rows) => rows.map((r) => r.id);
const base = { cloudBaseUrl: 'https://cloud.example', search: '', force: true };

beforeEach(() => {
  resetGuidedMeditationCatalogOverlayForTests();
  resetGuidedMeditationCatalogSyncForTests();
});

describe('guidedMeditationCatalogSync', () => {
  it('applies a valid remote catalog and caches the normalized snapshot', async () => {
    const storage = memoryStorage();
    let calledPath = '';
    const result = await refreshGuidedMeditationCatalog({
      ...base,
      storage,
      postJson: async (path) => {
        calledPath = path;
        return {
          schemaVersion: 1,
          source: 'kv',
          scriptLessons: [{ id: 'body-scan-relaxation', enabled: false }]
        };
      }
    });
    assert.equal(calledPath, GUIDED_MEDITATION_CATALOG_ENDPOINT);
    assert.deepEqual(result, { status: 'applied' });
    assert.deepEqual(ids(getActiveGuidedMeditationScriptLessons()), [
      'breath-anchor-beginner',
      'thoughts-letting-go'
    ]);
    assert.ok(storage.getItem(GUIDED_MEDITATION_CATALOG_STORAGE_KEY));
  });

  it('network failure / timeout keeps the cached or built-in catalog', async () => {
    const storage = memoryStorage();
    const failed = await refreshGuidedMeditationCatalog({
      ...base,
      storage,
      postJson: async () => {
        throw new Error('offline');
      }
    });
    assert.deepEqual(failed, { status: 'failed' });
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);

    const timeout = await refreshGuidedMeditationCatalog({
      ...base,
      storage,
      timeoutMs: 5,
      postJson: () => new Promise(() => {})
    });
    assert.deepEqual(timeout, { status: 'failed' });
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
  });

  it('malformed payload or unknown schema leaves the current catalog untouched', async () => {
    for (const payload of [null, 'x', { schemaVersion: 99, scriptLessons: [{ id: 'body-scan-relaxation', enabled: false }] }]) {
      const result = await refreshGuidedMeditationCatalog({
        ...base,
        storage: memoryStorage(),
        postJson: async () => payload
      });
      assert.ok(['failed', 'unchanged'].includes(result.status), JSON.stringify(result));
      assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
    }
  });

  it('freeze response (no overrides) clears a previously cached overlay', async () => {
    const storage = memoryStorage();
    await refreshGuidedMeditationCatalog({
      ...base,
      storage,
      postJson: async () => ({
        schemaVersion: 1,
        scriptLessons: [{ id: 'body-scan-relaxation', nominalMinutes: 9 }]
      })
    });
    assert.equal(
      getActiveGuidedMeditationScriptLessons().find((l) => l.id === 'body-scan-relaxation').nominalMinutes,
      9
    );
    const result = await refreshGuidedMeditationCatalog({
      ...base,
      storage,
      postJson: async () => ({
        schemaVersion: 1,
        source: 'freeze',
        scriptLessons: JSON.parse(JSON.stringify(GUIDED_MEDITATION_SCRIPT_LESSONS)),
        mediaLessons: []
      })
    });
    assert.deepEqual(result, { status: 'cleared' });
    assert.equal(storage.getItem(GUIDED_MEDITATION_CATALOG_STORAGE_KEY), null);
    assert.equal(getActiveGuidedMeditationScriptLessons(), GUIDED_MEDITATION_SCRIPT_LESSONS);
  });

  it('skips when disabled by query flag or missing cloud base', async () => {
    let calls = 0;
    const postJson = async () => {
      calls++;
      return null;
    };
    assert.deepEqual(
      await refreshGuidedMeditationCatalog({ ...base, search: '?guidedCatalog=0', postJson }),
      { status: 'skipped' }
    );
    assert.deepEqual(
      await refreshGuidedMeditationCatalog({ ...base, cloudBaseUrl: '', postJson }),
      { status: 'skipped' }
    );
    assert.equal(calls, 0);
  });
});
