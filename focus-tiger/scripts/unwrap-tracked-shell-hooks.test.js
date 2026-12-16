/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

function wrapTracked(inner) {
  const script = `
import json, base64, sys
inner = sys.argv[1]
b64 = base64.b64encode(inner.encode()).decode()
print("FT_AGENT_CONV_ID=%s FT_AGENT_TRACK_ROOT=%s python3 %s %s" % (
    json.dumps("cid"),
    json.dumps("/tmp/session-tails"),
    json.dumps("/repo/.cursor/hooks/track-and-run-launcher.py"),
    json.dumps(b64),
))
`;
  return execFileSync('python3', ['-c', script, inner], { encoding: 'utf8' }).trim();
}

function run(hookName, command) {
  const result = spawnSync('bash', [join(repoRoot, '.cursor/hooks', hookName)], {
    input: JSON.stringify({ command }),
    encoding: 'utf8'
  });
  const parsed = JSON.parse(result.stdout);
  return parsed.permission;
}

describe('session-tail wrapper still hits the other security hooks', () => {
  it('shell_guard denies a wrapped rm -rf and allows a wrapped ls', () => {
    assert.equal(run('shell_guard.sh', wrapTracked('rm -rf /tmp/ft-unwrap-test')), 'deny');
    assert.equal(run('shell_guard.sh', wrapTracked('ls')), 'allow');
  });

  it('local heavy e2e still denies a wrapped full test:e2e', () => {
    assert.equal(run('gate-local-heavy-e2e.sh', wrapTracked('npm run test:e2e')), 'deny');
    assert.equal(run('gate-local-heavy-e2e.sh', wrapTracked('npm run test:e2e:smoke')), 'allow');
  });
});
