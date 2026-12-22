/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 10 — direct unit tests for
 * helpCenterQuietSitAliases.js (UJ-44 帮助中心查用法：目录、七情境芯片、问卡、
 * 指标说明；T76 B2 帮助中心检索别名).
 *
 * helpCenterAskSearch.test.js only exercises the happy alias list through
 * searchHelpCenterAskCards; this file locks the alias table itself, the
 * en / ja / zh matching rules, empty and malformed inputs, and the article
 * id contract. Pure node:test, no DOM.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  HELP_CENTER_QUIET_SIT_ALIASES,
  HELP_CENTER_QUIET_SIT_ARTICLE_IDS,
  helpCenterAskMatchesQuietSitAlias,
  resolveHelpCenterQuietSitAliasArticles
} from './helpCenterQuietSitAliases.js';
import { HELP_CENTER_ARTICLES } from './helpCenterCatalog.js';

const EXPECTED_ARTICLES = ['KB-EDU-0003', 'KB-FUNC-0001'];

describe('helpCenterQuietSitAliases · constants', () => {
  it('alias table is the frozen T76 B2 list covering en, zh and ja names', () => {
    assert.deepEqual(
      [...HELP_CENTER_QUIET_SIT_ALIASES],
      ['mindfulness', 'meditation', 'zazen', 'zen practice', '坐禅', '瞑想', 'マインドフルネス']
    );
    assert.equal(Object.isFrozen(HELP_CENTER_QUIET_SIT_ALIASES), true);
    assert.equal(new Set(HELP_CENTER_QUIET_SIT_ALIASES).size, HELP_CENTER_QUIET_SIT_ALIASES.length);
    for (const alias of HELP_CENTER_QUIET_SIT_ALIASES) {
      assert.equal(alias, alias.trim());
      assert.ok(alias.length > 0);
    }
  });

  it('article ids are frozen, unique and exist in the Help Center catalog', () => {
    assert.deepEqual([...HELP_CENTER_QUIET_SIT_ARTICLE_IDS], EXPECTED_ARTICLES);
    assert.equal(Object.isFrozen(HELP_CENTER_QUIET_SIT_ARTICLE_IDS), true);
    assert.equal(
      new Set(HELP_CENTER_QUIET_SIT_ARTICLE_IDS).size,
      HELP_CENTER_QUIET_SIT_ARTICLE_IDS.length
    );
    const catalogIds = new Set(HELP_CENTER_ARTICLES.map((a) => a.id));
    for (const id of HELP_CENTER_QUIET_SIT_ARTICLE_IDS) {
      assert.ok(catalogIds.has(id), `${id} missing from HELP_CENTER_ARTICLES`);
    }
  });
});

describe('helpCenterAskMatchesQuietSitAlias · matches', () => {
  it('matches every alias on its own', () => {
    for (const alias of HELP_CENTER_QUIET_SIT_ALIASES) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(alias), true, alias);
    }
  });

  it('en: ignores case and surrounding / trailing punctuation', () => {
    for (const q of ['MEDITATION', 'Meditation', 'Meditation?', '  zazen  ', 'Mindfulness!', 'ZEN PRACTICE']) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(q), true, q);
    }
  });

  it('en: matches inside a longer question', () => {
    for (const q of [
      'do you have meditation',
      'is there a mindfulness guide?',
      'how do I start zen practice',
      'what is zazen'
    ]) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(q), true, q);
    }
  });

  it('en: plural "meditations" still matches (conservative plural stem)', () => {
    assert.equal(helpCenterAskMatchesQuietSitAlias('meditations'), true);
  });

  it('en: "zen practice" tolerates extra spaces and the joined spelling', () => {
    assert.equal(helpCenterAskMatchesQuietSitAlias('zen  practice'), true);
    assert.equal(helpCenterAskMatchesQuietSitAlias('zenpractice'), true);
  });

  it('en: partial words do not match (whole-token rule)', () => {
    for (const q of ['meditate', 'mindful', 'zen', 'practice']) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(q), false, q);
    }
  });

  it('ja: 瞑想 and マインドフルネス match alone and inside a sentence', () => {
    for (const q of ['瞑想', '瞑想のやり方', 'マインドフルネス', 'マインドフルネスをしたい', '坐禅とは']) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(q), true, q);
    }
  });

  it('CJK aliases match as substrings; unrelated ja / zh questions do not', () => {
    for (const q of ['こんにちは', 'バックアップ', '通知', '语言', '壁纸']) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(q), false, q);
    }
  });
});

describe('helpCenterAskMatchesQuietSitAlias · empty and malformed input', () => {
  it('empty, whitespace-only, null and undefined are not matches', () => {
    for (const q of ['', '   ', '\t\n', null, undefined]) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(q), false, String(q));
    }
  });

  it('non-string values are coerced via String() without throwing', () => {
    for (const q of [42, {}, [], true, NaN]) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(q), false, String(q));
    }
  });

  it('is deterministic and idempotent across repeated calls', () => {
    const a = helpCenterAskMatchesQuietSitAlias('meditation');
    const b = helpCenterAskMatchesQuietSitAlias('meditation');
    assert.equal(a, b);
    assert.equal(helpCenterAskMatchesQuietSitAlias('noodle'), false);
    assert.equal(helpCenterAskMatchesQuietSitAlias('noodle'), false);
  });
});

describe('resolveHelpCenterQuietSitAliasArticles', () => {
  it('returns the Sit-with-Yin article ids for every alias', () => {
    for (const alias of HELP_CENTER_QUIET_SIT_ALIASES) {
      assert.deepEqual([...resolveHelpCenterQuietSitAliasArticles(alias)], EXPECTED_ARTICLES, alias);
    }
  });

  it('returns an empty array when nothing matches', () => {
    for (const q of ['xyzzy noodle', '', null, undefined, 'zen']) {
      assert.deepEqual(resolveHelpCenterQuietSitAliasArticles(q), [], String(q));
    }
  });

  it('documented: a longer token containing an alias (needle >= 4 chars) as substring matches', () => {
    for (const q of ['meditationx', 'zazenx', 'xzazen', 'mindfulnesss', 'zazens']) {
      assert.equal(helpCenterAskMatchesQuietSitAlias(q), true, q);
    }
  });

  it('returns the frozen SSOT article list, so callers cannot mutate it', () => {
    const first = resolveHelpCenterQuietSitAliasArticles('meditation');
    const second = resolveHelpCenterQuietSitAliasArticles('瞑想');
    assert.equal(first, HELP_CENTER_QUIET_SIT_ARTICLE_IDS);
    assert.equal(second, HELP_CENTER_QUIET_SIT_ARTICLE_IDS);
    assert.equal(Object.isFrozen(first), true);
    assert.throws(() => first.push('INJECTED'), TypeError);
    assert.deepEqual([...HELP_CENTER_QUIET_SIT_ARTICLE_IDS], EXPECTED_ARTICLES);
  });

  it('agrees with helpCenterAskMatchesQuietSitAlias for every probe', () => {
    const probes = [
      ...HELP_CENTER_QUIET_SIT_ALIASES,
      'meditations',
      'zenpractice',
      '瞑想のやり方',
      'meditate',
      'zen',
      '',
      null,
      'random words'
    ];
    for (const q of probes) {
      const ids = resolveHelpCenterQuietSitAliasArticles(q);
      assert.equal(ids.length > 0, helpCenterAskMatchesQuietSitAlias(q), String(q));
    }
  });
});
