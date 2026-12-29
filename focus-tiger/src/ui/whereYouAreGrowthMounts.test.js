/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Where you are centralized growth mounts (T145 / T147 / T154 / T155).
// Offline DOM stub, no jsdom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installNotifMembershipDataDom } from './notifMembershipDataEdgeGuardDom.helper.mjs';

import {
  mountWhereYouAreGrowthCards,
  startQuietCircleGrowthSummaryBridge,
  resetQuietCircleGrowthSummaryBridgeForTests,
  deleteReflectionEntryFromAdapter,
  whereYouAreGrowthCss,
  whereYouAreGrowthText,
  WHERE_YOU_ARE_GROWTH_TESTID
} from './whereYouAreGrowthMounts.js';
import { QUIET_CIRCLE_SHARED_SUMMARY_EVENT } from '../core/quietCircleGrowthSummaryBridge.js';
import { createPersistentReflectionCompanionAdapter } from '../core/reflectionCompanion/reflectionCompanionPersistentAdapter.js';
import { REFLECTION_MOMENTS_STORAGE_KEY } from '../core/localStateKeys.js';
import { PRIMARY_BTN_BG, SECONDARY_BTN_BG } from './buttonStyles.js';
import slice from '../locales/slices/where-you-are-growth-mounts.json' with { type: 'json' };

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const tick = () => new Promise((r) => setTimeout(r, 0));

function setup() {
  const env = installNotifMembershipDataDom();
  resetQuietCircleGrowthSummaryBridgeForTests();
  const host = env.doc.createElement('div');
  env.doc.body.appendChild(host);
  return { ...env, host };
}

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(String(k))
  };
}

const q = (root, id) => root.querySelector('[data-testid="' + id + '"]');
const all = (root, id) => root.querySelectorAll('[data-testid="' + id + '"]');

const echoOk = {
  ok: true,
  source: 'template_fallback',
  card: {
    capabilityId: 'presence',
    locale: 'en',
    earlier: { text: 'I noticed my breath wander and came back.', at: '2026-12-01T08:00:00.000Z' },
    later: { text: 'I came back to the breath more gently today.', at: '2026-12-20T08:00:00.000Z' },
    sentences: ['You noticed.', 'You returned.', 'That is presence.'],
    echoText: 'You noticed. You returned. That is presence.'
  }
};

const summary = (extra = {}) => ({
  participantCount: 3,
  sharedQuietCount: 2,
  durationMinutes: 15,
  reflectionLine: 'Felt calm together.',
  completedAt: '2026-12-28T10:00:00.000Z',
  ...extra
});

function savedMomentsStorage() {
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  adapter.write({
    optInEnabled: false,
    observations: [],
    nextSeq: 1,
    nextMomentSeq: 3,
    moments: [
      { id: 'm1', text: 'I paused before replying.', userSaved: true, savedAt: '2026-12-20T08:00:00.000Z' },
      { id: 'm2', text: 'I let the worry pass.', userConfirmed: true, savedAt: '2026-12-21T08:00:00.000Z' }
    ]
  });
  return { storage, adapter };
}

test('empty data: portfolio + collection entries render, echo / circle / lookback stay omitted', async () => {
  const { host } = setup();
  const storage = memoryStorage();
  const h = mountWhereYouAreGrowthCards(host, { locale: 'en', storage, getEchoCandidate: () => null });
  await tick();
  assert.equal(all(host, WHERE_YOU_ARE_GROWTH_TESTID).length, 1);
  assert.ok(q(host, 'where-you-are-growth-portfolio-open'));
  assert.ok(q(host, 'where-you-are-growth-collection-open'));
  assert.equal(q(host, 'where-you-are-growth-circle'), null);
  assert.equal(q(host, 'where-you-are-growth-lookback'), null);
  assert.equal(host.querySelector('.inner-capability-echo-card'), null);
  assert.equal(h.mounted.echo, false);
  h.dispose();
  assert.equal(all(host, WHERE_YOU_ARE_GROWTH_TESTID).length, 0);
});

test('T145: echo card renders when a candidate exists, and writes nothing on mount', async () => {
  const { host } = setup();
  const storage = memoryStorage();
  const h = mountWhereYouAreGrowthCards(host, {
    locale: 'en',
    storage,
    getEchoCandidate: () => ({ id: 'pair:presence:a:b', kind: 'paired_quotes', capabilityId: 'presence' }),
    buildEcho: async () => echoOk
  });
  await tick();
  await tick();
  assert.ok(host.querySelector('.inner-capability-echo-card'), 'echo card mounted');
  assert.equal(h.mounted.echo, true);
  assert.equal(storage.map.size, 0, 'mount does not write');
  h.dispose();
  assert.equal(host.querySelector('.inner-capability-echo-card'), null);
});

test('T145: failed or missing echo stays quietly omitted', async () => {
  const { host } = setup();
  mountWhereYouAreGrowthCards(host, {
    locale: 'en',
    storage: memoryStorage(),
    getEchoCandidate: () => ({ capabilityId: 'presence' }),
    buildEcho: async () => ({ ok: false, reason: 'crisis_blocked', card: null })
  });
  await tick();
  await tick();
  assert.equal(host.querySelector('.inner-capability-echo-card'), null);
  assert.equal(q(host, 'where-you-are-growth-echo'), null);
});

test('T147: portfolio entry opens the merged preview', () => {
  const { host, doc } = setup();
  let opened = null;
  const h = mountWhereYouAreGrowthCards(host, {
    locale: 'en',
    storage: memoryStorage(),
    getEchoCandidate: () => null,
    openPortfolio: (o) => {
      opened = o;
    }
  });
  q(host, 'where-you-are-growth-portfolio-open').click();
  assert.equal(opened?.locale, 'en');

  const real = mountWhereYouAreGrowthCards(host, { locale: 'en', storage: memoryStorage(), getEchoCandidate: () => null });
  q(host, 'where-you-are-growth-portfolio-open').click();
  assert.ok(doc.getElementById('growth-portfolio-preview'), 'real preview opened');
  real.dispose();
  assert.equal(doc.getElementById('growth-portfolio-preview'), null, 'dispose closes the preview it opened');
  h.dispose();
});

test('T154: shared summaries render one-way, without ranking or comparison; live event updates', async () => {
  const { host, win } = setup();
  const bridge = startQuietCircleGrowthSummaryBridge();
  bridge.receive(summary());
  bridge.receive(summary({ participantCount: 5, reflectionLine: '', completedAt: '2026-12-29T10:00:00.000Z' }));
  bridge.receive(summary({ participantCount: 4, rank: 1, streak: 9, score: 100 }));
  mountWhereYouAreGrowthCards(host, { locale: 'en', storage: memoryStorage(), getEchoCandidate: () => null });
  const items = all(host, 'where-you-are-growth-circle-item');
  assert.equal(items.length, 3);
  const text = q(host, 'where-you-are-growth-circle').textContent;
  assert.match(text, /People sitting together: 3/);
  assert.match(text, /Shared quiet moments: 2/);
  assert.match(text, /Time together: 15 min/);
  assert.match(text, /Your note: Felt calm together\./);
  assert.doesNotMatch(text, /rank|streak|score|leaderboard|compare|more than|less than|#1/i);
  // newest first
  assert.match(items[0].textContent, /People sitting together: 4/);

  const ev = new Event(QUIET_CIRCLE_SHARED_SUMMARY_EVENT);
  ev.detail = summary({ participantCount: 7 });
  win._emit(ev, false);
  await tick();
  await tick();
  assert.equal(all(host, 'where-you-are-growth-circle-item').length, 4);
});

test('T154: bridge listener is a singleton across repeated starts', () => {
  const { win } = setup();
  const a = startQuietCircleGrowthSummaryBridge();
  const b = startQuietCircleGrowthSummaryBridge();
  assert.equal(a, b);
  const before = win.listenerCount?.(QUIET_CIRCLE_SHARED_SUMMARY_EVENT);
  startQuietCircleGrowthSummaryBridge();
  if (typeof before === 'number') assert.equal(win.listenerCount(QUIET_CIRCLE_SHARED_SUMMARY_EVENT), before);
});

test('T155: lookback embeds saved moments; collection opens and delete persists via adapter', async () => {
  const { host, doc } = setup();
  const { storage, adapter } = savedMomentsStorage();
  const h = mountWhereYouAreGrowthCards(host, {
    locale: 'en',
    storage,
    reflectionAdapter: adapter,
    getEchoCandidate: () => null
  });
  const lookback = q(host, 'where-you-are-growth-lookback');
  assert.ok(lookback, 'lookback mounted');
  assert.match(lookback.textContent, /I paused before replying\./);

  q(host, 'where-you-are-growth-collection-open').click();
  await tick();
  await tick();
  const panel = doc.querySelector('.reflection-collection-panel');
  assert.ok(panel, 'collection panel opened');
  assert.match(panel.textContent, /I let the worry pass\./);
  const del = panel.querySelector('[data-action="delete"]');
  assert.ok(del, 'delete control exists');
  del.click();
  await tick();
  await tick();
  const ids = adapter.read().moments.map((m) => m.id);
  assert.equal(ids.length, 1);
  h.dispose();
  assert.equal(doc.querySelector('.reflection-collection-panel'), null, 'dispose closes collection');
});

test('T155: delete helper removes observations too and fails gently', () => {
  const { adapter } = savedMomentsStorage();
  assert.equal(deleteReflectionEntryFromAdapter(adapter, 'missing'), false);
  assert.equal(deleteReflectionEntryFromAdapter(null, 'm1'), false);
  assert.equal(deleteReflectionEntryFromAdapter(adapter, 'm1'), true);
  assert.deepEqual(adapter.read().moments.map((m) => m.id), ['m2']);
  assert.equal(adapter.read().nextMomentSeq, 3);
  assert.ok(REFLECTION_MOMENTS_STORAGE_KEY);
});

test('corrupt reflection storage falls back to no lookback', () => {
  const { host } = setup();
  const storage = memoryStorage({ [REFLECTION_MOMENTS_STORAGE_KEY]: '{not json' });
  mountWhereYouAreGrowthCards(host, { locale: 'en', storage, getEchoCandidate: () => null });
  assert.equal(q(host, 'where-you-are-growth-lookback'), null);
  assert.ok(q(host, 'where-you-are-growth-collection-open'));
});

test('each card is isolated: one throwing source does not break the others', async () => {
  const { host } = setup();
  const { storage, adapter } = savedMomentsStorage();
  const h = mountWhereYouAreGrowthCards(host, {
    locale: 'en',
    storage,
    reflectionAdapter: adapter,
    getEchoCandidate: () => {
      throw new Error('echo boom');
    },
    quietCircleBridge: {
      read: () => {
        throw new Error('circle boom');
      }
    }
  });
  await tick();
  assert.equal(h.mounted.echo, false);
  assert.equal(q(host, 'where-you-are-growth-circle'), null);
  assert.ok(q(host, 'where-you-are-growth-portfolio-open'));
  assert.ok(q(host, 'where-you-are-growth-lookback'));
  assert.ok(q(host, 'where-you-are-growth-collection-open'));

  const throwingAdapter = {
    read: () => {
      throw new Error('adapter boom');
    }
  };
  const h2 = mountWhereYouAreGrowthCards(host, {
    locale: 'en',
    storage,
    reflectionAdapter: throwingAdapter,
    getEchoCandidate: () => null
  });
  assert.equal(q(host, 'where-you-are-growth-lookback'), null);
  assert.ok(q(host, 'where-you-are-growth-portfolio-open'));
  assert.ok(q(host, 'where-you-are-growth-collection-open'));
  h2.dispose();
  h.dispose();
});

test('re-mount replaces the previous mount: no duplicate roots or leaked listeners', async () => {
  const { host, win } = setup();
  const bridge = startQuietCircleGrowthSummaryBridge();
  bridge.receive(summary());
  mountWhereYouAreGrowthCards(host, { locale: 'en', storage: memoryStorage(), getEchoCandidate: () => null });
  const count1 = win.listenerCount?.(QUIET_CIRCLE_SHARED_SUMMARY_EVENT);
  mountWhereYouAreGrowthCards(host, { locale: 'ja', storage: memoryStorage(), getEchoCandidate: () => null });
  mountWhereYouAreGrowthCards(host, { locale: 'en', storage: memoryStorage(), getEchoCandidate: () => null });
  assert.equal(all(host, WHERE_YOU_ARE_GROWTH_TESTID).length, 1);
  assert.equal(all(host, 'where-you-are-growth-circle-item').length, 1);
  if (typeof count1 === 'number') assert.equal(win.listenerCount(QUIET_CIRCLE_SHARED_SUMMARY_EVENT), count1);
  host.__whereYouAreGrowthHandle.dispose();
  assert.equal(all(host, WHERE_YOU_ARE_GROWTH_TESTID).length, 0);
});

test('locale copy: EN / JA / ZH entries and fallback', () => {
  const { host } = setup();
  for (const loc of ['en', 'ja', 'zh']) {
    const h = mountWhereYouAreGrowthCards(host, { locale: loc, storage: memoryStorage(), getEchoCandidate: () => null });
    assert.equal(q(host, 'where-you-are-growth-portfolio-open').textContent, slice[loc].WHERE_YOU_ARE_GROWTH_PORTFOLIO_OPEN);
    assert.equal(q(host, 'where-you-are-growth-collection-open').textContent, slice[loc].WHERE_YOU_ARE_GROWTH_COLLECTION_OPEN);
    h.dispose();
  }
  assert.equal(whereYouAreGrowthText('WHERE_YOU_ARE_GROWTH_PORTFOLIO_OPEN', 'fr'), slice.en.WHERE_YOU_ARE_GROWTH_PORTFOLIO_OPEN);
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  assert.doesNotMatch(Object.values(slice.en).join(' '), /\b(zen|buddh\w*|sacred|spiritual\w*|divine|holy|monk|badge)\b/i);
  assert.doesNotMatch(JSON.stringify(slice), /badge/i);
});

test('buttons use shared warm styles; JA wrapping does not split words with anywhere', () => {
  const css = whereYouAreGrowthCss();
  assert.ok(css.includes(PRIMARY_BTN_BG));
  assert.ok(css.includes(SECONDARY_BTN_BG));
  assert.doesNotMatch(css, /overflow-wrap:\s*anywhere/);
  const btnBlocks = css.match(/__btn--(primary|secondary) \{[^}]*\}/g) || [];
  assert.equal(btnBlocks.length, 2);
  for (const block of btnBlocks) assert.doesNotMatch(block, /background:[^;]*(#2c1f14|#000|#111|black)/i);
});

test('GrowthJourneyDetailUI wires the mounts on open and cleans up on close', () => {
  const src = read('./GrowthJourneyDetailUI.js');
  assert.match(src, /mountWhereYouAreGrowthCards/);
  assert.match(src, /startQuietCircleGrowthSummaryBridge\(\)/);
  assert.match(src, /where-you-are-growth-mounts-host/);
  assert.match(src, /this\._mountWhereYouAreGrowthCards\(\);/);
  assert.match(src, /this\._disposeWhereYouAreGrowthCards\(\);/);
  assert.match(src, /mountClarityMomentsWherePanel/, 'existing Clarity Moments section kept');
  const mounts = read('./whereYouAreGrowthMounts.js');
  assert.doesNotMatch(mounts, /localStorage\.setItem|registerLocalStateKey/);
});

test('GrowthJourneyDetailUI integration: open mounts cards once, close removes them', async () => {
  setup();
  const { GrowthJourneyDetailUI } = await import('./GrowthJourneyDetailUI.js');
  const { setLocale } = await import('../locales/i18n.js');
  setLocale('en');
  const ui = new GrowthJourneyDetailUI(document.body, {});
  ui.open();
  await tick();
  assert.equal(all(ui.root, WHERE_YOU_ARE_GROWTH_TESTID).length, 1);
  ui.open();
  assert.equal(all(ui.root, WHERE_YOU_ARE_GROWTH_TESTID).length, 1, 're-open does not duplicate');
  assert.ok(ui.root.querySelector('[data-testid="t146-clarity-moments-host"]'), 'clarity host kept');
  setLocale('ja');
  ui.refreshIfOpen();
  await tick();
  assert.equal(all(ui.root, WHERE_YOU_ARE_GROWTH_TESTID).length, 1);
  assert.equal(ui.root.querySelector('[data-testid="' + WHERE_YOU_ARE_GROWTH_TESTID + '"]').getAttribute('lang'), 'ja');
  ui.close();
  assert.equal(all(ui.root, WHERE_YOU_ARE_GROWTH_TESTID).length, 0);
  setLocale('en');
});
