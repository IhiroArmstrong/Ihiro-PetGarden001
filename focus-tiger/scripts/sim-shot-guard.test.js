/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createShotGuard } from './sim-shot-guard.mjs';

let root;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'sim-shot-guard-'));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function fakePage() {
  const calls = [];
  return {
    calls,
    async screenshot({ path }) {
      calls.push(path);
      writeFileSync(path, 'img');
    }
  };
}

function seed(dir, names) {
  mkdirSync(dir, { recursive: true });
  names.forEach((n, i) => {
    const p = join(dir, n);
    writeFileSync(p, 'x');
    const t = new Date(Date.UTC(2026, 0, 1, 0, 0, i));
    utimesSync(p, t, t);
  });
}

describe('sim-shot-guard options', () => {
  it('requires dir and validates limits', () => {
    assert.throws(() => createShotGuard(), /dir is required/);
    assert.throws(() => createShotGuard({ dir: '' }), /dir is required/);
    assert.throws(() => createShotGuard({ dir: root, maxShots: 0 }), /maxShots/);
    assert.throws(() => createShotGuard({ dir: root, maxShots: 1.5 }), /maxShots/);
    assert.throws(() => createShotGuard({ dir: root, keepOnCleanup: -1 }), /keepOnCleanup/);
    const g = createShotGuard({ dir: root });
    assert.equal(g.maxShots, 8);
    assert.equal(g.keepOnCleanup, 2);
  });
});

describe('sim-shot-guard capture', () => {
  it('allows up to 8 shots and returns saved paths, adding .png when missing', async () => {
    const dir = join(root, 'task');
    const g = createShotGuard({ dir });
    const page = fakePage();
    const paths = [];
    for (let i = 1; i <= 8; i += 1) paths.push(await g.capture(page, 'shot-' + i + (i === 1 ? '.jpg' : '')));
    assert.equal(g.count, 8);
    assert.equal(page.calls.length, 8);
    assert.ok(paths[0].endsWith('shot-1.jpg'));
    assert.ok(paths[1].endsWith('shot-2.png'));
    assert.equal(readdirSync(dir).length, 8);
  });

  it('throws on the 9th shot before calling page.screenshot', async () => {
    const g = createShotGuard({ dir: join(root, 'task') });
    const page = fakePage();
    for (let i = 1; i <= 8; i += 1) await g.capture(page, 's' + i);
    await assert.rejects(() => g.capture(page, 's9'), /screenshot limit reached \(8\/8\)/);
    assert.equal(page.calls.length, 8);
    assert.equal(g.count, 8);
    assert.ok(!existsSync(join(root, 'task', 's9.png')));
  });

  it('honours a custom maxShots and forwards screenshot options', async () => {
    const g = createShotGuard({ dir: join(root, 'task'), maxShots: 2 });
    const seen = [];
    const page = { async screenshot(o) { seen.push(o); writeFileSync(o.path, 'x'); } };
    await g.capture(page, 'a', { fullPage: true });
    await g.capture(page, 'b');
    await assert.rejects(() => g.capture(page, 'c'), /limit reached \(2\/2\)/);
    assert.equal(seen.length, 2);
    assert.equal(seen[0].fullPage, true);
  });

  it('rejects path traversal and empty names', async () => {
    const g = createShotGuard({ dir: join(root, 'task') });
    const page = fakePage();
    for (const bad of ['../x', 'a/b', '/abs', '..', 'a\\b', '']) {
      await assert.rejects(() => g.capture(page, bad), /name/);
    }
    assert.equal(page.calls.length, 0);
  });
});

describe('sim-shot-guard cleanup', () => {
  it('with keepNames keeps only the named images (<= 2) and ignores non-images', () => {
    const dir = join(root, 'task');
    seed(dir, ['a.png', 'b.PNG', 'c.jpg', 'd.webp', 'notes.md']);
    const g = createShotGuard({ dir });
    const res = g.cleanup(['b', 'd.webp']);
    assert.deepEqual(readdirSync(dir).sort(), ['b.PNG', 'd.webp', 'notes.md']);
    assert.equal(res.kept.length, 2);
    assert.equal(res.removed.length, 2);
  });

  it('throws when keepNames has more entries than keepOnCleanup', () => {
    const dir = join(root, 'task');
    seed(dir, ['a.png', 'b.png', 'c.png']);
    const g = createShotGuard({ dir });
    assert.throws(() => g.cleanup(['a', 'b', 'c']), /more than keepOnCleanup 2/);
    assert.equal(readdirSync(dir).length, 3);
  });

  it('without keepNames keeps the 2 most recently modified images', () => {
    const dir = join(root, 'task');
    seed(dir, ['old1.png', 'old2.jpg', 'new3.webp', 'new4.png']);
    const g = createShotGuard({ dir });
    const res = g.cleanup();
    assert.deepEqual(readdirSync(dir).sort(), ['new3.webp', 'new4.png']);
    assert.equal(res.removed.length, 2);
    const res2 = g.cleanup([]);
    assert.equal(res2.removed.length, 0);
  });

  it('honours custom keepOnCleanup and tolerates a missing dir', () => {
    const dir = join(root, 'task');
    seed(dir, ['a.png', 'b.png', 'c.png']);
    const g = createShotGuard({ dir, keepOnCleanup: 1 });
    g.cleanup();
    assert.deepEqual(readdirSync(dir), ['c.png']);
    assert.throws(() => g.cleanup(['a', 'c']), /keepOnCleanup 1/);
    const missing = createShotGuard({ dir: join(root, 'nope') });
    assert.deepEqual(missing.cleanup(), { kept: [], removed: [] });
  });
});
