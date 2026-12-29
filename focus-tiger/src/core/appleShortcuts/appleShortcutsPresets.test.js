/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import { parsePracticeDeepLink, APPLE_SHORTCUTS_DEEP_LINKS } from '../practiceDeepLinkParse.js';
import {
  buildAppleShortcutUrl,
  formatAppleShortcutCopyText,
  getAppleShortcutsPresets,
  normalizeAppleShortcutsPresetLocale,
  validateAppleShortcutUrl
} from './appleShortcutsPresets.js';

const here = dirname(fileURLToPath(import.meta.url));
const moduleSource = readFileSync(join(here, 'appleShortcutsPresets.js'), 'utf8');
const slice = JSON.parse(
  readFileSync(join(here, '../../locales/slices/apple-shortcuts-presets.json'), 'utf8')
);

const RELIGIOUS_RE =
  /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|sutras?|mantras?|monks?|monaster\w*|karma|nirvana|enlighten\w*|dharma|koans?|chan|tao|taoism|taoist|dao|zazen|samatha|satori|sangha|shrines?|prayers?|pray|bless\w*|worship\w*|bodhi\w*|badge)\b/i;

describe('T149-K2 presets', () => {
  it('returns frozen presets whose URLs pass the strict validator and the T149-K1 parser', () => {
    for (const locale of ['en', 'ja', 'zh']) {
      const presets = getAppleShortcutsPresets({ locale });
      assert.equal(presets.length, 5);
      assert.ok(Object.isFrozen(presets));
      for (const p of presets) {
        assert.ok(Object.isFrozen(p));
        const strict = validateAppleShortcutUrl(p.url);
        assert.equal(strict.ok, true, p.url);
        assert.equal(strict.route, p.route);
        assert.ok(parsePracticeDeepLink(p.url), 'T149-K1 parser accepts ' + p.url);
        for (const field of ['title', 'description', 'copySummary']) {
          assert.ok(p[field].length > 0, locale + ' ' + p.id + ' ' + field);
        }
        assert.ok(p.copySummary.includes(p.url));
        assert.equal(p.locale, locale);
      }
    }
  });

  it('maps each preset to an allowlisted T149-K1 route', () => {
    const byId = Object.fromEntries(getAppleShortcutsPresets().map((p) => [p.id, p.url]));
    assert.equal(byId['morning-sit-5'], 'samatia://practice?start=sit&minutes=5');
    assert.equal(byId['deep-work-breathing-1'], 'samatia://practice?start=breathing&minutes=1');
    assert.equal(byId['evening-grounding'], 'samatia://practice?start=grounding');
    assert.equal(byId['evening-unwind'], 'samatia://practice?start=ritual&id=evening-unwind');
    assert.equal(byId['morning-arrival'], 'samatia://practice?start=ritual&id=morning-arrival');
    for (const link of APPLE_SHORTCUTS_DEEP_LINKS) {
      assert.equal(validateAppleShortcutUrl(link.url).ok, true, link.url);
    }
  });

  it('normalizes locales and falls back to English', () => {
    assert.equal(normalizeAppleShortcutsPresetLocale('ja-JP'), 'ja');
    assert.equal(normalizeAppleShortcutsPresetLocale('zh_CN'), 'zh');
    assert.equal(normalizeAppleShortcutsPresetLocale('fr'), 'en');
    assert.equal(normalizeAppleShortcutsPresetLocale(undefined), 'en');
    assert.equal(getAppleShortcutsPresets('ja')[0].locale, 'ja');
    assert.equal(getAppleShortcutsPresets({ locale: 42 })[0].locale, 'en');
  });
});

describe('T149-K2 buildAppleShortcutUrl', () => {
  it('builds valid sit, breathing, grounding and ritual links', () => {
    assert.equal(buildAppleShortcutUrl({ start: 'sit', minutes: 5 }).url, 'samatia://practice?start=sit&minutes=5');
    assert.equal(buildAppleShortcutUrl({ start: 'breathing' }).url, 'samatia://practice?start=breathing');
    assert.equal(buildAppleShortcutUrl({ start: 'breathing', minutes: 1 }).ok, true);
    assert.equal(buildAppleShortcutUrl({ start: 'grounding' }).ok, true);
    assert.equal(buildAppleShortcutUrl({ start: 'confide' }).ok, true);
    assert.equal(buildAppleShortcutUrl({ start: 'ritual', id: 'evening-unwind' }).ok, true);
    assert.equal(buildAppleShortcutUrl({ start: 'ritual', ritualId: 'morning-arrival' }).ok, true);
    const custom = buildAppleShortcutUrl({ start: 'ritual', id: 'crt_0123456789abcdef0123' });
    assert.equal(custom.ok, true);
    assert.equal(custom.isCustomRitual, true);
    assert.equal(buildAppleShortcutUrl({ start: 'micro', minutes: 3 }).url, 'samatia://practice?start=micro&min=3');
    assert.equal(buildAppleShortcutUrl({ start: 'breath', minutes: 1 }).ok, true);
    assert.equal(buildAppleShortcutUrl('morning-sit-5').url, 'samatia://practice?start=sit&minutes=5');
    assert.equal(buildAppleShortcutUrl({ preset: 'evening-grounding' }).ok, true);
    assert.equal(buildAppleShortcutUrl({ start: 'sit', minutes: 10, host: 'app' }).url, 'samatia://app?start=sit&minutes=10');
  });

  it('falls back gently on invalid params', () => {
    const bad = [
      undefined,
      null,
      7,
      [],
      {},
      { start: 'wisdom' },
      { start: 'quiet-wisdom' },
      { start: 'sit' },
      { start: 'sit', minutes: 0 },
      { start: 'sit', minutes: -5 },
      { start: 'sit', minutes: 121 },
      { start: 'sit', minutes: 2.5 },
      { start: 'sit', minutes: '5' },
      { start: 'sit', minutes: 1e9 },
      { start: 'breathing', minutes: 999 },
      { start: 'breath', minutes: 3 },
      { start: 'micro', minutes: 7 },
      { start: 'ritual' },
      { start: 'ritual', id: '../etc' },
      { start: 'ritual', id: '__proto__' },
      { start: 'ritual', id: 'a b' },
      { start: 'ritual', id: 'x'.repeat(129) },
      { start: 'ritual', id: 'crt_%2e%2e' },
      { start: 'grounding', minutes: 3 },
      { start: 'sit', minutes: 5, id: 'x' },
      { start: 'sit\n', minutes: 5 },
      { start: 'sit', minutes: 5, host: 'evil' },
      { start: 'sit', minutes: 5, host: 'focus' },
      'nope',
      'https://example.com'
    ];
    for (const spec of bad) {
      const out = buildAppleShortcutUrl(spec);
      assert.equal(out.ok, false, JSON.stringify(spec));
      assert.equal(typeof out.reason, 'string');
    }
  });
});

describe('T149-K2 validateAppleShortcutUrl', () => {
  it('accepts allowlisted links including legacy and custom ritual forms', () => {
    for (const url of [
      'samatia://practice?start=sit&minutes=1',
      'samatia://practice?start=sit&minutes=120',
      'samatia://practice?start=sit&min=20',
      'samatia://practice/?start=breathing',
      'samatia://practice?start=breath&min=1',
      'samatia://practice?start=micro&min=5',
      'samatia://practice?start=ritual&id=crt_starter_morning',
      'samatia://app?start=confide'
    ]) {
      assert.equal(validateAppleShortcutUrl(url).ok, true, url);
      assert.ok(parsePracticeDeepLink(url), url);
    }
  });

  it('rejects unsafe or unallowlisted input without throwing', () => {
    const bad = [
      'https://practice?start=grounding',
      'javascript:alert(1)',
      'focus-tiger://practice?start=grounding',
      'samatia://evil?start=grounding',
      'samatia://focus?mode=work',
      'samatia://wisdom?start=grounding',
      'samatia://user@practice?start=grounding',
      'samatia://practice/extra?start=grounding',
      'samatia://practice?start=wisdom',
      'samatia://practice?start=grounding#x',
      'samatia://practice?start=grounding\n',
      'samatia://practice?start=ground\u0000ing',
      ' samatia://practice?start=grounding',
      'samatia://practice?start=sit&minutes=-1',
      'samatia://practice?start=sit&minutes=0',
      'samatia://practice?start=sit&minutes=121',
      'samatia://practice?start=sit&minutes=99999999',
      'samatia://practice?start=sit&minutes=1e2',
      'samatia://practice?start=sit',
      'samatia://practice?start=sit&minutes=5&minutes=6',
      'samatia://practice?start=sit&minutes=5&redirect=https://evil',
      'samatia://practice?start=grounding&start=confide',
      'samatia://practice?start=%67rounding',
      'samatia://practice?start=ritual&id=%2e%2e',
      'samatia://practice?start=ritual&id=constructor',
      'samatia://practice?start=ritual&id=<script>',
      'samatia://practice?start=ritual&id=morning-arrival&id=evening-unwind',
      'samatia://practice?start=grounding&',
      'samatia://practice?' + 'a'.repeat(3000),
      'samatia://practice?start=sit&minutes=5"><img src=x onerror=alert(1)>',
      '',
      null,
      undefined,
      12,
      {}
    ];
    for (const url of bad) {
      const out = validateAppleShortcutUrl(url);
      assert.equal(out.ok, false, String(url));
      assert.equal(typeof out.reason, 'string');
    }
  });
});

describe('T149-K2 copy text', () => {
  it('formats localized copy text for presets and raw URLs', () => {
    for (const locale of ['en', 'ja', 'zh']) {
      const preset = getAppleShortcutsPresets({ locale })[0];
      const out = formatAppleShortcutCopyText(preset, { locale });
      assert.ok(out.startsWith(preset.copySummary), locale);
      assert.ok(out.includes(slice[locale].APPLE_SHORTCUTS_PRESET_COPY_SETUP_NOTE), locale);
      assert.equal(formatAppleShortcutCopyText(preset), out);
      const byId = formatAppleShortcutCopyText('evening-unwind', locale);
      assert.ok(byId.includes('samatia://practice?start=ritual&id=evening-unwind'));
      const raw = formatAppleShortcutCopyText('samatia://practice?start=confide', { locale });
      assert.ok(raw.startsWith('samatia://practice?start=confide'));
    }
    const en = formatAppleShortcutCopyText('morning-sit-5', 'en');
    const ja = formatAppleShortcutCopyText('morning-sit-5', 'ja');
    assert.notEqual(en, ja);
  });

  it('returns a gentle fallback for invalid input', () => {
    for (const locale of ['en', 'ja', 'zh']) {
      const fallback = slice[locale].APPLE_SHORTCUTS_PRESET_COPY_FALLBACK;
      for (const input of ['https://evil', 'javascript:alert(1)', null, {}, 'samatia://wisdom']) {
        assert.equal(formatAppleShortcutCopyText(input, { locale }), fallback);
      }
    }
  });
});

describe('T149-K2 slice and boundaries', () => {
  it('keeps EN/JA/ZH key parity and the APPLE_SHORTCUTS_PRESET_ prefix', () => {
    const en = Object.keys(slice.en).sort();
    assert.deepEqual(Object.keys(slice.ja).sort(), en);
    assert.deepEqual(Object.keys(slice.zh).sort(), en);
    assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
    for (const k of en) assert.ok(k.startsWith('APPLE_SHORTCUTS_PRESET_'), k);
    for (const locale of ['ja', 'zh']) {
      for (const k of en) {
        assert.notEqual(slice[locale][k], slice.en[k], locale + ' ' + k);
        assert.ok(/[\u3040-\u30ff\u4e00-\u9fff]/.test(slice[locale][k]), locale + ' ' + k);
      }
    }
  });

  it('keeps English copy free of religious words and Badge', () => {
    for (const v of Object.values(slice.en)) assert.doesNotMatch(v, RELIGIOUS_RE, v);
    for (const p of getAppleShortcutsPresets('en')) {
      assert.doesNotMatch(p.title + ' ' + p.description, RELIGIOUS_RE);
    }
  });

  it('does not import UI, touch storage, network, or timers', () => {
    assert.doesNotMatch(moduleSource, /from\s+['"][^'"]*\/ui\//);
    assert.doesNotMatch(moduleSource, /localStorage|sessionStorage|fetch\(|setInterval|setTimeout/);
  });
});
