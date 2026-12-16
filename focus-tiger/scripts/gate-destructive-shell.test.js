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
const hook = join(repoRoot, '.cursor/hooks/gate-destructive-shell.sh');

function classify(command) {
  const result = spawnSync(hook, {
    input: JSON.stringify({ command }),
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout).permission;
}

describe('gate-destructive-shell compound and push shapes', () => {
  it('allows ordinary push, pr create, and merge-base', () => {
    assert.equal(classify('git push origin HEAD'), 'allow');
    assert.equal(classify('git push -u origin HEAD'), 'allow');
    assert.equal(classify('git merge-base HEAD origin/develop'), 'allow');
    assert.equal(classify('gh pr create --fill'), 'allow');
  });

  it('asks for force, delete, plus-refspec, colon-delete, and mirror', () => {
    assert.equal(classify('git push --force origin HEAD'), 'ask');
    assert.equal(classify('git push -uf origin HEAD'), 'ask');
    assert.equal(classify('git push origin +feature'), 'ask');
    assert.equal(classify('git push --delete origin feature'), 'ask');
    assert.equal(classify('git push origin :feature'), 'ask');
    assert.equal(classify('git push --mirror origin'), 'ask');
  });

  it('does not allow a compound command because one segment is safe', () => {
    assert.equal(
      classify('git merge-base HEAD origin/develop && git push --force origin HEAD'),
      'ask'
    );
    assert.equal(classify('git push origin HEAD && git reset --hard'), 'ask');
    assert.equal(classify('gh pr create --fill && gh pr merge 1'), 'ask');
  });

  it('asks when high-risk git/gh is wrapped in a shell or prefix', () => {
    assert.equal(classify("bash -lc 'git push --force origin HEAD'"), 'ask');
    assert.equal(classify("bash -c 'git push --force origin HEAD'"), 'ask');
    assert.equal(classify("sh -c 'gh pr merge 1'"), 'ask');
    assert.equal(classify('command git push --force origin HEAD'), 'ask');
    assert.equal(classify('/usr/bin/git push --force origin HEAD'), 'ask');
    assert.equal(classify('env git push --force origin HEAD'), 'ask');
    assert.equal(classify('(git push --force origin HEAD)'), 'ask');
    assert.equal(classify('sudo git push --force origin HEAD'), 'ask');
    assert.equal(classify('echo $(git push --force origin HEAD)'), 'ask');
  });

  it('asks when a prefix or keyword hides a high-risk git/gh later in the segment', () => {
    assert.equal(classify("eval 'git push --force origin HEAD'"), 'ask');
    assert.equal(classify('nohup git push --force origin HEAD'), 'ask');
    assert.equal(classify('timeout 10 git push --force origin HEAD'), 'ask');
    assert.equal(classify('nice git push --force origin HEAD'), 'ask');
    assert.equal(classify('xargs git push --force origin HEAD'), 'ask');
    assert.equal(classify('{ git push --force origin HEAD; }'), 'ask');
    assert.equal(classify('if true; then git push --force origin HEAD; fi'), 'ask');
    assert.equal(classify("bash -c $'git push --force origin HEAD'"), 'ask');
    assert.equal(classify('time git push --force origin HEAD'), 'ask');
    assert.equal(classify('doas git push --force origin HEAD'), 'ask');
  });
});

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

describe('gate-destructive-shell track-and-run payload', () => {
  it('judges the decoded command, not the session-tail wrapper', () => {
    assert.equal(classify(wrapTracked('git push origin HEAD')), 'allow');
    assert.equal(classify(wrapTracked('git push -u origin HEAD')), 'allow');
    assert.equal(classify(wrapTracked('gh pr create --fill')), 'allow');
    assert.equal(classify(wrapTracked('git merge-base HEAD origin/develop')), 'allow');
    assert.equal(classify(wrapTracked('git push --force origin HEAD')), 'ask');
    assert.equal(classify(wrapTracked('git push -uf origin HEAD')), 'ask');
    assert.equal(classify(wrapTracked('git push origin +feature')), 'ask');
    assert.equal(classify(wrapTracked('git push --delete origin feature')), 'ask');
    assert.equal(
      classify(wrapTracked('git merge-base HEAD origin/develop && git push --force origin HEAD')),
      'ask'
    );
    assert.equal(classify(wrapTracked('gh pr create --fill && gh pr merge 1')), 'ask');
  });

  it('asks when the wrapper payload cannot be decoded', () => {
    const broken =
      'FT_AGENT_CONV_ID="cid" FT_AGENT_TRACK_ROOT="/tmp" python3 "/repo/.cursor/hooks/track-and-run-launcher.py" "!!!!"';
    assert.equal(classify(broken), 'ask');
  });

  it('still unwraps the legacy bash track-and-run wrapper', () => {
    const legacyScript = `
import json, base64, sys
inner = sys.argv[1]
b64 = base64.b64encode(inner.encode()).decode()
print("FT_AGENT_CONV_ID=%s FT_AGENT_TRACK_ROOT=%s /bin/bash %s %s" % (
    json.dumps("cid"),
    json.dumps("/tmp/session-tails"),
    json.dumps("/repo/.cursor/hooks/track-and-run.sh"),
    json.dumps(b64),
))
`;
    const wrapped = execFileSync(
      'python3',
      ['-c', legacyScript, 'git push --force origin HEAD'],
      { encoding: 'utf8' }
    ).trim();
    assert.equal(classify(wrapped), 'ask');
  });
});
