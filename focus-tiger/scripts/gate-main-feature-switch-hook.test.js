/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const hookPath = join(repoRoot, '.cursor/hooks/gate-main-feature-switch.sh');

const primaryOnFeature = {
  cwd: '/repo',
  roots: {
    '/repo': { primary: true, branch: 'feature/a' },
    '/wt': { primary: false, branch: 'feature/b' }
  }
};

function decision(command, fixture = primaryOnFeature) {
  const stdin = JSON.stringify({
    command,
    cwd: fixture && fixture.cwd,
    ft_main_switch_fixture: fixture
  });
  const out = spawnSync('bash', [hookPath], {
    input: stdin,
    encoding: 'utf8',
    cwd: repoRoot
  });
  assert.equal(out.status, 0, out.stderr);
  return JSON.parse(out.stdout.trim() || '{}');
}

describe('gate-main-feature-switch beforeShellExecution hook', () => {
  it('is wired fail-closed on checkout and switch', () => {
    const config = JSON.parse(readFileSync(join(repoRoot, '.cursor/hooks.json'), 'utf8'));
    const hit = config.hooks.beforeShellExecution.find((item) =>
      String(item.command).includes('gate-main-feature-switch.sh')
    );
    assert.ok(hit);
    assert.equal(hit.failClosed, true);
    assert.match(hit.matcher, /checkout/);
    assert.match(hit.matcher, /switch/);
  });

  it('denies switching the primary checkout from one feature branch to another', () => {
    const parsed = decision('git checkout feature/b');
    assert.equal(parsed.permission, 'deny');
    assert.match(parsed.agent_message, /gate-main-feature-switch/);
    assert.match(parsed.agent_message, /feature\/b/);
    assert.match(parsed.user_message, /worktree/);
  });

  it('denies git switch and checkout -b onto another topic branch', () => {
    assert.equal(decision('git switch fix/other').permission, 'deny');
    assert.equal(decision('git checkout -b chore/new origin/develop').permission, 'deny');
    assert.equal(decision('git switch -c docs/note').permission, 'deny');
  });

  it('denies the two-step bypass of leaving for develop first', () => {
    assert.equal(decision('git checkout develop').permission, 'deny');
    assert.equal(decision('git switch main').permission, 'deny');
  });

  it('denies entering a topic branch while the primary checkout is on develop', () => {
    const parsed = decision('git checkout feature/b', {
      cwd: '/repo',
      roots: { '/repo': { primary: true, branch: 'develop' } }
    });
    assert.equal(parsed.permission, 'deny');
  });

  it('allows develop to main, the same branch, path checkout, and worktree add', () => {
    assert.equal(
      decision('git checkout main', {
        cwd: '/repo',
        roots: { '/repo': { primary: true, branch: 'develop' } }
      }).permission,
      'allow'
    );
    assert.equal(decision('git checkout feature/a').permission, 'allow');
    assert.equal(decision('git checkout -- focus-tiger/src/main.js').permission, 'allow');
    assert.equal(decision('git checkout feature/b -- focus-tiger/src/main.js').permission, 'allow');
    assert.equal(decision('git checkout focus-tiger/src/ui/HomeShell.js').permission, 'allow');
    assert.equal(
      decision('git worktree add -b feature/b /sibling origin/develop').permission,
      'allow'
    );
  });

  it('allows checkout inside a linked worktree and via git -C', () => {
    assert.equal(decision('cd /wt && git checkout feature/b').permission, 'allow');
    assert.equal(decision('git -C /wt switch feature/b').permission, 'allow');
  });

  it('still denies when the checkout is wrapped or pointed at the primary repo', () => {
    assert.equal(decision("bash -lc 'git checkout feature/b'").permission, 'deny');
    assert.equal(decision('FT_ALLOW_MAIN_FEATURE_SWITCH=1 git checkout feature/b').permission, 'deny');
    assert.equal(decision('git -C /repo checkout feature/b', {
      cwd: '/wt',
      roots: primaryOnFeature.roots
    }).permission, 'deny');
  });

  it('does not treat a commit message that mentions checkout as a switch', () => {
    assert.equal(
      decision('git commit -m "do not git checkout feature/b in the primary repo"').permission,
      'allow'
    );
  });

  it('denies a primary checkout hidden inside the session-tail wrapper', () => {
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
    const wrapped = execFileSync('python3', ['-c', script, 'git checkout feature/b'], {
      encoding: 'utf8'
    }).trim();
    assert.equal(decision(wrapped).permission, 'deny');
  });
});
