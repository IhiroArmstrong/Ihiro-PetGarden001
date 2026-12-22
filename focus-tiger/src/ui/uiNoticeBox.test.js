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
  formatUserFriendlyError,
  isTechnicalErrorText,
  applyNoticeBoxState,
  ensureNoticeA11y,
  NOTICE_ERROR_COPY
} from './uiNoticeBox.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');

function fakeEl(text = '') {
  const classes = new Set();
  const attrs = new Map();
  return {
    textContent: text,
    hidden: false,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => attrs.set(k, v),
    hasAttribute: (k) => attrs.has(k),
    getAttribute: (k) => attrs.get(k) ?? null,
    attrs
  };
}

test('technical network / HTTP / raw JS errors are translated (en)', () => {
  assert.equal(formatUserFriendlyError(new TypeError('Failed to fetch'), { lang: 'en' }), NOTICE_ERROR_COPY.network.en);
  assert.equal(formatUserFriendlyError('NetworkError when attempting to fetch resource.', { lang: 'en' }), NOTICE_ERROR_COPY.network.en);
  assert.equal(formatUserFriendlyError('connect ECONNREFUSED 127.0.0.1:8787', { lang: 'en' }), NOTICE_ERROR_COPY.network.en);
  assert.equal(formatUserFriendlyError({ status: 503 }, { lang: 'en' }), NOTICE_ERROR_COPY.network.en);
  assert.equal(formatUserFriendlyError(new DOMException('aborted', 'AbortError'), { lang: 'en' }), NOTICE_ERROR_COPY.timeout.en);
  assert.equal(formatUserFriendlyError(new SyntaxError('Unexpected token < in JSON'), { lang: 'en' }), NOTICE_ERROR_COPY.generic.en);
  assert.equal(formatUserFriendlyError('cloud_api_unconfigured', { lang: 'en' }), NOTICE_ERROR_COPY.generic.en);
  assert.equal(formatUserFriendlyError('HTTP 500 Internal Server Error', { lang: 'en' }), NOTICE_ERROR_COPY.network.en);
});

test('desktop voice helper English errors are translated, diagnostics stripped', () => {
  assert.equal(formatUserFriendlyError('Speech helper crashed (exit 1).', { lang: 'en' }), NOTICE_ERROR_COPY.voice.en);
  assert.equal(formatUserFriendlyError('Speech input failed (unknown).', { lang: 'en' }), NOTICE_ERROR_COPY.voice.en);
  assert.equal(formatUserFriendlyError('Microphone permission was denied.', { lang: 'en' }), NOTICE_ERROR_COPY.permission.en);
  assert.equal(
    formatUserFriendlyError('No speech was heard. Try again or type instead. (buffers=12, peak=1.20e-3, 16000Hz)', { lang: 'ja' }),
    'No speech was heard. Try again or type instead.'
  );
});

test('localized buckets for zh and ja', () => {
  assert.equal(formatUserFriendlyError('Failed to fetch', { lang: 'zh' }), NOTICE_ERROR_COPY.network.zh);
  assert.equal(formatUserFriendlyError('Failed to fetch', { lang: 'ja-JP' }), NOTICE_ERROR_COPY.network.ja);
  assert.equal(formatUserFriendlyError('Speech helper crashed.', { lang: 'ja' }), NOTICE_ERROR_COPY.voice.ja);
});

test('already-friendly product copy is preserved', () => {
  for (const s of [
    'Could not save. Try again.',
    'Voice input didn’t work. Try again or type instead.',
    '聞き取れませんでした。今回はバックアップしません。',
    '请输入有效的邮箱地址。',
    'Enter the 6-digit code: it may have expired.'
  ]) {
    assert.equal(isTechnicalErrorText(s), false, s);
    assert.equal(formatUserFriendlyError(s, { lang: 'en' }), s);
  }
});

test('empty error uses fallback', () => {
  assert.equal(formatUserFriendlyError(null, { fallback: 'Fallback copy' }), 'Fallback copy');
  assert.equal(formatUserFriendlyError(new Error('boom'), { fallback: 'Fallback copy', lang: 'en' }), 'boom');
});

test('applyNoticeBoxState sets classes + alert semantics and hides empty', () => {
  const el = fakeEl();
  applyNoticeBoxState(el, { tone: 'error', message: 'Something failed' });
  assert.equal(el.textContent, 'Something failed');
  assert.equal(el.hidden, false);
  assert.ok(el.classList.contains('samatia-notice-box'));
  assert.ok(el.classList.contains('samatia-notice-error'));
  assert.equal(el.getAttribute('role'), 'alert');
  assert.equal(el.getAttribute('aria-live'), 'polite');

  applyNoticeBoxState(el, { tone: 'success', message: 'Saved' });
  assert.ok(el.classList.contains('samatia-notice-success'));
  assert.ok(!el.classList.contains('samatia-notice-error'));
  assert.equal(el.getAttribute('role'), 'status');

  applyNoticeBoxState(el, { tone: 'none' });
  assert.ok(!el.classList.contains('samatia-notice-box'));

  applyNoticeBoxState(el, { tone: 'error', message: '   ' });
  assert.equal(el.hidden, true);
  assert.equal(el.textContent, '');
  assert.ok(!el.classList.contains('samatia-notice-box'));
});

test('ensureNoticeA11y adds alert semantics only when missing', () => {
  const a = fakeEl();
  const b = fakeEl();
  b.setAttribute('role', 'status');
  const root = { querySelectorAll: () => [a, b] };
  assert.equal(ensureNoticeA11y(root), 1);
  assert.equal(a.getAttribute('role'), 'alert');
  assert.equal(b.getAttribute('role'), 'status');
});

test('CSS token contract: tokens, empty guard, late link in index.html', () => {
  const css = read('../styles/samatia-notice-box.css');
  for (const tok of ['--samatia-notice-error-bg', '--samatia-notice-error-border', '--samatia-notice-error-text', '--samatia-notice-error-radius', '--samatia-notice-error-padding']) {
    assert.match(css, new RegExp(`${tok}:`));
  }
  assert.match(css, /\.samatia-notice-box:empty/);
  assert.match(css, /\.custom-rituals-library-panel__error:not\(\[hidden\]\)/);
  const html = read('../../index.html');
  const main = html.indexOf('/src/main.js');
  const link = html.indexOf('/src/styles/samatia-notice-box.css');
  assert.ok(link > main && main > 0, 'notice css linked after main.js module so it wins over head-injected panel styles');
});

test('voice chrome routes displayed errors through the translation layer', () => {
  for (const f of ['VoiceCommandChrome.js', 'VoiceInputChrome.js']) {
    const src = read(f);
    assert.match(src, /formatUserFriendlyError\(this\._errorMessage/);
    assert.doesNotMatch(src, /this\.errorEl\.textContent = error \? this\._errorMessage : ''/);
  }
});

test('membership + focus circle error states use the unified box', () => {
  assert.match(read('MembershipUnlockUI.js'), /_setStatusLine\(t\('MEMBERSHIP_ERROR_GENERIC'\), 'error'\)/);
  assert.match(read('FocusCircleControlsUI.js'), /tone: \/ERROR\/\.test/);
});

test('ritual share-status error line is covered by the shared error notice box', () => {
  const css = read('../styles/samatia-notice-box.css');
  const sel = ".custom-rituals-library-panel__share-status[data-share-state='error']:not([hidden]):not(:empty)";
  const start = css.indexOf('Panels upgraded purely by selector');
  const ruleStart = css.indexOf(sel, start);
  assert.ok(ruleStart > start, 'share-status error selector is in the shared selector list');
  const open = css.indexOf('{', ruleStart);
  const rule = css.slice(open, css.indexOf('}', open));
  for (const decl of [
    'background: var(--samatia-notice-error-bg);',
    'border: 1px solid var(--samatia-notice-error-border);',
    'border-radius: var(--samatia-notice-error-radius);',
    'padding: var(--samatia-notice-error-padding);',
    'color: var(--samatia-notice-error-text);'
  ]) {
    assert.ok(rule.includes(decl), `shared rule should declare ${decl}`);
  }
  // non-error states (pending / success) are not boxed
  assert.doesNotMatch(css, /\.custom-rituals-library-panel__share-status(?!\[data-share-state='error'\])/);
});
