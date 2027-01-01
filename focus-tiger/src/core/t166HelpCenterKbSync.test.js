/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { helpCenterLocaleStem } from './confide/productKnowledgeCatalogGate.js';
import { searchHelpCenterAskCards } from './helpCenterAskSearch.js';
import { probeProductKnowledgeCatalog } from './confide/confideProductKnowledge.js';

const here = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(
  readFileSync(join(here, 'confide/productKnowledgeCatalog.json'), 'utf8')
);
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/help-center.json'), 'utf8')
);
const kbDoc = readFileSync(join(here, '../../docs/product-knowledge-base.md'), 'utf8');
const byId = Object.fromEntries(catalog.entries.map((row) => [row.id, row]));

const REFRESHED = [
  'KB-FUNC-0003',
  'KB-FUNC-0015',
  'KB-FUNC-0031',
  'KB-FUNC-0051',
  'KB-FUNC-0052',
  'KB-FUNC-0055',
  'KB-FUNC-0068'
];
const ADDED = Array.from({ length: 14 }, (_, i) => `KB-FUNC-${String(70 + i).padStart(4, '0')}`);

function localeText(id, lang, part) {
  return slice[lang][`${helpCenterLocaleStem(id)}_${part}`];
}

test('T166 refreshed entries carry the current product wording', () => {
  assert.match(byId['KB-FUNC-0068'].shortAnswerEn, /Preferences → Hot Keys/);
  assert.match(byId['KB-FUNC-0068'].shortAnswerEn, /⌘⇧Y/);
  assert.match(byId['KB-FUNC-0068'].shortAnswerEn, /⌘⇧M/);
  assert.match(byId['KB-FUNC-0068'].shortAnswerEn, /⌃⌥S/);
  assert.match(byId['KB-FUNC-0068'].shortAnswerEn, /⌘K/);
  assert.doesNotMatch(byId['KB-FUNC-0068'].shortAnswerEn, /Preferences → Sit shortcut/);

  assert.match(byId['KB-FUNC-0051'].shortAnswerEn, /Preferences → Hot Keys/);
  assert.match(byId['KB-FUNC-0051'].shortAnswerEn, /⌘⇧M/);
  assert.match(byId['KB-FUNC-0051'].shortAnswerEn, /⌃⌥S/);
  assert.doesNotMatch(byId['KB-FUNC-0051'].shortAnswerEn, /Preferences → Sit shortcut/);

  assert.match(byId['KB-FUNC-0055'].shortAnswerEn, /Account Hub/);
  assert.match(byId['KB-FUNC-0055'].shortAnswerEn, /iCloud Drive/);
  assert.match(byId['KB-FUNC-0003'].shortAnswerEn, /iCloud Drive/);
  assert.match(byId['KB-FUNC-0003'].shortAnswerEn, /Account Hub/);
  assert.match(byId['KB-FUNC-0015'].shortAnswerEn, /iCloud Drive/);
  assert.match(byId['KB-FUNC-0031'].shortAnswerEn, /The Quiet Circle/);
  assert.match(byId['KB-FUNC-0031'].shortAnswerEn, /Newsletter/);
  assert.match(byId['KB-FUNC-0031'].shortAnswerEn, /samatia\.app/);
  assert.match(byId['KB-FUNC-0052'].shortAnswerEn, /quiet days/);
  assert.match(byId['KB-FUNC-0052'].shortAnswerEn, /samatia\.app/);

  for (const id of REFRESHED) {
    assert.ok(kbDoc.includes(id), `doc missing ${id}`);
    const short = byId[id].shortAnswerEn.replace(/\n/g, ' ');
    assert.ok(kbDoc.includes(short), `doc short answer drifted for ${id}`);
  }
});

test('T166 adds KB-FUNC-0070 through KB-FUNC-0083 in catalog, Help Center, and docs', () => {
  assert.equal(ADDED.length, 14);
  for (const id of ADDED) {
    const entry = byId[id];
    assert.ok(entry, `missing catalog row ${id}`);
    assert.equal(entry.yinMayRetrieve, true, id);
    assert.equal(entry.helpCenterVisible, true, id);
    assert.ok(entry.helpSectionId, id);
    assert.equal(typeof entry.helpCenterOrder, 'number', id);
    assert.ok(Array.isArray(entry.keywords) && entry.keywords.length >= 3, id);
    assert.ok(Array.isArray(entry.factKeyEn) && entry.factKeyEn.length >= 1, id);
    assert.ok(kbDoc.includes(`- id: ${id}`), `doc missing ${id}`);
    for (const lang of ['en', 'ja', 'zh']) {
      assert.ok(localeText(id, lang, 'TITLE')?.trim(), `${lang} title ${id}`);
      assert.ok(localeText(id, lang, 'BODY')?.trim(), `${lang} body ${id}`);
    }
  }
  assert.equal(catalog.entries.length, 114);
});

test('T166 help-only refreshed English bodies stay equal to catalog short answers', () => {
  for (const id of ['KB-FUNC-0051', 'KB-FUNC-0052']) {
    assert.equal(byId[id].yinMayRetrieve, false);
    assert.equal(localeText(id, 'en', 'BODY'), byId[id].shortAnswerEn);
  }
});

test('T166 Help Center search hits the requested topics', () => {
  const cases = [
    ['⌘⇧Y', 'KB-FUNC-0070'],
    ['⌘⇧M', 'KB-FUNC-0051'],
    ['Account Hub', 'KB-FUNC-0055'],
    ['iCloud', 'KB-FUNC-0003'],
    ['Reflection Companion', 'KB-FUNC-0075'],
    ['Wisdom', 'KB-FUNC-0078'],
    ['Widget', 'KB-FUNC-0080'],
    ['samatia.app', 'KB-FUNC-0083']
  ];
  for (const [query, id] of cases) {
    const result = searchHelpCenterAskCards(query);
    assert.ok(
      result.articleIds.includes(id),
      `${query} -> ${result.articleIds.join(', ') || '(empty)'}; expected ${id}`
    );
  }
});

test('T166 Voice OS knowledge probe can return new short answers', () => {
  const cases = [
    ['Reflection Companion', 'KB-FUNC-0075'],
    ['Quiet Wisdom Cards', 'KB-FUNC-0078'],
    ['Personal Ritual Builder', 'KB-FUNC-0077'],
    ['Growth Portfolio', 'KB-FUNC-0076']
  ];
  for (const [query, id] of cases) {
    const hit = probeProductKnowledgeCatalog(query);
    assert.equal(hit.hit, true, `${query} missed: ${hit.reason || ''}`);
    assert.equal(hit.id, id, query);
  }
});

test('T166 synced copy avoids stale domains, old shortcuts, Slack invites, and Badge', () => {
  const blobs = [];
  for (const id of [...REFRESHED, ...ADDED]) {
    blobs.push(byId[id].shortAnswerEn);
    for (const lang of ['en', 'ja', 'zh']) {
      blobs.push(localeText(id, lang, 'TITLE') || '');
      blobs.push(localeText(id, lang, 'BODY') || '');
    }
  }
  const text = blobs.join('\n');
  assert.doesNotMatch(text, /twinsology\.com/i);
  assert.doesNotMatch(text, /⌃⌘⇧S|⌥⇧S/);
  assert.doesNotMatch(text, /slack\.com|join\.slack/i);
  assert.doesNotMatch(text, /\bBadges?\b/);
  assert.doesNotMatch(
    ADDED.map((id) => localeText(id, 'en', 'TITLE') + '\n' + localeText(id, 'en', 'BODY')).join('\n'),
    /\bzen\b/i
  );
});
