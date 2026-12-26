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
  FOCUS_CIRCLE_INVITE_SITE_URL,
  formatFocusCircleInviteCopy,
  parseFocusCircleInviteCode
} from '../core/focusCircleInviteCopy.js';

const here = dirname(fileURLToPath(import.meta.url));
const controlsSrc = readFileSync(join(here, 'FocusCircleControlsUI.js'), 'utf8');
const panelSrc = readFileSync(join(here, 'FocusCirclePanelUI.js'), 'utf8');

const CODE = 'ABC234';

test('invite copy is warm, labeled, and includes the site URL in EN / JA / ZH', () => {
  assert.equal(FOCUS_CIRCLE_INVITE_SITE_URL, 'https://twinsology.com');
  const en = formatFocusCircleInviteCopy(CODE, 'en');
  const ja = formatFocusCircleInviteCopy('abc234', 'ja');
  const zh = formatFocusCircleInviteCopy('ABC-234', 'zh');

  for (const text of [en, ja, zh]) {
    assert.match(text, /ABC234/);
    assert.match(text, /https:\/\/twinsology\.com/);
    assert.doesNotMatch(text, /Focus Tiger/);
    assert.match(text, /Samatia/);
  }
  assert.match(en, /Invite code: ABC234/);
  assert.match(ja, /合言葉: ABC234/);
  assert.match(zh, /邀请码：ABC234/);
  assert.equal(formatFocusCircleInviteCopy(CODE, 'fr'), en);
  assert.equal(formatFocusCircleInviteCopy('nope', 'en'), '');
  assert.equal(formatFocusCircleInviteCopy(null, 'en'), '');
});

test('pasting a full EN / JA / ZH invite returns the same 6-char code', () => {
  for (const locale of ['en', 'ja', 'zh']) {
    const text = formatFocusCircleInviteCopy(CODE, locale);
    assert.equal(parseFocusCircleInviteCode(text), CODE);
    assert.equal(parseFocusCircleInviteCode(text.replace(/\n/g, ' ')), CODE);
  }
});

test('plain 6-char codes stay compatible across case, spaces, and dashes', () => {
  assert.equal(parseFocusCircleInviteCode('ABC234'), CODE);
  assert.equal(parseFocusCircleInviteCode('abc234'), CODE);
  assert.equal(parseFocusCircleInviteCode('  abc234  '), CODE);
  assert.equal(parseFocusCircleInviteCode('ABC-234'), CODE);
  assert.equal(parseFocusCircleInviteCode('ab c2 34'), CODE);
  assert.equal(parseFocusCircleInviteCode('ABC23'), null);
  assert.equal(parseFocusCircleInviteCode('ABC2345'), null);
});

test('a URL-only paste does not produce a bogus code', () => {
  assert.equal(parseFocusCircleInviteCode('https://twinsology.com'), null);
  assert.equal(parseFocusCircleInviteCode('https://twinsology.com/'), null);
  assert.equal(parseFocusCircleInviteCode('www.twinsology.com'), null);
  assert.equal(parseFocusCircleInviteCode('twinsology.com'), null);
  assert.equal(parseFocusCircleInviteCode('See https://twinsology.com for Samatia'), null);
});

test('illegal characters and oversized pastes stay safe', () => {
  assert.equal(parseFocusCircleInviteCode('!!!!!!'), null);
  assert.equal(parseFocusCircleInviteCode('ABC23!'), null);
  assert.equal(parseFocusCircleInviteCode(null), null);
  assert.equal(parseFocusCircleInviteCode(123456), null);

  const huge = `${'noise '.repeat(3000)}Invite code: ${CODE} https://twinsology.com`;
  assert.ok(huge.length > 10000);
  const started = Date.now();
  assert.equal(parseFocusCircleInviteCode(huge), null);
  assert.ok(Date.now() - started < 1000);

  const hugeWithCodeFirst = `Invite code: ${CODE}\nhttps://twinsology.com\n${'z'.repeat(12000)}`;
  assert.equal(parseFocusCircleInviteCode(hugeWithCodeFirst), CODE);
});

test('ambiguous prose with two standalone codes is rejected', () => {
  assert.equal(parseFocusCircleInviteCode('Join ABC234 or XYZ789 today'), null);
});

test('copy button writes the invite text and join input parses paste / input / submit', () => {
  assert.match(controlsSrc, /formatFocusCircleInviteCopy\(membership\.code, getLocale\(\)\)/);
  assert.match(controlsSrc, /clipboard\?\.writeText\(inviteText\)/);
  assert.doesNotMatch(
    controlsSrc,
    /_handleCopy\(\)[\s\S]*writeText\(membership\.code\)/
  );
  assert.match(controlsSrc, /this\.joinInput\.maxLength = 6/);
  assert.match(controlsSrc, /addEventListener\('paste'/);
  assert.match(controlsSrc, /_handleJoinPaste/);
  assert.match(controlsSrc, /clipboardData/);
  assert.match(controlsSrc, /getData/);
  assert.match(controlsSrc, /addEventListener\('input'/);
  assert.match(controlsSrc, /_normalizeJoinInput/);
  assert.match(controlsSrc, /parseFocusCircleInviteCode\(rawCode\) \?\? rawCode/);
  assert.match(controlsSrc, /preventDefault/);
  assert.match(panelSrc, /FocusCircleControlsUI/);
});

function makeNode(tag) {
  const listeners = new Map();
  const node = {
    tagName: String(tag).toUpperCase(),
    className: '',
    type: '',
    hidden: false,
    disabled: false,
    value: '',
    maxLength: 0,
    placeholder: '',
    textContent: '',
    children: [],
    dataset: {},
    style: {},
    attrs: {},
    parentNode: null,
    setAttribute(name, value) {
      this.attrs[name] = String(value);
    },
    getAttribute(name) {
      return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null;
    },
    append(...kids) {
      for (const kid of kids) {
        kid.parentNode = this;
        this.children.push(kid);
      }
    },
    appendChild(kid) {
      kid.parentNode = this;
      this.children.push(kid);
      return kid;
    },
    replaceChildren(...kids) {
      this.children = [];
      this.append(...kids);
    },
    remove() {
      if (!this.parentNode) return;
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(type, list.filter((item) => item !== fn));
    },
    dispatch(type, event = {}) {
      for (const fn of listeners.get(type) || []) fn(event);
    },
    querySelectorAll() {
      return [];
    }
  };
  return node;
}

test('controls paste handler extracts a full invite despite maxlength=6', async () => {
  const previous = {
    document: globalThis.document,
    localStorage: globalThis.localStorage,
    addEventListener: globalThis.addEventListener,
    removeEventListener: globalThis.removeEventListener
  };
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
  const head = makeNode('head');
  globalThis.document = {
    createElement: (tag) => makeNode(tag),
    getElementById: () => null,
    head,
    body: makeNode('body')
  };
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};

  try {
    const { FocusCircleControlsUI } = await import('./FocusCircleControlsUI.js');
    const mount = makeNode('div');
    const ui = new FocusCircleControlsUI(mount);
    assert.equal(ui.joinInput.maxLength, 6);

    let prevented = false;
    const invite = formatFocusCircleInviteCopy(CODE, 'ja');
    ui.joinInput.dispatch('paste', {
      clipboardData: { getData: () => invite },
      preventDefault() {
        prevented = true;
      }
    });
    assert.equal(prevented, true);
    assert.equal(ui.joinInput.value, CODE);

    prevented = false;
    ui.joinInput.value = '';
    ui.joinInput.dispatch('paste', {
      clipboardData: { getData: () => 'https://twinsology.com' },
      preventDefault() {
        prevented = true;
      }
    });
    assert.equal(prevented, true);
    assert.equal(ui.joinInput.value, '');

    ui.joinInput.value = 'abc234';
    ui.joinInput.dispatch('input');
    assert.equal(ui.joinInput.value, 'abc234');

    ui.joinInput.value = formatFocusCircleInviteCopy(CODE, 'zh');
    ui.joinInput.dispatch('input');
    assert.equal(ui.joinInput.value, CODE);

    const written = [];
    store.set(
      'focus-tiger.focus-circle.v1',
      JSON.stringify({
        circleId: 'circle-1',
        memberId: 'member-1',
        code: CODE,
        memberCount: 1
      })
    );
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        clipboard: {
          async writeText(text) {
            written.push(text);
          }
        }
      }
    });
    ui.refresh();
    await ui._handleCopy();
    assert.equal(written.length, 1);
    assert.equal(written[0], formatFocusCircleInviteCopy(CODE, 'en'));
    ui.destroy();
  } finally {
    globalThis.document = previous.document;
    globalThis.localStorage = previous.localStorage;
    globalThis.addEventListener = previous.addEventListener;
    globalThis.removeEventListener = previous.removeEventListener;
  }
});
