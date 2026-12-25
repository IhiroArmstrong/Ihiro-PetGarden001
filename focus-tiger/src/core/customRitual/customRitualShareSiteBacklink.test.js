/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY,
  CUSTOM_RITUAL_SHARE_SITE_URL,
  buildCustomRitualShareClipboardText
} from './customRitualShareSiteBacklink.js';
import { parseCustomRitualShareInput } from './customRitualShareReceive.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(join(here, '../../locales/slices/custom-rituals-library.json'), 'utf8')
);
const panelSrc = readFileSync(
  join(here, '../../ui/CustomRitualsLibraryPanelUI.js'),
  'utf8'
);
const previewSrc = readFileSync(
  join(here, '../../ui/customRitualSharePreviewUI.js'),
  'utf8'
);

const SHARE_URL = 'http://127.0.0.1:5174/?product=1&practiceShare=AbCdefghij';

test('site backlink URL is the public website, never a .dmg link', () => {
  assert.equal(CUSTOM_RITUAL_SHARE_SITE_URL, 'https://twinsology.com');
  assert.equal(CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY, 'CUSTOM_RITUALS_SHARE_SITE_BACKLINK');
  assert.doesNotMatch(CUSTOM_RITUAL_SHARE_SITE_URL, /\.dmg/i);
});

test('EN, JA, and ZH backlink copy exist, are non-empty, and point to https://twinsology.com', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    const value = slice[locale]?.[CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY];
    assert.equal(typeof value, 'string', locale + ' key missing');
    assert.ok(value.trim().length > 0, locale + ' key empty');
    assert.ok(value.includes('https://twinsology.com'), locale + ' missing site URL');
    assert.doesNotMatch(value, /\.dmg/i, locale + ' must not link a .dmg');
    assert.doesNotMatch(value, /samatia\.net/i, locale + ' must not hardcode samatia.net');
  }
  assert.match(slice.ja[CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY], /[\u3040-\u309F\u30A0-\u30FF\u3400-\u9FFF]/);
  assert.notEqual(
    slice.ja[CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY],
    slice.en[CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY]
  );
});

test('copied share text keeps the link first and appends the localized backlink line', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    const line = slice[locale][CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY];
    const text = buildCustomRitualShareClipboardText(SHARE_URL, line);
    const lines = text.split('\n');
    assert.equal(lines.length, 2, locale);
    assert.equal(lines[0], SHARE_URL, locale);
    assert.equal(lines[1], line, locale);
    assert.ok(text.includes('https://twinsology.com'), locale);
    assert.doesNotMatch(text, /\.dmg/i, locale);
  }
  assert.equal(buildCustomRitualShareClipboardText('', 'x https://twinsology.com'), '');
  assert.equal(buildCustomRitualShareClipboardText(SHARE_URL, ''), SHARE_URL);
});

test('pasting the copied share text (link + backlink line) still resolves the share id', () => {
  for (const locale of ['en', 'zh', 'ja']) {
    const text = buildCustomRitualShareClipboardText(
      SHARE_URL,
      slice[locale][CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY]
    );
    assert.deepEqual(parseCustomRitualShareInput(text), { ok: true, shareId: 'AbCdefghij' }, locale);
  }
  assert.deepEqual(
    parseCustomRitualShareInput(
      'focus-tiger://app/?practiceShare=AbCdefghij\n' + slice.en[CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY]
    ),
    { ok: true, shareId: 'AbCdefghij' }
  );
  assert.deepEqual(
    parseCustomRitualShareInput('AbCdefghij\n' + slice.ja[CUSTOM_RITUAL_SHARE_SITE_BACKLINK_KEY]),
    { ok: true, shareId: 'AbCdefghij' }
  );
  // Previously accepted and rejected inputs keep their behaviour.
  assert.deepEqual(parseCustomRitualShareInput(SHARE_URL), { ok: true, shareId: 'AbCdefghij' });
  assert.equal(parseCustomRitualShareInput('nope\nstill nope').ok, false);
  assert.equal(parseCustomRitualShareInput('More about Samatia: https://twinsology.com').ok, false);
});

test('library panel copies the share text with the backlink line', () => {
  assert.match(panelSrc, /buildCustomRitualShareClipboardText/);
  assert.match(panelSrc, /t\('CUSTOM_RITUALS_SHARE_SITE_BACKLINK'\)/);
  assert.match(panelSrc, /clipboard\.writeText\(text\)/);
  assert.doesNotMatch(panelSrc, /clipboard\.writeText\(url\)/);
  assert.doesNotMatch(panelSrc, /\.dmg/i);
});

test('share preview card renders the backlink line only with a loaded shared practice', () => {
  assert.match(previewSrc, /custom-rituals-share-preview-site-backlink/);
  assert.match(previewSrc, /this\.siteBacklinkEl\.textContent = t\('CUSTOM_RITUALS_SHARE_SITE_BACKLINK'\)/);
  assert.match(
    previewSrc,
    /_renderPayload\(\) \{\s*this\.siteBacklinkEl\.textContent = t\('CUSTOM_RITUALS_SHARE_SITE_BACKLINK'\);\s*this\.siteBacklinkEl\.hidden = false;/
  );
  assert.match(previewSrc, /this\.warningsEl,\s*this\.siteBacklinkEl,\s*this\.actionsEl/);
  assert.match(previewSrc, /showPasteForm\(\) \{[\s\S]*?this\.siteBacklinkEl\.hidden = true;/);
  assert.doesNotMatch(previewSrc, /\.dmg/i);
});
