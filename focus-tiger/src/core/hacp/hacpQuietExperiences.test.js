/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  TODAYS_QUIET_QUESTION_IDS,
  pickTodaysQuietQuestion,
  resolveTodaysQuietQuestion,
  saveTodaysQuietQuestionDraft,
  saveTodaysQuietQuestionToReflectionMoments,
  todaysQuietQuestionText
} from './todaysQuietQuestion.js';
import { QUIET_INQUIRY_THEMES, listQuietInquiryThemes, resolveQuietInquiryTheme } from './quietInquiry.js';
import {
  GENTLE_SHARED_THEME_IDS,
  gentleSharedThemeIdForWeek,
  isoWeekKey,
  resolveGentleSharedTheme,
  setGentleSharedThemeCollapsed
} from './gentleSharedTheme.js';
import { HACP_QUIET_EXPERIENCES_STORAGE_KEY } from './hacpQuietExperiencesStore.js';
import { createPersistentReflectionCompanionAdapter } from '../reflectionCompanion/reflectionCompanionPersistentAdapter.js';
import { findDailyWisdomEntry } from '../../content/daily-wisdom/index.js';
import { FOCUS_TIGER_LOCAL_STORAGE_KEYS } from '../localStateKeys.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    _map: map
  };
}

function dayKey(offset) {
  const d = new Date(2027, 0, 1 + offset);
  return d;
}

test('quiet question: stable within a day, no consecutive repeats, full pool before repeating', () => {
  let state = {};
  const seq = [];
  for (let i = 0; i < 42; i += 1) {
    const key = '2027-' + String(1 + Math.floor(i / 28)).padStart(2, '0') + '-' + String(1 + (i % 28)).padStart(2, '0');
    const picked = pickTodaysQuietQuestion(state, key);
    const again = pickTodaysQuietQuestion({ day: picked.day, promptId: picked.promptId, seen: picked.seen }, key);
    assert.equal(again.promptId, picked.promptId, 'same day keeps the same prompt');
    assert.equal(again.changed, false);
    seq.push(picked.promptId);
    state = { day: picked.day, promptId: picked.promptId, seen: picked.seen };
  }
  for (let i = 1; i < seq.length; i += 1) assert.notEqual(seq[i], seq[i - 1], 'no consecutive repeat at ' + i);
  const first = seq.slice(0, TODAYS_QUIET_QUESTION_IDS.length);
  assert.equal(new Set(first).size, TODAYS_QUIET_QUESTION_IDS.length, 'first round covers the whole pool');
  for (const id of seq) assert.ok(TODAYS_QUIET_QUESTION_IDS.includes(id));
});

test('quiet question: persisted per local day, draft kept, localized, no scoring fields', () => {
  const storage = memoryStorage();
  const a = resolveTodaysQuietQuestion({ date: dayKey(1), locale: 'en', storage });
  const b = resolveTodaysQuietQuestion({ date: dayKey(1), locale: 'ja', storage });
  assert.equal(a.promptId, b.promptId);
  assert.equal(a.text, todaysQuietQuestionText(a.promptId, 'en'));
  assert.notEqual(a.text, b.text);
  assert.ok(todaysQuietQuestionText(a.promptId, 'zh').length > 0);
  saveTodaysQuietQuestionDraft('a small note', { date: dayKey(1), storage });
  assert.equal(resolveTodaysQuietQuestion({ date: dayKey(1), storage }).draft, 'a small note');
  const next = resolveTodaysQuietQuestion({ date: dayKey(2), storage });
  assert.notEqual(next.promptId, a.promptId);
  assert.equal(next.draft, '');
  for (const k of ['score', 'streak', 'points']) assert.equal(k in a, false);
});

test('quiet question: saves prompt and note into Your Reflection Moments once per day', () => {
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  const q = resolveTodaysQuietQuestion({ date: dayKey(3), locale: 'en', storage });
  const res = saveTodaysQuietQuestionToReflectionMoments({
    note: 'I slowed down after lunch.',
    date: dayKey(3),
    locale: 'en',
    storage,
    adapter
  });
  assert.equal(res.ok, true);
  const moments = adapter.read().moments;
  assert.equal(moments.length, 1);
  assert.equal(moments[0].userSaved, true);
  assert.ok(moments[0].text.includes(q.text));
  assert.ok(moments[0].text.includes('I slowed down after lunch.'));
  const dup = saveTodaysQuietQuestionToReflectionMoments({ date: dayKey(3), storage, adapter });
  assert.equal(dup.alreadySaved, true);
  assert.equal(adapter.read().moments.length, 1);
  assert.equal(resolveTodaysQuietQuestion({ date: dayKey(3), storage }).saved, true);
});

test('quiet inquiry: four secular themes linked to real wisdom ids', () => {
  assert.deepEqual(
    QUIET_INQUIRY_THEMES.map((t) => t.id),
    ['slowing-down', 'letting-go', 'meeting-uncertainty', 'presence-in-work']
  );
  const en = listQuietInquiryThemes('en');
  assert.deepEqual(en.map((t) => t.label), ['Slowing Down', 'Letting Go', 'Meeting Uncertainty', 'Presence in Work']);
  for (const t of QUIET_INQUIRY_THEMES) {
    const entry = findDailyWisdomEntry(t.cardId, 'en');
    assert.ok(entry, 'card id exists: ' + t.cardId);
    assert.equal(resolveQuietInquiryTheme(t.id, 'en').cardText, entry.text);
  }
  for (const loc of ['ja', 'zh']) {
    for (const t of listQuietInquiryThemes(loc)) {
      assert.ok(t.label && t.question && t.cardText);
      assert.notEqual(t.label, resolveQuietInquiryTheme(t.id, 'en').label);
    }
  }
  assert.equal(resolveQuietInquiryTheme('unknown', 'en').id, 'slowing-down');
});

test('gentle shared theme: ISO week rotation, collapse persists for that week only', () => {
  assert.equal(isoWeekKey(new Date(2027, 0, 2)), '2026-W53');
  assert.equal(isoWeekKey(new Date(2027, 0, 4)), '2027-W01');
  const ids = [];
  for (let w = 0; w < GENTLE_SHARED_THEME_IDS.length; w += 1) {
    ids.push(gentleSharedThemeIdForWeek(isoWeekKey(new Date(2027, 0, 4 + w * 7))));
  }
  assert.equal(new Set(ids).size, GENTLE_SHARED_THEME_IDS.length);
  assert.equal(gentleSharedThemeIdForWeek(isoWeekKey(new Date(2027, 0, 4 + 8 * 7))), ids[0]);

  const storage = memoryStorage();
  const date = new Date(2027, 0, 6);
  const before = resolveGentleSharedTheme({ date, locale: 'en', storage });
  assert.equal(before.collapsed, false);
  assert.ok(before.title && before.line);
  setGentleSharedThemeCollapsed(true, { date, storage });
  assert.equal(resolveGentleSharedTheme({ date, storage }).collapsed, true);
  setGentleSharedThemeCollapsed(false, { date, storage });
  assert.equal(resolveGentleSharedTheme({ date, storage }).collapsed, false);
  setGentleSharedThemeCollapsed(true, { date, storage });
  assert.equal(resolveGentleSharedTheme({ date: new Date(2027, 0, 12), storage }).collapsed, false, 'new week starts expanded');
});

test('storage key avoids the reset-whitelist registries edited by T167-K1', () => {
  assert.equal(HACP_QUIET_EXPERIENCES_STORAGE_KEY, 'samatia.hacp-quiet-experiences.v1');
  assert.equal(FOCUS_TIGER_LOCAL_STORAGE_KEYS.includes(HACP_QUIET_EXPERIENCES_STORAGE_KEY), false);
});

test('locale slice has EN / JA / ZH key parity and secular English', () => {
  const slice = JSON.parse(readFileSync(new URL('../../locales/slices/t167-k2-hacp-experiences.json', import.meta.url), 'utf8'));
  const en = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), en);
  assert.deepEqual(Object.keys(slice.zh).sort(), en);
  const banned = /\b(zen|buddh\w*|spiritual\w*|sacred|karma|meditat\w*|badge|streak|points|leaderboard)\b/i;
  for (const [k, v] of Object.entries(slice.en)) {
    assert.equal(banned.test(v), false, k + ': ' + v);
    assert.ok(v.trim().length > 0);
  }
});
