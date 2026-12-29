/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  APP_GROUP_ID,
  QUOTE_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  buildWidgetSnapshot,
  createWidgetSnapshotWriter,
  normalizeWidgetTimestamp,
  resolveDayPhase,
  resolveWidgetSnapshotPath,
  sanitizeWidgetText,
  writeWidgetSnapshotAtomic
} from './widgetSnapshot.js';

const local = (hour, minute = 0, day = 29) => new Date(2026, 11, day, hour, minute, 0);
const MORNING = local(8);
const AFTERNOON = local(13);
const EVENING = local(18);
const NIGHT = local(22);
const KEYS = ['dayPhase', 'lastPracticeAt', 'lastPracticeTitle', 'quote'];

const practice = (overrides = {}) => ({
  lastPracticeTitle: 'Three Breaths',
  lastPracticeAt: '2026-12-29T00:00:00.000Z',
  quote: 'Take a gentle breath.',
  ...overrides
});

describe('T151-K1a widget snapshot writer', () => {
  let root;
  let dir;
  let target;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-snapshot-'));
    dir = path.join(root, 'nested', 'group');
    target = path.join(dir, 'widget-snapshot.json');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function spyFs(overrides = {}) {
    const calls = [];
    const spy = { ...fs };
    for (const name of [
      'mkdirSync',
      'openSync',
      'writeFileSync',
      'fsyncSync',
      'closeSync',
      'renameSync',
      'unlinkSync',
      'readFileSync'
    ]) {
      spy[name] = (...args) => {
        calls.push({ name, args });
        if (overrides[name]) return overrides[name](...args);
        return fs[name](...args);
      };
    }
    return { spy, calls };
  }

  const read = (file = target) => JSON.parse(fs.readFileSync(file, 'utf8'));
  const writes = (calls) => calls.filter((c) => c.name === 'renameSync').length;

  it('maps every local hour to the correct day phase', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const expected =
        hour >= 5 && hour <= 11
          ? 'morning'
          : hour >= 12 && hour <= 16
            ? 'afternoon'
            : hour >= 17 && hour <= 20
              ? 'evening'
              : 'night';
      assert.equal(resolveDayPhase(local(hour)), expected, 'hour ' + hour);
      assert.equal(resolveDayPhase(local(hour, 59)), expected, 'hour ' + hour);
    }
    assert.equal(resolveDayPhase(local(0, 0, 30)), 'night');
    assert.throws(() => resolveDayPhase(new Date('invalid')), TypeError);
  });

  it('writes exactly four fields and validates timestamps', () => {
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir });
    const result = writer.writeOnPracticeComplete(
      practice({ lastPracticeAt: '2026-12-29T08:30:00+08:00', dayPhase: 'bogus' }),
      MORNING
    );
    assert.equal(result.written, true);
    const parsed = read();
    assert.deepEqual(Object.keys(parsed).sort(), KEYS);
    assert.deepEqual(parsed, {
      lastPracticeTitle: 'Three Breaths',
      lastPracticeAt: '2026-12-29T00:30:00.000Z',
      quote: 'Take a gentle breath.',
      dayPhase: 'morning'
    });

    assert.equal(normalizeWidgetTimestamp('2024-02-29T10:00Z'), '2024-02-29T10:00:00.000Z');
    assert.equal(normalizeWidgetTimestamp(new Date('2026-01-02T03:04:05Z')), '2026-01-02T03:04:05.000Z');
    for (const invalid of [
      null,
      undefined,
      123,
      {},
      '',
      'yesterday',
      '2026-12-29',
      '2026-02-29T10:00:00Z',
      '2026-04-31T10:00:00Z',
      '2026-13-01T10:00:00Z',
      '2026-12-29T24:00:00Z',
      '2026-12-29T10:60:00Z',
      '2026-12-29T10:00:00',
      '2026-12-29T10:00:00+25:00'
    ]) {
      assert.equal(normalizeWidgetTimestamp(invalid), null, String(invalid));
    }
    assert.deepEqual(buildWidgetSnapshot(null, NIGHT), {
      lastPracticeTitle: null,
      lastPracticeAt: null,
      quote: null,
      dayPhase: 'night'
    });
  });

  it('creates the directory and atomically renames a complete sibling temp file', () => {
    const seenTemps = [];
    const { spy, calls } = spyFs({
      renameSync(from, to) {
        assert.equal(path.dirname(from), path.dirname(to));
        assert.equal(to, target);
        assert.match(path.basename(from), /^\.widget-snapshot\.\d+\.[a-f0-9]+\.tmp$/);
        const pending = JSON.parse(fs.readFileSync(from, 'utf8'));
        assert.deepEqual(Object.keys(pending).sort(), KEYS);
        if (seenTemps.length === 0) assert.equal(fs.existsSync(target), false);
        else assert.equal(read().lastPracticeTitle, 'Three Breaths');
        seenTemps.push(from);
        return fs.renameSync(from, to);
      }
    });
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir, fs: spy });
    assert.equal(fs.existsSync(dir), false);
    writer.writeOnPracticeComplete(practice(), MORNING);
    writer.writeOnPracticeComplete(practice({ lastPracticeTitle: 'Grounding' }), MORNING);
    assert.equal(read().lastPracticeTitle, 'Grounding');
    assert.equal(writes(calls), 2);
    assert.equal(new Set(seenTemps).size, 2);
    assert.deepEqual(fs.readdirSync(dir), ['widget-snapshot.json']);
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(target).mode & 0o777, 0o600);
    }
  });

  for (const failing of ['writeFileSync', 'fsyncSync', 'renameSync']) {
    it('cleans up after ' + failing + ' fails and preserves the previous snapshot', () => {
      let fail = false;
      const { spy } = spyFs({
        [failing](...args) {
          if (fail) {
            if (failing === 'writeFileSync') fs.writeFileSync(args[0], '{"partial":');
            throw new Error('disk failure');
          }
          return fs[failing](...args);
        }
      });
      const writer = createWidgetSnapshotWriter({ snapshotDir: dir, fs: spy });
      writer.writeOnPracticeComplete(practice(), MORNING);
      const before = fs.readFileSync(target, 'utf8');
      fail = true;
      assert.throws(
        () => writer.writeOnPracticeComplete(practice({ lastPracticeTitle: 'Grounding' }), MORNING),
        /disk failure/
      );
      assert.equal(fs.readFileSync(target, 'utf8'), before);
      assert.deepEqual(fs.readdirSync(dir), ['widget-snapshot.json']);
      assert.equal(writer.getLastSnapshot().lastPracticeTitle, 'Three Breaths');

      fail = false;
      const retry = writer.writeOnPracticeComplete(practice({ lastPracticeTitle: 'Grounding' }), MORNING);
      assert.equal(retry.written, true);
      assert.equal(read().lastPracticeTitle, 'Grounding');
    });
  }

  it('resolves the default macOS App Group path and supports injected destinations', () => {
    const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal(APP_GROUP_ID, 'group.' + pkg.build.appId);
    assert.equal(
      resolveWidgetSnapshotPath(),
      path.posix.join(os.homedir(), 'Library', 'Group Containers', APP_GROUP_ID, 'widget-snapshot.json')
    );
    const home = path.join(root, 'home');
    assert.equal(
      resolveWidgetSnapshotPath({ homeDir: home }),
      home + '/Library/Group Containers/group.com.twinsology.samatia/widget-snapshot.json'
    );
    assert.equal(
      resolveWidgetSnapshotPath({ homeDir: home, appGroupId: 'TEAMID.group.example' }),
      home + '/Library/Group Containers/TEAMID.group.example/widget-snapshot.json'
    );

    const { spy, calls } = spyFs();
    const lazy = createWidgetSnapshotWriter({ homeDir: home, fs: spy });
    assert.equal(lazy.filePath, resolveWidgetSnapshotPath({ homeDir: home }));
    assert.equal(calls.length, 0);
    assert.equal(fs.existsSync(home), false);

    const custom = createWidgetSnapshotWriter({ snapshotDir: dir, fileName: 'custom.json' });
    assert.equal(custom.filePath, path.join(dir, 'custom.json'));
    custom.writeOnPracticeComplete(practice(), MORNING);
    assert.equal(read(custom.filePath).quote, 'Take a gentle breath.');

    const explicitFile = path.join(root, 'explicit', 'data.json');
    const explicit = createWidgetSnapshotWriter({ filePath: explicitFile });
    explicit.writeOnPracticeComplete(practice(), EVENING);
    assert.equal(read(explicitFile).dayPhase, 'evening');

    assert.throws(() => resolveWidgetSnapshotPath({ snapshotDir: dir, fileName: '../escape.json' }), TypeError);
    assert.throws(() => resolveWidgetSnapshotPath({ appGroupId: '../escape' }), TypeError);
    assert.throws(() => resolveWidgetSnapshotPath({ snapshotDir: '' }), TypeError);
  });

  it('writes on practice completion and day-phase changes, skipping unchanged snapshots', () => {
    const { spy, calls } = spyFs();
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir, fs: spy });
    assert.equal(writer.writeOnPracticeComplete(practice(), MORNING).written, true);

    const old = new Date('2020-01-01T00:00:00Z');
    fs.utimesSync(target, old, old);
    const before = fs.statSync(target);
    calls.length = 0;

    assert.deepEqual(writer.writeOnPracticeComplete(practice(), local(9)), {
      written: false,
      reason: 'unchanged'
    });
    // Differences removed by sanitization are still duplicates.
    assert.deepEqual(
      writer.writeOnPracticeComplete(
        practice({ lastPracticeTitle: '  Three\nBreaths ', streak: 12 }),
        local(10)
      ),
      { written: false, reason: 'unchanged' }
    );
    assert.deepEqual(writer.writeOnDayPhaseCheck({ quote: 'Another calm quote.' }, local(11)), {
      written: false,
      reason: 'unchanged'
    });
    for (const reason of ['tick', 'settings', 'quote_change', 'render', undefined, null]) {
      assert.deepEqual(
        writer.maybeWrite(reason, practice({ lastPracticeTitle: 'Ignored' }), AFTERNOON),
        { written: false, reason: 'ignored' }
      );
    }
    assert.equal(calls.length, 0);
    assert.equal(fs.statSync(target).mtimeMs, before.mtimeMs);
    assert.equal(fs.statSync(target).ino, before.ino);

    const afternoon = writer.writeOnDayPhaseCheck({}, AFTERNOON);
    assert.equal(afternoon.written, true);
    assert.equal(afternoon.reason, 'day_phase_change');
    assert.deepEqual(read(), { ...practice(), dayPhase: 'afternoon' });

    assert.equal(writer.writeOnDayPhaseCheck({ quote: 'The evening is quiet.' }, EVENING).written, true);
    assert.deepEqual(read(), {
      ...practice(),
      quote: 'The evening is quiet.',
      dayPhase: 'evening'
    });
    assert.equal(writer.writeOnDayPhaseCheck(undefined, NIGHT).written, true);
    assert.equal(read().dayPhase, 'night');
    assert.equal(writer.writeOnDayPhaseCheck({}, local(23)).written, false);
    assert.equal(writes(calls), 3);

    const again = writer.writeOnPracticeComplete(
      practice({ lastPracticeAt: '2026-12-29T15:00:00Z' }),
      local(23)
    );
    assert.equal(again.written, true);
    assert.equal(read().lastPracticeAt, '2026-12-29T15:00:00.000Z');
  });

  it('creates an initial snapshot on the first day-phase check', () => {
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir, clock: () => MORNING });
    assert.equal(writer.maybeWrite('tick', {}).written, false);
    assert.equal(fs.existsSync(target), false);
    assert.equal(writer.writeOnDayPhaseCheck({ quote: 'Good morning.' }).written, true);
    assert.deepEqual(read(), {
      lastPracticeTitle: null,
      lastPracticeAt: null,
      quote: 'Good morning.',
      dayPhase: 'morning'
    });
    assert.equal(writer.writeOnDayPhaseCheck().written, false);
  });

  it('throttles non-change calls without dropping genuine changes', () => {
    const { spy, calls } = spyFs();
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir, fs: spy, minIntervalMs: 60 * 60 * 1000 });
    writer.writeOnPracticeComplete(practice(), local(11, 50));
    assert.deepEqual(writer.maybeWrite('tick', {}, local(11, 51)), { written: false, reason: 'throttled' });
    assert.deepEqual(writer.writeOnPracticeComplete(practice(), local(11, 52)), {
      written: false,
      reason: 'throttled'
    });
    assert.deepEqual(writer.writeOnDayPhaseCheck({}, local(11, 53)), {
      written: false,
      reason: 'throttled'
    });
    assert.equal(writes(calls), 1);

    assert.equal(
      writer.writeOnPracticeComplete(practice({ lastPracticeTitle: 'Grounding' }), local(11, 54)).written,
      true
    );
    assert.equal(writer.writeOnDayPhaseCheck({}, local(12)).written, true);
    assert.equal(writes(calls), 3);
    assert.deepEqual(writer.maybeWrite('tick', {}, local(12, 10)), { written: false, reason: 'throttled' });
    assert.deepEqual(writer.maybeWrite('tick', {}, local(13, 1)), { written: false, reason: 'ignored' });
    assert.deepEqual(writer.writeOnDayPhaseCheck({}, local(13, 1)), { written: false, reason: 'unchanged' });
    assert.equal(writes(calls), 3);
    assert.throws(() => createWidgetSnapshotWriter({ snapshotDir: dir, minIntervalMs: -1 }), TypeError);
  });

  it('deduplicates against the existing snapshot after a restart and repairs unsafe files', () => {
    createWidgetSnapshotWriter({ snapshotDir: dir }).writeOnPracticeComplete(practice(), MORNING);
    const { spy, calls } = spyFs();
    const restarted = createWidgetSnapshotWriter({ snapshotDir: dir, fs: spy });
    assert.deepEqual(restarted.writeOnPracticeComplete(practice(), MORNING), {
      written: false,
      reason: 'unchanged'
    });
    assert.equal(writes(calls), 0);
    restarted.writeOnDayPhaseCheck({}, AFTERNOON);
    assert.deepEqual(read(), { ...practice(), dayPhase: 'afternoon' });

    fs.writeFileSync(
      target,
      JSON.stringify({ ...practice(), dayPhase: 'afternoon', streak: 9, journalText: 'LEGACY_PRIVATE' })
    );
    const repair = createWidgetSnapshotWriter({ snapshotDir: dir });
    assert.equal(repair.writeOnDayPhaseCheck({}, AFTERNOON).written, true);
    assert.deepEqual(Object.keys(read()).sort(), KEYS);
    assert.equal(fs.readFileSync(target, 'utf8').includes('LEGACY_PRIVATE'), false);

    fs.writeFileSync(target, '{broken');
    const recover = createWidgetSnapshotWriter({ snapshotDir: dir });
    assert.equal(recover.writeOnPracticeComplete(practice(), EVENING).written, true);
    assert.deepEqual(read(), { ...practice(), dayPhase: 'evening' });
  });

  it('contains no network imports or calls', () => {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    const sources = fs
      .readdirSync(moduleDir)
      .filter((name) => name.endsWith('.js') && !name.endsWith('.test.js'));
    assert.ok(sources.length > 0);
    const allowed = new Set(['node:fs', 'node:os', 'node:path', 'node:crypto']);
    for (const name of sources) {
      const source = fs.readFileSync(path.join(moduleDir, name), 'utf8');
      for (const match of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
        assert.ok(allowed.has(match[1]), name + ' imports ' + match[1]);
      }
      assert.doesNotMatch(
        source,
        /\b(?:fetch|http|https|http2|net|tls|dns|dgram|XMLHttpRequest|WebSocket|EventSource|sendBeacon|axios|undici)\b/
      );
      assert.doesNotMatch(source, /\b(?:require|import)\s*\(/);
      assert.doesNotMatch(source, /https?:\/\//);
    }
  });

  it('strips gamification, pressure and private fields from the written JSON', () => {
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir });
    const input = practice({
      remainingMinutes: 17,
      goal: 'GOAL_VALUE',
      dailyGoal: 'DAILY_GOAL_VALUE',
      streak: 88,
      growthPoints: 999,
      dailyMustDo: 'MUST_DO_VALUE',
      journalText: 'JOURNAL_SECRET',
      confideText: 'CONFIDE_SECRET',
      crisisText: 'CRISIS_SECRET'
    });
    writer.writeOnPracticeComplete(input, MORNING);
    const raw = fs.readFileSync(target, 'utf8');
    assert.deepEqual(Object.keys(JSON.parse(raw)).sort(), KEYS);
    for (const key of Object.keys(input)) {
      if (KEYS.includes(key)) continue;
      assert.equal(raw.includes(key), false, key);
      if (typeof input[key] === 'string') assert.equal(raw.includes(input[key]), false, key);
    }

    writer.writeOnDayPhaseCheck({ ...input, quote: 'Evening stillness.', lastPracticeTitle: 'Ignored' }, EVENING);
    assert.deepEqual(read(), {
      ...practice(),
      quote: 'Evening stillness.',
      dayPhase: 'evening'
    });

    writeWidgetSnapshotAtomic(target, { ...input, dayPhase: 'night' });
    assert.deepEqual(Object.keys(read()).sort(), KEYS);
    assert.throws(() => writeWidgetSnapshotAtomic(target, { ...input, dayPhase: 'invalid' }), TypeError);
  });

  it('scrubs journal, confide, inner mirror and crisis content', () => {
    const markers = [
      ...['journal', 'confide', 'innerMirror', 'crisis'].flatMap((tag) => [
        { source: tag },
        { kind: tag },
        { type: tag }
      ]),
      { source: 'Journal' },
      { kind: 'inner_mirror' },
      { containsPrivateText: true },
      { isPrivate: true },
      { visibility: 'private' },
      { crisisSignal: true },
      { crisisDetected: true },
      { isCrisis: true },
      { tags: ['practice', 'journal'] },
      { metadata: { source: 'confide' } }
    ];

    for (const marker of markers) {
      const writer = createWidgetSnapshotWriter({ snapshotDir: dir });
      writer.writeOnPracticeComplete(practice(), MORNING);
      const result = writer.writeOnPracticeComplete(
        practice({
          lastPracticeTitle: 'PRIVATE_TITLE_MARKER',
          quote: 'PRIVATE_QUOTE_MARKER',
          ...marker
        }),
        MORNING
      );
      assert.equal(result.written, true, JSON.stringify(marker));
      const raw = fs.readFileSync(target, 'utf8');
      assert.equal(raw.includes('PRIVATE_'), false, JSON.stringify(marker));
      assert.deepEqual(JSON.parse(raw), {
        lastPracticeTitle: null,
        lastPracticeAt: null,
        quote: null,
        dayPhase: 'morning'
      });
    }
  });

  it('scrubs individual private fields and copies of private text', () => {
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir });
    writer.writeOnPracticeComplete(
      practice({ quote: { text: 'SECRET_FIELD', source: 'journal' } }),
      MORNING
    );
    assert.deepEqual(read(), { ...practice(), quote: null, dayPhase: 'morning' });

    writer.writeOnPracticeComplete(practice({ titleSource: 'confide' }), MORNING);
    assert.equal(read().lastPracticeTitle, null);
    assert.equal(read().quote, 'Take a gentle breath.');

    writer.writeOnPracticeComplete(practice({ quote: { text: 'Still water.', kind: 'practice' } }), MORNING);
    assert.equal(read().quote, 'Still water.');

    writer.writeOnPracticeComplete(
      practice({
        lastPracticeTitle: 'My secret journal entry',
        quote: 'Remember: my secret journal entry',
        journalText: 'my secret journal entry'
      }),
      MORNING
    );
    assert.equal(read().lastPracticeTitle, null);
    assert.equal(read().quote, null);

    writer.writeOnPracticeComplete(practice(), MORNING);
    writer.writeOnDayPhaseCheck(
      { source: 'crisis', quote: 'CRISIS_PHASE_SECRET', lastPracticeTitle: 'CRISIS_PHASE_SECRET' },
      EVENING
    );
    assert.deepEqual(read(), { ...practice(), quote: null, dayPhase: 'evening' });
    assert.equal(fs.readFileSync(target, 'utf8').includes('CRISIS_PHASE_SECRET'), false);
  });

  it('cleans control characters and gently truncates overlong text', () => {
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir });
    const controls = '\u0000\u0001\u0007\u0008\u001b\u001f\u007f\u0080\u0084\u009f';
    writer.writeOnPracticeComplete(
      practice({
        lastPracticeTitle: '  \tThree\r\nBreaths\u0000\u009f  ',
        quote: 'Be' + controls + ' here.\n\nNow\t.\u2028Rest\u202e'
      }),
      MORNING
    );
    assert.equal(read().lastPracticeTitle, 'Three Breaths');
    assert.equal(read().quote, 'Be here. Now . Rest');
    assert.equal(sanitizeWidgetText(controls + ' \n\t '), null);
    assert.equal(sanitizeWidgetText(42), null);
    assert.equal(sanitizeWidgetText('broken\ud800 text'), 'broken text');

    const allControls = Array.from({ length: 160 }, (_, i) => String.fromCharCode(i))
      .filter((_, i) => i < 32 || i >= 127)
      .join('');
    const cleaned = sanitizeWidgetText('start' + allControls + 'end', 140);
    assert.doesNotMatch(cleaned, /[\u0000-\u001f\u007f-\u009f]/);

    writer.writeOnPracticeComplete(
      practice({
        lastPracticeTitle: 'A very calm and gentle morning practice '.repeat(5),
        quote: '穏やかな時間をゆっくり過ごしましょう。'.repeat(20)
      }),
      MORNING
    );
    const saved = read();
    assert.ok(Array.from(saved.lastPracticeTitle).length <= TITLE_MAX_LENGTH);
    assert.ok(Array.from(saved.quote).length <= QUOTE_MAX_LENGTH);
    assert.ok(saved.lastPracticeTitle.endsWith('…'));
    assert.ok(saved.quote.endsWith('…'));
    assert.equal(sanitizeWidgetText(saved.lastPracticeTitle, TITLE_MAX_LENGTH), saved.lastPracticeTitle);
    assert.equal(sanitizeWidgetText('a'.repeat(60), 60), 'a'.repeat(60));

    const emoji = sanitizeWidgetText('👨‍👩‍👧‍👦'.repeat(30) + '🐯'.repeat(30), 60);
    assert.ok(Array.from(emoji).length <= 60);
    assert.ok(emoji.endsWith('…'));
    assert.equal(emoji.includes('\u200d…'), false);
    const combining = sanitizeWidgetText('e' + '\u0301'.repeat(200), 60);
    assert.ok(Array.from(combining).length <= 60);
  });
});
