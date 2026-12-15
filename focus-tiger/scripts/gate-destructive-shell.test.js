/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
