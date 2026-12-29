/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as tokens from './buttonStyles.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), 'utf8');
const src = read('CustomRitualsLibraryPanelUI.js');
const P = '.custom-rituals-library-panel';
const marker = 'style.textContent = ' + String.fromCharCode(96);
const cssStart = src.indexOf(marker, src.indexOf('  _injectStyles()')) + marker.length;
const cssEnd = src.indexOf(String.fromCharCode(96) + ';', cssStart);

let resolved = src.slice(cssStart, cssEnd).replace(/\/\*[\s\S]*?\*\//g, '');
for (const [key, value] of Object.entries(tokens)) {
  resolved = resolved.split('$' + '{' + key + '}').join(value);
}

function splitSelectors(text) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += ch;
  }
  parts.push(current);
  return parts;
}

const rules = [...resolved.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => {
  const selectors = splitSelectors(m[1]).map((s) => s.trim().replace(/\s+/g, ' '));
  const decls = {};
  for (const d of m[2].split(';')) {
    const i = d.indexOf(':');
    if (i > 0) decls[d.slice(0, i).trim()] = d.slice(i + 1).trim();
  }
  return { selectors, decls };
});

function exact(selector) {
  const found = rules.filter((r) => r.selectors.includes(selector));
  assert.ok(found.length > 0, 'missing CSS rule ' + selector);
  return Object.assign({}, ...found.map((r) => r.decls));
}

function px(value) {
  assert.match(String(value), /^\d+px$/);
  return parseInt(value, 10);
}

test('My Practices keeps a separate scroll viewport between fixed header and Close footer', () => {
  assert.ok(src.includes('this.root.append(this.headerEl, this.bodyEl, this.footerEl);'));
  assert.ok(src.includes('this.bodyEl.append(this.listView, this.editorView, this.previewHost);'));
  assert.match(src, /this\.headerEl\.append\([\s\S]*?this\.titleEl,[\s\S]*?this\.unlockBtn\s*\);/);
  assert.match(src, /this\.listView\.append\([\s\S]*?this\.templatesSectionEl,[\s\S]*?\);/);
  assert.ok(src.includes('this.footerEl.append(this.closeBtn);'));

  const header = exact(P + '__header');
  const body = exact(P + '__body');
  const footer = exact(P + '__footer');
  assert.equal(header['flex-shrink'], '0');
  assert.equal(footer['flex-shrink'], '0');
  assert.equal(header['border-bottom'], '1px solid rgba(180, 152, 108, 0.24)');
  assert.equal(footer['border-top'], '1px solid rgba(180, 152, 108, 0.24)');
  assert.ok(px(header['padding-bottom']) >= 12);
  assert.ok(px(footer['padding-top']) >= 12);
  assert.equal(body.flex, '1 1 auto');
  assert.equal(body['min-height'], '0');
  assert.equal(body['overflow-y'], 'auto');
  for (const area of [header, body, footer]) {
    assert.doesNotMatch(area.position || '', /absolute|fixed|sticky/);
  }
});

test('My Practices scroll well has warm framing, padding and soft scrolling edges', () => {
  const body = exact(P + '__body');
  assert.equal(body['box-sizing'], 'border-box');
  assert.ok(px(body['padding-top']) >= 16);
  assert.ok(px(body['padding-bottom']) >= 16);
  assert.ok(px(body['padding-left']) >= 8);
  assert.ok(px(body['padding-right']) >= 8);
  assert.equal(body['scroll-padding-block'], '16px');
  assert.ok(body.border.startsWith('1px solid rgba(180, 152, 108, '));
  assert.equal(body['border-radius'], '12px');
  assert.equal(body.background, 'rgba(255, 252, 245, 0.24)');
  assert.ok(body['box-shadow'].startsWith('inset'));
  assert.ok(body['mask-image'].startsWith('linear-gradient(to bottom, transparent 0,'));
  assert.ok(body['mask-image'].endsWith('transparent 100%)'));
  assert.equal(body['-webkit-mask-image'], body['mask-image']);
  assert.equal(exact(P + '__body > *')['flex-shrink'], '0');
  assert.equal(exact(P + '__body > *')['min-width'], '0');
});

test('My Practices wraps localized text without Japanese arbitrary breaks', () => {
  for (const selector of [
    ':lang(ja) ' + P + ' :is(p, li, button)',
    P + ':lang(ja) :is(p, li, button)',
    P + ':lang(ja) ' + P + '__scene-item'
  ]) {
    const rule = exact(selector);
    assert.equal(rule['word-break'], 'auto-phrase');
    assert.equal(rule['overflow-wrap'], 'break-word');
    assert.equal(rule['line-break'], 'strict');
  }
  for (const r of rules) {
    if (r.selectors.some((s) => s.includes(':lang(ja)') && !s.includes(':not(:lang(ja))'))) {
      assert.notEqual(r.decls['overflow-wrap'], 'anywhere', r.selectors.join(', '));
    }
  }
  assert.equal(exact(P + '__body:not(:lang(ja)) :is(p, li, button)')['overflow-wrap'], 'break-word');
  assert.equal(exact(P + ' button')['max-width'], '100%');
});

const primary = [P + '__primary-btn'];
const secondary = [
  P + '__secondary-btn',
  P + '__close',
  P + '__list-btn',
  P + '__icon-btn',
  P + '__danger-btn',
  '.voice-input-chrome__speak',
  '.voice-input-chrome__stop'
];
const notice = '#free-user-paid-feature-notice .free-user-paid-feature-notice__link';

test('every My Practices button type uses shared primary or secondary button tokens', () => {
  assert.ok(src.includes("from './buttonStyles.js'"));
  for (const selector of primary.map((c) => P + ' ' + c).concat([
    P + ' [data-testid="custom-rituals-library-new"]',
    P + ' ' + P + '__scene-start'
  ])) {
    const rule = exact(selector);
    assert.equal(rule.background, tokens.PRIMARY_BTN_BG, selector);
    assert.equal(rule.color, tokens.PRIMARY_BTN_TEXT, selector);
    assert.equal(rule['border-color'], tokens.PRIMARY_BTN_BORDER, selector);
    assert.equal(exact(selector + ':hover').background, tokens.PRIMARY_BTN_BG_HOVER, selector);
  }
  for (const c of secondary) {
    const selector = P + ' ' + c;
    const rule = exact(selector);
    assert.equal(rule.background, tokens.SECONDARY_BTN_BG, selector);
    assert.equal(rule.color, tokens.SECONDARY_BTN_TEXT, selector);
    assert.equal(rule['border-color'], tokens.SECONDARY_BTN_BORDER, selector);
    assert.equal(rule['backdrop-filter'], 'blur(8px)', selector);
    assert.equal(exact(selector + ':hover:not(:disabled)').background, tokens.SECONDARY_BTN_BG_HOVER, selector);
  }
  const link = exact(P + ' ' + notice);
  assert.equal(link.background, tokens.SECONDARY_BTN_BG);
  assert.equal(link.color, tokens.SECONDARY_BTN_TEXT);
  assert.equal(link.border, '1px solid ' + tokens.SECONDARY_BTN_BORDER);
  assert.equal(exact(P + ' ' + notice + ':hover').background, tokens.SECONDARY_BTN_BG_HOVER);
  assert.equal(exact(P + '__close')['align-self'], 'flex-end');
});

test('all buttons created by My Practices and its embedded views have audited styles', () => {
  const files = [
    'CustomRitualsLibraryPanelUI.js',
    'customRitualSharePreviewUI.js',
    'customRitualsLibraryPlaybackEntry.js',
    'VoiceInputChrome.js',
    'freeUserPaidFeatureNotice.js'
  ];
  const known = new Set([...primary, ...secondary, '.free-user-paid-feature-notice__link']);
  const counts = {};
  for (const file of files) {
    const source = read(file);
    const creation = /([\w.]+)\s*=\s*document\.createElement\(\s*(?:'button'|canEdit \? 'button' : 'div')\s*\)/g;
    let count = 0;
    for (const m of source.matchAll(creation)) {
      count++;
      const rest = source.slice(m.index + m[0].length, m.index + m[0].length + 400);
      const assignment = rest.match(/([\w.]+)\.className\s*=\s*([^;]+);/);
      assert.ok(assignment, file + ': button without className ' + m[1]);
      assert.equal(assignment[1], m[1], file);
      const classes = [...assignment[2].matchAll(/'([^']+)'/g)].flatMap((x) => x[1].split(/\s+/));
      assert.ok(classes.some((c) => known.has('.' + c)), file + ': unaudited button ' + m[1] + ' ' + classes.join(' '));
    }
    counts[file] = count;
  }
  assert.deepEqual(counts, {
    'CustomRitualsLibraryPanelUI.js': 31,
    'customRitualSharePreviewUI.js': 4,
    'customRitualsLibraryPlaybackEntry.js': 2,
    'VoiceInputChrome.js': 2,
    'freeUserPaidFeatureNotice.js': 1
  });

  for (const name of ['unlockBtn', 'newBtn', 'saveBtn', 'copyShareBtn']) {
    assert.ok(src.includes("this." + name + ".className = 'custom-rituals-library-panel__primary-btn'"), name);
  }
});

test('My Practices button backgrounds are limited to shared warm button tokens', () => {
  const allowedPrimary = new Set([tokens.PRIMARY_BTN_BG, tokens.PRIMARY_BTN_BG_HOVER]);
  const allowedSecondary = new Set([tokens.SECONDARY_BTN_BG, tokens.SECONDARY_BTN_BG_HOVER]);
  let checked = 0;
  for (const r of rules) {
    const background = r.decls.background ?? r.decls['background-color'];
    if (background === undefined) continue;
    for (const selector of r.selectors) {
      const isPrimary = /__primary-btn|__scene-start|custom-rituals-library-new/.test(selector);
      const isSecondary = /__secondary-btn|__close|__list-btn|__icon-btn|__danger-btn|__step-remove|voice-input-chrome__(speak|stop)|free-user-paid-feature-notice__link|\bbutton\b/.test(selector);
      if (!isPrimary && !isSecondary) continue;
      checked++;
      if (isPrimary) assert.ok(allowedPrimary.has(background), selector + ': ' + background);
      else assert.ok(allowedSecondary.has(background), selector + ': ' + background);
      assert.doesNotMatch(background, /#2c1f14|#000|black|mint|#/i, selector);
    }
  }
  assert.ok(checked >= 20);
  assert.doesNotMatch(src, /\.style\.(?:background|backgroundColor)\s*=/);
});
