/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FOCUS_DEEP_LINK_MAX_LENGTH, parseFocusDeepLink } from './focusDeepLinkParse.js';

function assertRejected(cases) {
  for (const item of cases) {
    const result = parseFocusDeepLink(item);
    assert.equal(result.ok, false, 'should reject: ' + JSON.stringify(item));
    assert.deepEqual(Object.keys(result).sort(), ['ok', 'reason']);
    assert.equal(typeof result.reason, 'string');
    assert.ok(result.reason.length > 0);
  }
}

test('accepts exactly the four canonical Focus modes', () => {
  for (const mode of ['work', 'personal', 'dnd', 'off']) {
    const result = parseFocusDeepLink('samatia://focus?mode=' + mode);
    assert.deepEqual(result, { ok: true, mode });
    assert.deepEqual(Object.keys(result).sort(), ['mode', 'ok']);
  }
});

test('rejects unknown modes, case variants, and aliases', () => {
  const modes = [
    'unknown', 'sleep', 'Work', 'WORK', 'Personal', 'DND', 'Off',
    'do-not-disturb', 'none', 'false', '0', 'default', 'focus',
    'work,personal', 'work|personal', 'work=off', '+work', 'wоrk'
  ];
  assertRejected(modes.map((mode) => 'samatia://focus?mode=' + mode));
});

test('reports missing modes', () => {
  assert.deepEqual(parseFocusDeepLink(''), { ok: false, reason: 'invalid_url' });
  for (const input of [
    'samatia://focus', 'samatia://focus?', 'samatia://focus?mode',
    'samatia://focus?mode='
  ]) {
    assert.deepEqual(parseFocusDeepLink(input), { ok: false, reason: 'missing_mode' });
  }
});

test('rejects duplicate modes and every extra query parameter', () => {
  for (const query of [
    'mode=work&mode=off', 'mode=work&mode=work', 'mode&mode=work',
    'mode=work&mode='
  ]) {
    assert.deepEqual(parseFocusDeepLink('samatia://focus?' + query), {
      ok: false,
      reason: 'duplicate_mode'
    });
  }
  assertRejected([
    'samatia://focus?mode=work&source=shortcuts',
    'samatia://focus?source=shortcuts&mode=work',
    'samatia://focus?mode=work&',
    'samatia://focus?&mode=work',
    'samatia://focus?start=work',
    'samatia://focus?Mode=work',
    'samatia://focus?mode[]=work',
    'samatia://focus?mode=work;mode=off',
    'samatia://focus?mode=work?mode=off',
    'samatia://focus?mode=work#fragment',
    'samatia://focus#?mode=work'
  ]);
});

test('rejects single, double, and delimiter encoding bypasses', () => {
  const inputs = [
    'samatia://focus?mode=%77ork',
    'samatia://focus?mode=%2577ork',
    'samatia://focus?mode%3Dwork',
    'samatia://focus?%6dode=work',
    'samatia://focus?%256dode=work',
    'samatia://focus?mode=work%26mode%3Doff',
    'samatia://focus?mode=work%2526mode%253Doff',
    'samatia://focus?mode=work&mode%3Doff',
    'samatia://focus?mode=%5F%5Fproto%5F%5F',
    'samatia://focus?mode=work%00',
    'samatia://focus?mode=work%0A',
    'samatia://focus?mode=work%',
    'samatia://focus?mode=%ZZ',
    'samatia://f%6fcus?mode=work',
    'samatia%3A%2F%2Ffocus?mode=work'
  ];
  assertRejected(inputs);
  for (const input of inputs) {
    assert.deepEqual(parseFocusDeepLink(input), { ok: false, reason: 'encoded_input' });
  }
});

test('rejects other schemes, hosts, and extra paths', () => {
  for (const scheme of ['focus-tiger', 'https', 'http', 'file', 'SAMATIA']) {
    assert.deepEqual(parseFocusDeepLink(scheme + '://focus?mode=work'), {
      ok: false,
      reason: 'unsupported_scheme'
    });
  }
  assertRejected([
    'javascript:alert(1)',
    'javascript://focus?mode=work',
    'data:text/plain,samatia://focus?mode=work',
    'samatia:focus?mode=work',
    'samatia:/focus?mode=work',
    'samatia:////focus?mode=work',
    'samatia:/\\/focus?mode=work',
    'samatia://focus\\?mode=work',
    'samatia://practice?mode=work',
    'samatia://app?mode=work',
    'samatia://Focus?mode=work',
    'samatia://focus.example.com?mode=work',
    'samatia://focus.?mode=work',
    'samatia://focus:80?mode=work',
    'samatia://focus:?mode=work',
    '//focus?mode=work',
    '?mode=work',
    'mode=work'
  ]);
  for (const path of ['/', '/extra', '/extra/', '//', '/..', '/./']) {
    assert.deepEqual(parseFocusDeepLink('samatia://focus' + path + '?mode=work'), {
      ok: false,
      reason: 'unsupported_path'
    });
  }
});

test('rejects prototype and constructor names in values and query keys', () => {
  for (const name of ['__proto__', 'constructor', 'prototype']) {
    for (const query of [
      'mode=' + name,
      name + '=work',
      name,
      'mode=work&' + name + '=polluted',
      name + '[polluted]=yes&mode=work'
    ]) {
      assertRejected(['samatia://focus?' + query]);
    }
    assert.deepEqual(parseFocusDeepLink('samatia://focus?mode=' + name), {
      ok: false,
      reason: 'reserved_name'
    });
    assert.deepEqual(parseFocusDeepLink('samatia://focus?' + name + '=work'), {
      ok: false,
      reason: 'reserved_name'
    });
  }
  assertRejected(['samatia://focus?mode=toString', 'samatia://focus?mode=hasOwnProperty']);
  assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted'), false);
});

test('rejects credentials and ports', () => {
  for (const authority of ['user@focus', 'user:pass@focus', ':pass@focus', '@focus', 'focus@evil']) {
    assert.deepEqual(parseFocusDeepLink('samatia://' + authority + '?mode=work'), {
      ok: false,
      reason: 'credentials_not_allowed'
    });
  }
});

test('rejects whitespace, control characters, and oversized input', () => {
  const valid = 'samatia://focus?mode=work';
  for (const ch of [' ', '\t', '\n', '\r', '\u00a0', '\u3000', '\u200b', '\ufeff', '\u2028', '\u2029']) {
    assertRejected([ch + valid, valid + ch, 'samatia://focus?mode=' + ch + 'work']);
  }
  for (let code = 0; code <= 0x9f; code += 1) {
    if (code > 0x1f && code < 0x7f) continue;
    const ch = String.fromCharCode(code);
    assertRejected([valid + ch, 'samatia://fo' + ch + 'cus?mode=work']);
  }
  assert.deepEqual(parseFocusDeepLink(valid + 'a'.repeat(FOCUS_DEEP_LINK_MAX_LENGTH)), {
    ok: false,
    reason: 'input_too_long'
  });
  assertRejected(['samatia://focus?mode=' + 'a'.repeat(FOCUS_DEEP_LINK_MAX_LENGTH - 21)]);
});

test('rejects non-string and executable-looking input without coercing or throwing', () => {
  let coerced = false;
  const hostile = {
    toString() {
      coerced = true;
      throw new Error('must not coerce');
    },
    valueOf() {
      coerced = true;
      throw new Error('must not coerce');
    }
  };
  const proxy = new Proxy({}, {
    get() {
      coerced = true;
      throw new Error('must not inspect');
    }
  });
  for (const input of [
    undefined, null, 0, 1, true, false, Symbol('link'), BigInt(1),
    [], ['samatia://focus?mode=work'], {}, hostile, proxy,
    new String('samatia://focus?mode=work'),
    new URL('samatia://focus?mode=work'),
    () => 'samatia://focus?mode=work'
  ]) {
    let result;
    assert.doesNotThrow(() => {
      result = parseFocusDeepLink(input);
    });
    assert.deepEqual(result, { ok: false, reason: 'invalid_type' });
  }
  assert.equal(coerced, false);
  assertRejected([
    'samatia://focus?mode=<script>alert(1)<\/script>',
    'samatia://focus?mode=$(touch /tmp/example)',
    'samatia://focus?mode=work;alert(1)',
    'javascript:globalThis.executed=true'
  ]);
  assert.equal(globalThis.executed, undefined);
});

test('parser is a standalone core module without storage or window access', () => {
  const source = readFileSync(new URL('./focusDeepLinkParse.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /^\s*import\s/m);
  const forbidden = ['local' + 'Storage', 'session' + 'Storage', 'window', 'document', 'navigator', 'fetch', 'eval', 'Function', 'require'];
  for (const name of forbidden) {
    assert.equal(new RegExp('\\b' + name + '\\b').test(source), false, name);
  }
});
