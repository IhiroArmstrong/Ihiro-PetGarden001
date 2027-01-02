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
const root = join(here, '../..');
const catalog = JSON.parse(
  readFileSync(join(here, 'confide/productKnowledgeCatalog.json'), 'utf8')
);
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/help-center.json'), 'utf8')
);
const kbDoc = readFileSync(join(root, 'docs/product-knowledge-base.md'), 'utf8');
const byId = Object.fromEntries(catalog.entries.map((row) => [row.id, row]));

const MANIFESTO_EN = [
  'Samatia',
  'Powered by HACP',
  'Human-AI Co-Practice',
  'A new way for humans and AI to grow together through mindfulness, reflection, and daily practice.'
];

const ADDED = [
  'KB-FUNC-0084',
  'KB-FUNC-0085',
  'KB-FUNC-0086',
  'KB-FUNC-0087',
  'KB-FUNC-0088',
  'KB-FUNC-0089'
];

function localeText(id, lang, part) {
  return slice[lang][`${helpCenterLocaleStem(id)}_${part}`];
}

test('T167-K2B adds HACP entries in catalog, Help Center, and docs', () => {
  assert.equal(catalog.entries.length, 120);
  for (const id of ADDED) {
    const entry = byId[id];
    assert.ok(entry, `missing catalog row ${id}`);
    assert.equal(entry.yinMayRetrieve, true, id);
    assert.equal(entry.helpCenterVisible, true, id);
    assert.ok(kbDoc.includes(`- id: ${id}`), `doc missing ${id}`);
    for (const lang of ['en', 'ja', 'zh']) {
      assert.ok(localeText(id, lang, 'TITLE')?.trim(), `${lang} title ${id}`);
      assert.ok(localeText(id, lang, 'BODY')?.trim(), `${lang} body ${id}`);
    }
  }
});

test('T167-K2B brand manifesto stays verbatim in English and is translated in ZH/JA', () => {
  assert.equal(slice.en.HACP_BRAND_NAME, MANIFESTO_EN[0]);
  assert.equal(slice.en.HACP_BRAND_POWERED, MANIFESTO_EN[1]);
  assert.equal(slice.en.HACP_BRAND_LINE, MANIFESTO_EN[2]);
  assert.equal(slice.en.HACP_BRAND_STATEMENT, MANIFESTO_EN[3]);
  assert.equal(slice.zh.HACP_BRAND_LINE, '人机共修');
  assert.equal(slice.ja.HACP_BRAND_LINE, '人機共修');
  assert.match(slice.zh.HACP_BRAND_POWERED, /HACP/);
  assert.match(slice.ja.HACP_BRAND_POWERED, /HACP/);

  const body = localeText('KB-FUNC-0084', 'en', 'BODY');
  for (const line of MANIFESTO_EN) assert.ok(body.includes(line), line);
  for (const line of MANIFESTO_EN) assert.ok(byId['KB-FUNC-0084'].shortAnswerEn.includes(line), line);
  for (const line of MANIFESTO_EN) assert.ok(kbDoc.includes(line), `doc ${line}`);

  const indexHtml = readFileSync(join(root, '../marketing-site/index.html'), 'utf8');
  const jaHtml = readFileSync(join(root, '../marketing-site/ja.html'), 'utf8');
  for (const line of MANIFESTO_EN) assert.ok(indexHtml.includes(line), `site ${line}`);
  assert.ok(jaHtml.includes('人機共修'));
  assert.ok(jaHtml.includes('HACP による'));
  assert.ok(indexHtml.indexOf('id="hacp-brand"') > indexHtml.indexOf('</header>'));
  assert.ok(jaHtml.indexOf('id="hacp-brand"') > jaHtml.indexOf('</header>'));
});

test('T167-K2B question-mark card and Help Center render the brand block from locale keys', () => {
  const purpose = readFileSync(join(here, '../ui/OnboardingHintsUI.js'), 'utf8');
  const help = readFileSync(join(here, '../ui/HelpCenterUI.js'), 'utf8');
  for (const src of [purpose, help]) {
    assert.match(src, /HACP_BRAND_NAME/);
    assert.match(src, /HACP_BRAND_POWERED/);
    assert.match(src, /HACP_BRAND_LINE/);
    assert.match(src, /HACP_BRAND_STATEMENT/);
  }
  assert.match(purpose, /onboarding-purpose-hacp-brand/);
  assert.match(purpose, /card\.append\(hacpBrand, brand,/);
  assert.match(help, /help-center-hacp-brand/);
  assert.match(help, /this\.header,\s*this\.hacpBrandEl,/);
});

test('T167-K2B Help Center search and knowledge probe resolve HACP topics', () => {
  const cases = [
    ['HACP', 'KB-FUNC-0084'],
    ['Human-AI Co-Practice', 'KB-FUNC-0084'],
    ['Powered by HACP', 'KB-FUNC-0084'],
    ['人机共修', 'KB-FUNC-0084'],
    ['人機共修', 'KB-FUNC-0084'],
    ['Mindful Transitions', 'KB-FUNC-0085'],
    ['Companion Rhythm', 'KB-FUNC-0086'],
    ["Today's Quiet Question", 'KB-FUNC-0087'],
    ['Quiet Inquiry', 'KB-FUNC-0088'],
    ['Gentle Shared Theme', 'KB-FUNC-0089']
  ];
  for (const [query, id] of cases) {
    const result = searchHelpCenterAskCards(query);
    assert.equal(result.articleIds[0], id, `${query} -> ${result.articleIds.join(', ') || '(empty)'}`);
    const hit = probeProductKnowledgeCatalog(query);
    assert.equal(hit.hit, true, `${query} missed: ${hit.reason || ''}`);
    assert.equal(hit.id, id, query);
  }
  const sit = searchHelpCenterAskCards('Sit with Yin');
  assert.equal(sit.articleIds[0], 'KB-FUNC-0001');
});
