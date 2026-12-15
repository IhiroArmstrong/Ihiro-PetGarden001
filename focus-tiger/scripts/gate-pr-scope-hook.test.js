/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const hookPath = join(repoRoot, '.cursor/hooks/gate-pr-scope.sh');

function runHook(command, fixture) {
  const stdin = JSON.stringify({
    command,
    ft_pr_scope_fixture: fixture
  });
  return spawnSync('bash', [hookPath], {
    input: stdin,
    encoding: 'utf8',
    cwd: repoRoot
  });
}

function decision(command, fixture) {
  const out = runHook(command, fixture);
  assert.equal(out.status, 0, out.stderr);
  const parsed = JSON.parse(out.stdout.trim() || '{}');
  return parsed;
}

const productPr = {
  hasPr: true,
  prFiles: ['focus-tiger/src/ui/HomeShell.js', 'focus-tiger/e2e/home.spec.js']
};

describe('gate-pr-scope beforeShellExecution hook', () => {
  it('is wired fail-closed on git commit', () => {
    const config = JSON.parse(readFileSync(join(repoRoot, '.cursor/hooks.json'), 'utf8'));
    const hit = config.hooks.beforeShellExecution.find((item) =>
      String(item.command).includes('gate-pr-scope.sh')
    );
    assert.ok(hit);
    assert.equal(hit.failClosed, true);
    assert.match(hit.matcher, /commit/);
  });

  it('allows the same commit when the branch has no open PR', () => {
    const parsed = decision(
      'git add .cursor/hooks/gate-pr-scope.sh && git commit -m "chore: hook"',
      {
        hasPr: false,
        prFiles: productPr.prFiles
      }
    );
    assert.equal(parsed.permission, 'allow');
  });

  it('denies bolting .cursor onto an open product PR (the #2054 miss)', () => {
    const parsed = decision(
      'git add .cursor/hooks.json .cursor/hooks/gate-handtest-ready-url.sh focus-tiger/docs/SHARED_RESOURCES.md focus-tiger/scripts/gate-handtest-ready-url-hook.test.js && git commit -m "chore(hooks): stop gate"',
      {
        hasPr: true,
        prFiles: [
          'focus-tiger/src/ui/HomeShell.js',
          'focus-tiger/e2e/home.spec.js',
          'focus-tiger/docs/task-entries/home.md'
        ]
      }
    );
    assert.equal(parsed.permission, 'deny');
    assert.match(parsed.agent_message, /gate-pr-scope/);
    assert.match(parsed.agent_message, /\.cursor\/hooks\.json \[agent\]/);
    assert.match(parsed.user_message, /另开/);
  });

  it('allows a product follow-up in src, e2e, and task-entries', () => {
    const parsed = decision(
      'git add focus-tiger/e2e/home.spec.js focus-tiger/docs/task-entries/home.md && git commit -m "fix(e2e): home"',
      productPr
    );
    assert.equal(parsed.permission, 'allow');
  });

  it('denies a new scripts file and the glossary on a product PR', () => {
    const scripts = decision(
      'git add focus-tiger/scripts/unrelated.js && git commit -m "chore: tool"',
      productPr
    );
    assert.equal(scripts.permission, 'deny');
    assert.match(scripts.agent_message, /\[scripts\]/);

    const glossary = decision(
      'git add focus-tiger/docs/GLOSSARY.md && git commit -m "docs: glossary"',
      {
        hasPr: true,
        prFiles: ['focus-tiger/src/ui/HomeShell.js', 'focus-tiger/docs/task-entries/home.md']
      }
    );
    assert.equal(glossary.permission, 'deny');
    assert.match(glossary.agent_message, /\[glossary\]/);
  });

  it('allows hook-test and docs follow-ups once the PR is already an agent lane', () => {
    const parsed = decision(
      'git add focus-tiger/scripts/gate-pr-scope-hook.test.js focus-tiger/docs/SHARED_RESOURCES.md && git commit -m "test: hook"',
      {
        hasPr: true,
        prFiles: ['.cursor/hooks/gate-pr-scope.sh']
      }
    );
    assert.equal(parsed.permission, 'allow');
  });

  it('denies product source on an agent-only PR', () => {
    const parsed = decision(
      'git add focus-tiger/src/ui/HomeShell.js && git commit -m "feat: sneak"',
      {
        hasPr: true,
        prFiles: ['.cursor/hooks/gate-pr-scope.sh']
      }
    );
    assert.equal(parsed.permission, 'deny');
    assert.match(parsed.agent_message, /\[product\]/);
  });

  it('sees git commit -a unstaged files and git add -A dirty files', () => {
    const dashA = decision('git commit -am "fix: home"', {
      hasPr: true,
      prFiles: ['focus-tiger/src/ui/HomeShell.js'],
      unstaged: ['focus-tiger/src/ui/HomeShell.js']
    });
    assert.equal(dashA.permission, 'allow');

    const addAll = decision('git add -A && git commit -m "chore: mixed"', {
      hasPr: true,
      prFiles: ['focus-tiger/src/ui/HomeShell.js'],
      dirty: ['focus-tiger/src/ui/HomeShell.js', '.cursor/hooks/x.sh']
    });
    assert.equal(addAll.permission, 'deny');
    assert.match(addAll.agent_message, /\.cursor\/hooks\/x\.sh \[agent\]/);
  });

  it('ignores git add mentioned only inside the commit message', () => {
    const command = `git add focus-tiger/src/ui/HomeShell.js && git commit -m "$(cat <<'EOF'
fix home

do not git add .cursor/hooks/x.sh
EOF
)"`;
    const parsed = decision(command, productPr);
    assert.equal(parsed.permission, 'allow');
  });

  it('honors an explicit commit pathspec', () => {
    const parsed = decision(
      'git commit -m "fix: home" -- focus-tiger/src/ui/HomeShell.js',
      {
        hasPr: true,
        prFiles: ['focus-tiger/src/ui/HomeShell.js'],
        staged: ['.cursor/hooks/x.sh', 'focus-tiger/src/ui/HomeShell.js']
      }
    );
    assert.equal(parsed.permission, 'allow');
  });

  it('allows a merge commit even when the incoming files are another lane', () => {
    const parsed = decision('git commit -m "merge develop"', {
      hasPr: true,
      merging: true,
      prFiles: ['focus-tiger/src/ui/HomeShell.js'],
      staged: ['.cursor/hooks/x.sh']
    });
    assert.equal(parsed.permission, 'allow');
  });

  it('ignores commands that are not git commit', () => {
    const parsed = decision('git status', {
      hasPr: true,
      prFiles: productPr.prFiles,
      staged: ['.cursor/hooks/x.sh']
    });
    assert.equal(parsed.permission, 'allow');
  });
});
