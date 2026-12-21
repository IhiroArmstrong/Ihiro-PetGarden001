/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Main-process read-hybrid classify: language gate aligned with outputGate
// COVERED_USER_LOCALES (en / ja). An explicit uncovered locale (zh) returns
// before any readiness / model work.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CompanionL1Runtime } from './l1Runtime.js';

function makeRuntime() {
  return new CompanionL1Runtime({
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ft-classify-locale-')),
    getWebContents: () => null,
    totalMemBytes: 64 * 1024 ** 3,
    env: { ...process.env, FT_COMPANION_L1_NODE: '/nonexistent/ft-classify-locale-node' }
  });
}

describe('classifyReadTool language gate', () => {
  it('zh is refused as uncovered_language before ensureReady', async () => {
    const rt = makeRuntime();
    let ensureCalls = 0;
    rt.ensureReady = async () => {
      ensureCalls += 1;
      return { ok: false, reason: 'not_ready' };
    };
    const res = await rt.classifyReadTool({ prompt: 'p', userText: 'u', locale: 'zh' });
    assert.deepEqual(res, { ok: false, reason: 'uncovered_language' });
    assert.equal(ensureCalls, 0);
  });

  it('en / ja pass the language gate and continue to the existing checks', async () => {
    for (const locale of ['en', 'ja']) {
      const rt = makeRuntime();
      const res = await rt.classifyReadTool({ prompt: '', userText: 'u', locale });
      assert.notEqual(res.reason, 'uncovered_language', locale);
      assert.equal(res.ok, false);
    }
  });

  it('payload without locale keeps legacy behaviour', async () => {
    const rt = makeRuntime();
    const res = await rt.classifyReadTool({ prompt: '', userText: 'u' });
    assert.notEqual(res.reason, 'uncovered_language');
  });
});
