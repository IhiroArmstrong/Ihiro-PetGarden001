/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  QUIET_CIRCLE_MEMORIAL_SHARE_PHRASE_MAX,
  buildQuietCircleMemorialSharePayload as build,
  createQuietCircleMemorialShareOptions as shareOptions,
  exportQuietCircleMemorialSharePng as exportPng,
  quietCircleMemorialShareLabel,
  renderQuietCircleMemorialShareCanvas as render,
  runQuietCircleMemorialShareAction as runAction
} from './quietCircleMemorialShareBridge.js';
import {
  buildSocialShareCanvas,
  SOCIAL_SHARE_FOOTER_TEXT,
  runSocialShareAction
} from './index.js';
import { INSTAGRAM_4X5_STYLE } from './instagram4x5Composer.js';
import { CONFIDE_ROUTE } from '../confide/confideRoutes.js';
import { buildQuietCircleGrowthSummaries } from '../quietCircleGrowthSummaryBridge.js';
import slice from '../../locales/slices/quiet-circle-memorial-share.json' with { type: 'json' };

const summary = Object.freeze({
  participantCount: 4,
  sharedQuietCount: 4,
  durationMinutes: 10,
  reflectionLine: '',
  completedAt: '2026-12-29T09:15:00.000Z'
});

function ready(input = summary, options = {}) {
  const result = build(input, { locale: 'en', timeZone: 'UTC', ...options });
  assert.equal(result.ok, true, JSON.stringify(result));
  return result.payload;
}

function surface() {
  const canvases = [];
  const downloads = [];
  const createElement = (tag) => {
    if (tag === 'a') {
      return { href: '', download: '', rel: '', click() { downloads.push(this.download); } };
    }
    if (tag !== 'canvas') throw new Error('unexpected element');
    const calls = [];
    const ctx = {
      calls,
      fillStyle: '',
      font: '',
      fillRect(x, y, w, h) { calls.push({ type: 'fillRect', color: this.fillStyle, x, y, w, h }); },
      drawImage(source) { calls.push({ type: 'drawImage', source }); },
      fillText(text, x, y) { calls.push({ type: 'fillText', text, x, y }); },
      measureText(text) {
        const size = Number(/(\d+)px/.exec(this.font)?.[1] || 16);
        return { width: Array.from(text).reduce((n, c) => n + (c.charCodeAt(0) > 255 ? size : size * 0.55), 0) };
      },
      createRadialGradient: () => ({ addColorStop() {} }),
      save() {},
      restore() {}
    };
    const canvas = {
      width: 0,
      height: 0,
      ctx,
      getContext: () => ctx,
      toDataURL: () => 'data:image/png;base64,iVBORw0KGgo=',
      toBlob: (cb) => cb(new Blob(['png'], { type: 'image/png' }))
    };
    canvases.push(canvas);
    return canvas;
  };
  return {
    canvases,
    downloads,
    createElement,
    deps: {
      createElement,
      createObjectURL: () => 'blob:memorial',
      revokeObjectURL() {}
    }
  };
}

function drawnTexts(canvas) {
  if (!canvas) return [];
  return canvas.ctx.calls.flatMap((call) => {
    if (call.type === 'fillText') return [call.text];
    if (call.type === 'drawImage') return drawnTexts(call.source);
    return [];
  });
}

test('builds a 4:5 warm rice-paper payload from the completed memorial summary', () => {
  const before = structuredClone(summary);
  const payload = ready();
  assert.equal(payload.participantCount, 4);
  assert.equal(payload.timeOfDay, 'morning');
  assert.deepEqual(payload.dateWindow, { start: '2026-12-29', end: '2026-12-29' });
  assert.equal(payload.peopleLabel, '4 people sat quietly together');
  assert.equal(payload.phrase, '');
  assert.equal(payload.theme, 'warm-rice-paper');
  assert.equal(payload.style.paper, INSTAGRAM_4X5_STYLE.paper);
  assert.equal(payload.aspect, '4:5');
  assert.deepEqual([payload.width, payload.height], [1080, 1350]);
  assert.equal(payload.url, '');
  assert.ok(Object.isFrozen(payload));
  assert.ok(Object.isFrozen(payload.dateWindow));
  assert.deepEqual(summary, before);
  assert.equal(buildQuietCircleGrowthSummaries(summary).length, 1);

  const withPhrase = ready({ ...summary, voluntaryPhrase: '  A quiet breath\ntogether.  ' });
  assert.equal(withPhrase.phrase, 'A quiet breath together.');
  assert.deepEqual(ready(JSON.stringify(summary)), payload);
});

test('renders through the offline composer and exports a PNG without sharing automatically', async () => {
  const s = surface();
  const payload = ready({ ...summary, voluntaryPhrase: 'A quiet breath together.' });
  const rendered = render(payload, { createElement: s.createElement });
  assert.equal(rendered.ok, true);
  assert.deepEqual([rendered.canvas.width, rendered.canvas.height], [1080, 1350]);
  assert.equal(rendered.canvas.ctx.calls[0].color, '#f8f3ea');
  assert.deepEqual(drawnTexts(rendered.canvas), [
    payload.kicker, payload.title, payload.peopleLabel, payload.timeLabel, payload.phrase
  ]);

  const png = await exportPng(payload, { createElement: s.createElement, deps: s.deps });
  assert.equal(png.ok, true);
  assert.equal(png.blob.type, 'image/png');
  assert.match(png.dataUrl, /^data:image\/png;base64,/);
  assert.equal(png.filename, 'quiet-circle-shared-sit.png');
  assert.deepEqual(s.downloads, []);

  const adapter = shareOptions(payload, { createElement: s.createElement });
  assert.equal(adapter.ok, true);
  const direct = await buildSocialShareCanvas('save', adapter.shareOptions);
  assert.ok(direct);
  const saved = await runSocialShareAction('save', { ...adapter.shareOptions, deps: s.deps });
  assert.equal(saved.ok, true);
  assert.deepEqual(s.downloads, ['quiet-circle-shared-sit.png']);
});

test('footer is off by default and appears once only when explicitly enabled', async () => {
  for (const includeFooter of [undefined, false, 'true', 1, null]) {
    const payload = ready({ ...summary, includeFooter: true }, { includeFooter });
    assert.equal(payload.includeFooter, false);
    assert.equal(payload.defaultIncludeFooter, false);
    assert.equal(payload.footerText, '');
    const s = surface();
    const rendered = render(payload, { createElement: s.createElement });
    assert.equal(drawnTexts(rendered.canvas).includes(SOCIAL_SHARE_FOOTER_TEXT), false);
  }

  const payload = ready(summary, { includeFooter: true });
  assert.equal(payload.includeFooter, true);
  assert.equal(payload.footerText, SOCIAL_SHARE_FOOTER_TEXT);

  for (const action of ['save', 'instagram']) {
    const s = surface();
    const result = await runAction(action, payload, { createElement: s.createElement, deps: s.deps });
    assert.equal(result.ok, true, action);
    assert.equal(drawnTexts(result.canvas).filter((text) => text === SOCIAL_SHARE_FOOTER_TEXT).length, 1);
    assert.deepEqual([result.canvas.width, result.canvas.height], [1080, 1350]);

    const adapter = shareOptions(ready(), { createElement: s.createElement });
    const enabled = await adapter.shareOptions.runAction(action, { includeFooter: true, deps: s.deps });
    assert.equal(enabled.ok, true);
    assert.equal(drawnTexts(enabled.canvas).filter((text) => text === SOCIAL_SHARE_FOOTER_TEXT).length, 1);
  }

  const s = surface();
  const disabled = render(payload, { createElement: s.createElement, includeFooter: false });
  assert.equal(drawnTexts(disabled.canvas).includes(SOCIAL_SHARE_FOOTER_TEXT), false);
});

test('derives coarse periods from timezone and supports explicit periods and date windows', () => {
  const times = [
    ['04:59', 'night'], ['05:00', 'morning'], ['12:00', 'afternoon'],
    ['17:00', 'evening'], ['22:00', 'night']
  ];
  for (const [time, expected] of times) {
    assert.equal(ready({ ...summary, completedAt: '2026-12-29T' + time + ':00Z' }).timeOfDay, expected);
  }
  assert.equal(ready(summary, { timeZone: 'Asia/Tokyo' }).timeOfDay, 'evening');
  assert.deepEqual(ready({ ...summary, completedAt: '2026-12-29T20:00:00Z' }, { timeZone: 'Asia/Tokyo' }).dateWindow,
    { start: '2026-12-30', end: '2026-12-30' });

  const windowed = ready({
    participantCount: 2,
    status: 'finished',
    dateWindow: { start: '2026-12-28', end: '2026-12-29' }
  });
  assert.equal(windowed.timeOfDay, null);
  assert.equal(windowed.timeLabel, 'December 28, 2026 – December 29, 2026');
  assert.equal(ready({ ...summary, timeOfDay: 'night' }).timeOfDay, 'night');
});

test('drops rankings, comparisons, identities, invitations and private content', () => {
  const input = {
    ...summary,
    durationMinutes: 20,
    ranking: [{ name: 'Alice Mercer', rank: 1 }],
    score: 9876,
    streak: 111,
    personalDurations: [{ name: 'Bob Stone', minutes: 77 }],
    members: [{ displayName: 'Alice Mercer', email: 'alice@example.com' }],
    companions: [{ nickname: 'QuietFox', accountId: 'acct-7788' }],
    inviteCode: 'JOIN-8821',
    diaryText: 'My private diary entry',
    journalText: 'Another journal entry',
    confideText: 'A private conversation',
    reflectionLine: 'A reflection only for myself'
  };
  const payload = ready({ ...input, voluntaryPhrase: 'A quiet breath together.' });
  const serialized = JSON.stringify(payload);
  for (const secret of [
    'Alice Mercer', 'Bob Stone', 'alice@example.com', 'QuietFox', 'acct-7788',
    'JOIN-8821', 'My private diary entry', 'Another journal entry',
    'A private conversation', 'A reflection only for myself',
    'ranking', 'score', 'streak', 'duration', 'sharedQuietCount', 'completedAt'
  ]) {
    assert.equal(serialized.includes(secret), false, secret);
  }

  for (const voluntaryPhrase of [
    'Thanks Alice Mercer', 'Write to bob@example.com', 'Hello @someone',
    'Use JOIN-8821 next time', 'Reading: My private diary entry',
    'A reflection only for myself', 'I am first on the leaderboard',
    'I sat longer than everyone', '连续打卡三天', 'invite code ABC',
    'x'.repeat(QUIET_CIRCLE_MEMORIAL_SHARE_PHRASE_MAX + 1), { text: 'hidden' }
  ]) {
    const result = build({ ...input, voluntaryPhrase }, { locale: 'en', timeZone: 'UTC' });
    assert.equal(result.ok, true);
    assert.equal(result.payload.phrase, '');
    assert.equal(result.phraseOmitted, true);
    const s = surface();
    const rendered = render(result, { createElement: s.createElement });
    if (typeof voluntaryPhrase === 'string') {
      assert.equal(drawnTexts(rendered.canvas).includes(voluntaryPhrase), false);
    }
  }

  const chosen = ready(input, { shareReflection: true });
  assert.equal(chosen.phrase, 'A reflection only for myself');
  assert.equal(build({ ...summary, type: 'journal' }).ok, false);
});

test('blocks crisis text, crisis routes and failed crisis checks', () => {
  for (const voluntaryPhrase of ['I want to kill myself', '我想自杀', '死にたい']) {
    const result = build({ ...summary, voluntaryPhrase }, { timeZone: 'UTC' });
    assert.equal(result.ok, false);
    assert.equal(result.status, 'blocked');
    assert.equal(result.payload, null);
    assert.equal(JSON.stringify(result).includes(voluntaryPhrase), false);
  }

  const inputs = [
    { ...summary, route: CONFIDE_ROUTE.SAFETY_REDIRECT },
    { ...summary, route: CONFIDE_ROUTE.SAFETY_CARE },
    { ...summary, isCrisis: true },
    { ...summary, semanticCrisis: true },
    { ...summary, reflectionLine: 'I want to kill myself' },
    { ...summary, members: [{ nickname: '死にたい' }] }
  ];
  for (const input of inputs) {
    assert.equal(build(input, { timeZone: 'UTC' }).reason, 'crisis');
  }

  const checks = [
    () => { throw new Error('internal crisis checker failure'); },
    () => undefined,
    () => null,
    () => 0,
    () => 'false',
    () => true,
    async () => { throw new Error('async failure'); }
  ];
  for (const check of checks) {
    for (const option of ['checkCrisis', 'checkCrisisRoute']) {
      const result = build({ ...summary, route: 'normal' }, { timeZone: 'UTC', [option]: check });
      assert.equal(result.ok, false);
      assert.equal(result.reason, 'crisis');
      assert.equal(JSON.stringify(result).includes('failure'), false);
    }
  }
  assert.equal(build(summary, { checkCrisis: null }).reason, 'crisis');
  assert.equal(build({ ...summary, voluntaryPhrase: 'I want to kill myself' }, {
    checkCrisis: () => false
  }).reason, 'crisis');
});

test('returns a gentle result for incomplete, empty, corrupt and throwing input', async () => {
  const cyclic = { ...summary };
  cyclic.self = cyclic;
  const throwing = new Proxy({}, { getPrototypeOf() { throw new Error('secret internal error'); } });
  const accessor = { ...summary };
  let accessed = false;
  Object.defineProperty(accessor, 'voluntaryPhrase', {
    enumerable: true,
    get() { accessed = true; throw new Error('secret internal error'); }
  });

  const inputs = [
    undefined, null, '', {}, [], '{broken json', 42, true,
    { ...summary, completed: false },
    { ...summary, status: 'sitting' },
    { ...summary, phase: 'countdown' },
    { ...summary, status: 'cancelled' },
    { ...summary, deleted: true },
    { participantCount: 3 },
    { ...summary, completedAt: null },
    { ...summary, completedAt: 'not a date' },
    { ...summary, completedAt: '2026-02-30T09:00:00Z' },
    { ...summary, participantCount: 0 },
    { ...summary, participantCount: -1 },
    { ...summary, participantCount: NaN },
    { ...summary, participantCount: Infinity },
    { ...summary, participantCount: 'four' },
    { ...summary, timeOfDay: 'Alice Mercer' },
    { ...summary, dateWindow: { start: '2026-12-30', end: '2026-12-29' } },
    throwing, accessor
  ];
  for (const input of inputs) {
    let result;
    assert.doesNotThrow(() => { result = build(input, { timeZone: 'UTC' }); });
    assert.equal(result.ok, false, String(typeof input));
    assert.equal(result.payload, null);
    assert.ok(result.message);
    assert.equal(JSON.stringify(result).includes('secret internal error'), false);
  }
  assert.equal(accessed, false);
  assert.equal(build(cyclic, { timeZone: 'UTC' }).ok, true);
  assert.equal(build(summary, null).ok, false);
  assert.equal(build(summary, { timeZone: 'Invalid/Zone' }).ok, false);

  const payload = ready();
  for (const result of [
    render(null),
    render({ ...payload, phrase: 'forged text' }),
    render(payload, { createElement() { throw new Error('secret internal error'); } }),
    render(payload, { createElement() { return { getContext() { return null; } }; } }),
    await exportPng(payload, { createElement: () => null }),
    await runAction('unknown', payload),
    await runAction('save', payload, { createElement: () => null })
  ]) {
    assert.equal(result.ok, false);
    assert.equal(result.canvas, null);
    assert.ok(result.message);
    assert.equal(JSON.stringify(result).includes('secret internal error'), false);
  }
});

test('produces localized English, Japanese and Chinese cards with fallbacks', () => {
  const cases = [
    ['en', 'A quiet breath together.', 'A Quiet Time Together', 'Morning'],
    ['ja-JP', '一緒に静かな時間を過ごしました。', '一緒に過ごした静かな時間', '朝'],
    ['zh-CN', '一起安安静静地坐一会儿。', '我们一起度过的安静时光', '早晨']
  ];
  const keys = Object.keys(slice.en).sort();
  for (const locale of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[locale]).sort(), keys);
  }
  for (const key of keys) assert.match(key, /^QUIET_CIRCLE_MEMORIAL_SHARE_[A-Z_]+$/);

  for (const [locale, phrase, title, period] of cases) {
    const payload = ready({ ...summary, voluntaryPhrase: phrase }, { locale });
    assert.equal(payload.title, title);
    assert.ok(payload.timeLabel.includes(period));
    assert.equal(payload.phrase, phrase);
    const s = surface();
    const rendered = render(payload, { createElement: s.createElement });
    assert.equal(rendered.ok, true);
    assert.ok(drawnTexts(rendered.canvas).includes(title));
    assert.equal(build(null, { locale }).message, slice[payload.locale].QUIET_CIRCLE_MEMORIAL_SHARE_EMPTY);
  }
  assert.equal(ready(summary, { locale: 'fr' }).locale, 'en');
  assert.equal(quietCircleMemorialShareLabel('TITLE', 'ja', {}), 'A Quiet Time Together');
  assert.equal(quietCircleMemorialShareLabel('QUIET_CIRCLE_MEMORIAL_SHARE_TITLE', 'zh', {
    en: { QUIET_CIRCLE_MEMORIAL_SHARE_TITLE: 'English fallback' }
  }), 'English fallback');
});

test('keeps long phrases within the card and does not use storage or UI imports', () => {
  const s = surface();
  const phrase = '静かな時間を一緒に過ごし、ゆっくりと息をしました。'.repeat(5);
  const payload = ready({ ...summary, voluntaryPhrase: phrase }, { locale: 'ja' });
  const rendered = render(payload, { createElement: s.createElement });
  assert.equal(rendered.ok, true);
  const source = rendered.canvas.ctx.calls.find((call) => call.type === 'drawImage').source;
  const phraseCalls = source.ctx.calls.filter((call) => call.type === 'fillText' && call.y >= 790);
  assert.equal(phraseCalls.map((call) => call.text).join(''), phrase);
  for (const call of phraseCalls) assert.ok(call.y < source.height);

  const code = readFileSync(new URL('./quietCircleMemorialShareBridge.js', import.meta.url), 'utf8');
  const imports = [...code.matchAll(/^import .*? from ['"](.+?)['"];?$/gms)].map((m) => m[1]);
  assert.ok(imports.length > 0);
  assert.equal(imports.some((path) => path.includes('/ui/')), false);
  assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB/);
});
