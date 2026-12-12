/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const hookPath = join(repoRoot, '.cursor/hooks/gate-handtest-ready-url.sh');

function runHook(transcriptLines, loopCount = 0) {
  const dir = mkdtempSync(join(tmpdir(), 'ft-handtest-hook-'));
  const transcript = join(dir, 't.jsonl');
  writeFileSync(transcript, `${transcriptLines.join('\n')}\n`);
  const stdin = JSON.stringify({
    hook_event_name: 'stop',
    status: 'completed',
    loop_count: loopCount,
    transcript_path: transcript
  });
  return spawnSync('bash', [hookPath], {
    input: stdin,
    encoding: 'utf8',
    cwd: repoRoot
  });
}

describe('gate-handtest-ready-url stop hook', () => {
  it('fails open on hooks.json (failClosed false)', () => {
    const config = JSON.parse(
      readFileSync(join(repoRoot, '.cursor/hooks.json'), 'utf8')
    );
    const stop = config.hooks.stop.find((h) =>
      String(h.command).includes('gate-handtest-ready-url.sh')
    );
    assert.ok(stop);
    assert.equal(stop.failClosed, false);
    assert.equal(stop.loop_limit, 1);
  });

  it('emits followup when handtest invited without local URL', () => {
    const line = JSON.stringify({
      role: 'assistant',
      message: {
        content: [
          {
            type: 'text',
            text: '### 请你操作\n1. 去 Safari 复测新首页\n'
          }
        ]
      }
    });
    const out = runHook([line]);
    assert.equal(out.status, 0);
    const parsed = JSON.parse(out.stdout.trim() || '{}');
    assert.match(String(parsed.followup_message || ''), /127\.0\.0\.1/);
  });

  it('passes when full local URL is present', () => {
    const line = JSON.stringify({
      role: 'assistant',
      message: {
        content: [
          {
            type: 'text',
            text: '[v2](http://127.0.0.1:5178/?product=1&homeLayout=v2)\n### 请你操作\n'
          }
        ]
      }
    });
    const out = runHook([line]);
    assert.equal(out.status, 0);
    assert.equal(out.stdout.trim(), '{}');
  });
});