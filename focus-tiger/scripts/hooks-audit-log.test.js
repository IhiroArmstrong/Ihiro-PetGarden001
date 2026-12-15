/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Local agent audit JSONL hook — smoke test (no LLM).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const auditScript = join(repoRoot, '.cursor/hooks/agent_audit_log.sh');

describe('hooks agent audit log', () => {
  it('appends beforeShellExecution line and returns allow', () => {
    const stateRoot = mkdtempSync(join(tmpdir(), 'ft-audit-'));
    const env = { ...process.env, FOCUS_TIGER_HOOK_STATE_ROOT: stateRoot, AUDIT_EVENT: 'beforeShellExecution' };
    const run = spawnSync(
      'bash',
      [auditScript],
      {
        env,
        input: JSON.stringify({
          conversation_id: 'test-cid',
          command: 'npm run test:e2e:smoke',
        }),
        encoding: 'utf8',
      }
    );
    assert.equal(run.status, 0, `stderr=${run.stderr} stdout=${run.stdout}`);
    const body = JSON.parse(run.stdout.trim());
    assert.equal(body.permission, 'allow');
    const logPath = join(stateRoot, 'agent-audit.jsonl');
    assert.ok(existsSync(logPath), 'audit log missing');
    const lines = readFileSync(logPath, 'utf8').trim().split('\n');
    const row = JSON.parse(lines.at(-1));
    assert.equal(row.event, 'beforeShellExecution');
    assert.equal(row.conversation_id, 'test-cid');
    rmSync(stateRoot, { recursive: true, force: true });
  });
});