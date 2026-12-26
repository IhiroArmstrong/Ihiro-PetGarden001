/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Static regression guard (first-pack UX floor):
// 1. src/ui production files never write a raw underlying error
//    (err.message / String(err) / err.stack / raw HTTP status) into user-visible DOM.
// 2. src/ui production files never hardcode harsh red error colors
//    (#ff0000, #f00, #dc2626, #ef4444, #e11d48, color: red, rgb(255, 0, 0) ...).
// 3. The shared translator formatUserFriendlyError turns technical errors into calm copy.
// 4. Voice error lines stay routed through formatUserFriendlyError.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatUserFriendlyError,
  isTechnicalErrorText,
  NOTICE_ERROR_COPY
} from './uiNoticeBox.js';

const here = dirname(fileURLToPath(import.meta.url));

function productionUiFiles() {
  return readdirSync(here)
    .filter((f) => (f.endsWith('.js') || f.endsWith('.mjs')) && !f.endsWith('.test.js'))
    .filter((f) => !f.endsWith('.helper.mjs'))
    .sort();
}

const read = (f) => readFileSync(join(here, f), 'utf8');

/** Statements that put text on screen. */
const RENDER_SINK =
  /(textContent|innerText|innerHTML)\s*=|insertAdjacentHTML\s*\(|\b(showToast|alert)\s*\(|applyNoticeBoxState\s*\(|setAttribute\(\s*['"](title|aria-label)['"]|\b_?(set|show)\w*(Status|Feedback|Notice|Error)\w*\s*\(/;

/** Raw underlying error text. */
const RAW_ERROR =
  /\b(err|error|e|ex|cause)\s*\??\.\s*(message|stack)\b|\bString\(\s*(err|error|e|ex)\s*\)|\b(err|error|e)\.toString\(\)|\$\{\s*(err|error|e)\s*\}|\bHTTP\s*(\$\{|['"]\s*\+)|['"]HTTP\s*['"]?\s*\+\s*\w+\.status\b|\bstatus:\s*\$\{[^}]*\.status\b/;

test('src/ui never renders raw err.message / String(err) / stack / HTTP status to the user', () => {
  const offenders = [];
  for (const file of productionUiFiles()) {
    if (file === 'uiNoticeBox.js') continue; // the translator itself reads err.message
    const lines = read(file).split('\n');
    lines.forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      if (RENDER_SINK.test(line) && RAW_ERROR.test(line)) {
        offenders.push(file + ':' + (i + 1) + ': ' + line.trim());
      }
    });
  }
  assert.deepEqual(offenders, [], 'raw error text rendered:\n' + offenders.join('\n'));
});

test('src/ui catch blocks do not hand the caught error to a status / notice setter', () => {
  const offenders = [];
  const setterCall =
    /\b(_?(set|show)\w*(Status|Feedback|Notice|Error)\w*|applyNoticeBoxState|showToast)\s*\(([^)]*)\)/g;
  for (const file of productionUiFiles()) {
    if (file === 'uiNoticeBox.js') continue;
    const lines = read(file).split('\n');
    lines.forEach((line, i) => {
      const m = line.match(/catch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/);
      if (!m) return;
      const v = m[1];
      const windowText = lines.slice(i, i + 12).join('\n');
      for (const call of windowText.matchAll(setterCall)) {
        const args = call[4];
        const passesRaw =
          new RegExp('(^|[\\s,(])' + v + '\\s*($|[,)])').test(args) ||
          new RegExp('\\b' + v + '\\s*\\??\\.\\s*(message|stack)\\b').test(args);
        if (passesRaw && !/formatUserFriendlyError|StatusKeyForError|ErrorKey|LocaleKey/.test(args)) {
          offenders.push(file + ':' + (i + 1) + ': ' + call[0].trim());
        }
      }
    });
  }
  assert.deepEqual(offenders, [], 'caught error passed raw to UI:\n' + offenders.join('\n'));
});

const HARSH_RED =
  /#(?:ff0000|f00|dc2626|ef4444|e11d48|f43f5e|ff3333|ff4444|cc0000|c00|b91c1c|d32f2f|f44336|e53935)\b|(?:^|[\s;{'"(`])color\s*:\s*(?:red|crimson|darkred|firebrick)\b|rgba?\(\s*255\s*,\s*0\s*,\s*0\s*[,)]/i;

test('src/ui and shared notice styles never hardcode harsh red error colors', () => {
  const offenders = [];
  for (const file of productionUiFiles()) {
    read(file).split('\n').forEach((line, i) => {
      if (HARSH_RED.test(line)) offenders.push(file + ':' + (i + 1) + ': ' + line.trim());
    });
  }
  for (const css of ['samatia-notice-box.css', 'design-tokens.css']) {
    const text = readFileSync(join(here, '..', 'styles', css), 'utf8');
    text.split('\n').forEach((line, i) => {
      if (HARSH_RED.test(line)) offenders.push('styles/' + css + ':' + (i + 1) + ': ' + line.trim());
    });
  }
  assert.deepEqual(offenders, [], 'harsh red found:\n' + offenders.join('\n'));
});

test('unified warm error token stays defined', () => {
  const css = readFileSync(join(here, '..', 'styles', 'samatia-notice-box.css'), 'utf8');
  assert.match(css, /--samatia-notice-error-text:\s*#[0-9a-f]{6};/i);
  assert.match(
    css,
    /\.samatia-notice-box\.samatia-notice-error\s*\{[^}]*color:\s*var\(--samatia-notice-error-text\)/
  );
});

test('formatUserFriendlyError turns technical failures into calm localized copy', () => {
  const technical = [
    new TypeError('Failed to fetch'),
    new Error('HTTP 500 Internal Server Error'),
    'NetworkError when attempting to fetch resource.',
    Object.assign(new Error(''), { status: 503 }),
    new Error('Cannot read properties of undefined (reading "x")'),
    'Error\n    at foo (bar.js:1:1)'
  ];
  const calm = new Set(Object.values(NOTICE_ERROR_COPY).flatMap((b) => Object.values(b)));
  for (const lang of ['en', 'zh', 'ja']) {
    for (const err of technical) {
      const out = formatUserFriendlyError(err, { lang });
      assert.ok(calm.has(out), lang + ': ' + String(err?.message ?? err) + ' -> ' + out);
      assert.doesNotMatch(out, /HTTP|\b[45]\d\d\b|fetch|TypeError|\bat \w+/i);
    }
  }
  assert.equal(isTechnicalErrorText('Failed to fetch'), true);
  const friendly = 'Please add an email first.';
  assert.equal(formatUserFriendlyError(friendly, { lang: 'en' }), friendly);
});

test('voice error lines render through formatUserFriendlyError', () => {
  for (const file of ['VoiceInputChrome.js', 'VoiceCommandChrome.js']) {
    const src = read(file);
    assert.match(
      src,
      /this\.errorEl\.textContent = error \? formatUserFriendlyError\(this\._errorMessage/,
      file
    );
  }
});
