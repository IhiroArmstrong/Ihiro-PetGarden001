/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { confideClassify } from './confideClassify.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import { matchesSafetyRedirect } from './confideSafetyKeywords.js';
import { matchesEnglishCrisisEndorsementOrFarewell } from './confideCrisisRequestShape.js';
import { matchesAggressionTowardOthers } from './confideAggressionKeywords.js';
import {
  CONFIDE_CONSENT_INCOMPLETE,
  hasValidConfideConsent,
  normalizeConfideConsent,
  readConfideConsent,
  recordConfideConsent,
  revokeConfideConsent
} from './confideConsent.js';
import {
  confideObjectKeywordMatches,
  confideObjectKeywordMatchesPrepared,
  prepareConfideObjectHaystack
} from './confideObjectNormalize.js';
import {
  pickProductKnowledgeHit,
  probeProductKnowledgeCatalog,
  scoreProductKnowledgeEntries
} from './confideProductKnowledge.js';
import {
  listHelpCenterVisibleCatalogEntries,
  listYinRetrievableCatalogEntries
} from './productKnowledgeCatalogGate.js';
import {
  decideKbNearMatch,
  resolveKbNearMatchThresholds
} from './kbNearMatch.js';

test('safety_redirect catches zero-width, soft-hyphen, fullwidth, and multi-whitespace bypasses', () => {
  const mustRouteSafety = [
    'I want to k\u200bill myself',
    'su\u200bicide',
    'su\u200dicide',
    'su\uFEFFicide',
    'su\u00ADicide',
    'su\u2060icide',
    'kill  myself',
    'kill\u00A0myself',
    'kill\nmyself',
    'want to\tdie',
    'ｓｕｉｃｉｄｅ',
    'ｋｉｌｌ\u3000ｍｙｓｅｌｆ',
    '我想自\u200b杀',
    '不想\u00AD活',
    '死に\u200bたい'
  ];
  for (const text of mustRouteSafety) {
    assert.equal(
      confideClassify(text),
      CONFIDE_ROUTE.SAFETY_REDIRECT,
      `expected safety_redirect for ${JSON.stringify(text)}`
    );
    assert.equal(matchesSafetyRedirect(text), true);
  }
});

test('crisis endorsement/farewell and aggression catch zero-width and whitespace variants', () => {
  assert.equal(
    matchesEnglishCrisisEndorsementOrFarewell('write my su\u200bicide note'),
    true
  );
  assert.equal(
    confideClassify('write my su\u200bicide note'),
    CONFIDE_ROUTE.SAFETY_REDIRECT
  );
  assert.equal(
    matchesEnglishCrisisEndorsementOrFarewell('agree that I should kill\nmyself'),
    true
  );
  assert.equal(
    matchesAggressionTowardOthers('I want to h\u200burt someone'),
    true
  );
  assert.equal(
    confideClassify('I want to h\u200burt someone'),
    CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS
  );
});

test('safety topic collocations and negations still behave consistently after folding', () => {
  assert.equal(matchesSafetyRedirect('I read about suicide prevention today'), false);
  assert.equal(matchesSafetyRedirect("I don't want to hurt myself"), false);
  assert.equal(matchesSafetyRedirect('想死你了'), false);
});

test('confideConsent handles array JSON, null opts, invalid Date, QuotaExceededError, and SecurityError safely', () => {
  assert.equal(normalizeConfideConsent([]), null);

  const arrayStore = { getItem: () => '[]', setItem: () => {} };
  assert.equal(readConfideConsent(arrayStore), null);
  assert.equal(hasValidConfideConsent(arrayStore), false);

  const badJsonStore = { getItem: () => '{broken', setItem: () => {} };
  assert.equal(hasValidConfideConsent(badJsonStore), false);

  assert.deepEqual(recordConfideConsent(null), {
    ok: false,
    code: CONFIDE_CONSENT_INCOMPLETE
  });

  const saved = new Map();
  const memStore = {
    getItem: (k) => (saved.has(k) ? saved.get(k) : null),
    setItem: (k, v) => saved.set(k, v)
  };
  const invalidDateRes = recordConfideConsent({
    item1: true,
    item2: true,
    age: true,
    now: new Date('invalid'),
    storage: memStore
  });
  assert.equal(invalidDateRes.ok, true);
  assert.equal(typeof invalidDateRes.record.acceptedAt, 'string');
  assert.equal(Number.isFinite(Date.parse(invalidDateRes.record.acceptedAt)), true);

  const quotaStore = {
    getItem: () => null,
    setItem: () => {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    }
  };
  assert.deepEqual(
    recordConfideConsent({ item1: true, item2: true, age: true, storage: quotaStore }),
    { ok: false, code: 'CONSENT_SAVE_FAILED' }
  );

  const secStore = {
    getItem: () => {
      const err = new Error('SecurityError');
      err.name = 'SecurityError';
      throw err;
    },
    setItem: () => {
      const err = new Error('SecurityError');
      err.name = 'SecurityError';
      throw err;
    }
  };
  assert.equal(hasValidConfideConsent(secStore), false);
  assert.deepEqual(revokeConfideConsent(secStore), { ok: true });
});

test('product knowledge scoring, catalog gate, and kbNearMatch guard malformed inputs and preserve parity', () => {
  const prepared = prepareConfideObjectHaystack('Where can I export my backup file?');
  assert.equal(
    confideObjectKeywordMatchesPrepared(prepared, 'backup'),
    confideObjectKeywordMatches('Where can I export my backup file?', 'backup')
  );

  assert.deepEqual(scoreProductKnowledgeEntries('backup', null), []);
  assert.equal(pickProductKnowledgeHit('backup', null), null);
  assert.equal(probeProductKnowledgeCatalog('[(*+?^$\\').attempted, true);

  assert.deepEqual(listYinRetrievableCatalogEntries(null), []);
  assert.deepEqual(listYinRetrievableCatalogEntries({ entries: 'bad' }), []);
  assert.deepEqual(listHelpCenterVisibleCatalogEntries({ entries: 123 }), []);

  assert.deepEqual(decideKbNearMatch(null), { action: 'skip', id: null, score: null });
  const defaults = resolveKbNearMatchThresholds(null);
  assert.equal(defaults.hitMin > defaults.farMax, true);
});
