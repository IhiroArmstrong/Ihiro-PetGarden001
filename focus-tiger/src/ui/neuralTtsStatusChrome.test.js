/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Kokoro-82M neural TTS · Slice 2g: Soundscape voice block status chrome. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  NEURAL_TTS_STATUS_CHROME_ATTRIBUTION,
  NEURAL_TTS_STATUS_CHROME_COPY,
  formatNeuralTtsAttribution,
  mountNeuralTtsStatusChrome,
  normalizeNeuralTtsStatusForChrome,
  readDefaultNeuralTtsStatus,
  resolveNeuralTtsStatusCopy
} from './neuralTtsStatusChrome.js';

const here = dirname(fileURLToPath(import.meta.url));

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.className = '';
    this._text = '';
    this._hidden = false;
  }
  get hidden() {
    return this._hidden;
  }
  set hidden(v) {
    this._hidden = Boolean(v);
  }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this._text = String(v);
    this.children = [];
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  appendChild(n) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
    this.children.push(n);
    return n;
  }
  append(...ns) {
    ns.forEach((n) => this.appendChild(n));
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
  byTestId(id) {
    return [...this.descendants()].find((n) => n.dataset.testid === id) ?? null;
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.ownerDocument = this;
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
}

function makeContainer() {
  const doc = new FakeDocument();
  const prev = globalThis.document;
  globalThis.document = doc;
  const container = doc.createElement('div');
  return {
    doc,
    container,
    restore() {
      if (prev === undefined) delete globalThis.document;
      else globalThis.document = prev;
    }
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

const RELIGIOUS = /\b(zen|buddha|buddhist|temple|shrine|prayer|pray|sacred|spiritual|monk|dharma|sangha|sutra|karma|enlighten(?:ed|ment)?|meditat\w*)\b/i;
const TECHNICAL = /(error|exception|stack|traceback|failed|failure|\bat\s+\w+\s*\()/i;

test('normalize accepts only the three gentle states and fills defaults', () => {
  assert.equal(normalizeNeuralTtsStatusForChrome(null), null);
  assert.equal(normalizeNeuralTtsStatusForChrome(undefined), null);
  assert.equal(normalizeNeuralTtsStatusForChrome('ready'), null);
  assert.equal(normalizeNeuralTtsStatusForChrome({ state: 'weird' }), null);
  assert.deepEqual(normalizeNeuralTtsStatusForChrome({ state: 'ready' }), {
    state: 'ready',
    engine: 'Kokoro-82M',
    license: 'Apache-2.0'
  });
  assert.equal(formatNeuralTtsAttribution({ engine: 'kokoro-82m', license: 'Apache-2.0' }), 'Kokoro-82M · Apache-2.0');
  assert.equal(formatNeuralTtsAttribution(null), NEURAL_TTS_STATUS_CHROME_ATTRIBUTION);
  assert.equal(
    formatNeuralTtsAttribution({ engine: 'Error: boom\n at foo', license: 'Apache-2.0' }),
    'Kokoro-82M · Apache-2.0'
  );
});

test('copy exists for ready / preparing / offline in EN, ZH, JA; EN has no religious words', () => {
  for (const lang of ['en', 'zh', 'ja']) {
    for (const state of ['ready', 'preparing', 'offline']) {
      const copy = resolveNeuralTtsStatusCopy(state, lang);
      assert.ok(copy && copy.trim().length > 0, `${lang} ${state}`);
      assert.equal(copy, NEURAL_TTS_STATUS_CHROME_COPY[lang][state]);
    }
  }
  for (const state of ['ready', 'preparing', 'offline']) {
    assert.doesNotMatch(NEURAL_TTS_STATUS_CHROME_COPY.en[state], RELIGIOUS);
    assert.doesNotMatch(NEURAL_TTS_STATUS_CHROME_COPY.en[state], TECHNICAL);
  }
  assert.equal(resolveNeuralTtsStatusCopy('ready', 'ja-JP'), NEURAL_TTS_STATUS_CHROME_COPY.ja.ready);
  assert.equal(resolveNeuralTtsStatusCopy('offline', 'zh-CN'), NEURAL_TTS_STATUS_CHROME_COPY.zh.offline);
  assert.equal(resolveNeuralTtsStatusCopy('unknown', 'en'), '');
});

test('no bridge keeps the chrome fully hidden without throwing', async () => {
  const env = makeContainer();
  const prevShell = globalThis.desktopShell;
  delete globalThis.desktopShell;
  try {
    const chrome = mountNeuralTtsStatusChrome(env.container);
    await tick();
    assert.equal(chrome.element.hidden, true);
    assert.equal(chrome.element.style.display, 'none');
    assert.equal(chrome.element.textContent, '');
    chrome.destroy();
  } finally {
    if (prevShell !== undefined) globalThis.desktopShell = prevShell;
    env.restore();
  }
});

test('null, invalid payload, sync throw and async rejection all stay hidden', async () => {
  const cases = [
    () => null,
    () => undefined,
    () => ({ state: 'mystery', message: 'Error: stack' }),
    () => 'ready',
    () => {
      throw new Error('sync boom');
    },
    () => Promise.reject(new Error('async boom')),
    async () => {
      throw new Error('async fn boom');
    }
  ];
  for (const getNeuralTtsStatus of cases) {
    const env = makeContainer();
    try {
      const chrome = mountNeuralTtsStatusChrome(env.container, { getNeuralTtsStatus, locale: 'en' });
      await tick();
      await tick();
      assert.equal(chrome.element.hidden, true);
      assert.equal(chrome.element.style.display, 'none');
      assert.equal(chrome.element.textContent, '');
      chrome.destroy();
    } finally {
      env.restore();
    }
  }
});

test('ready / preparing / offline render localized copy and attribution in EN, ZH, JA', async () => {
  for (const locale of ['en', 'zh', 'ja']) {
    for (const state of ['ready', 'preparing', 'offline']) {
      const env = makeContainer();
      try {
        const chrome = mountNeuralTtsStatusChrome(env.container, {
          locale,
          getNeuralTtsStatus: async () => ({ state, engine: 'kokoro-82m', license: 'Apache-2.0' })
        });
        await tick();
        assert.equal(chrome.element.hidden, false, `${locale} ${state} visible`);
        assert.notEqual(chrome.element.style.display, 'none');
        assert.equal(chrome.element.dataset.state, state);
        assert.equal(
          chrome.element.byTestId('neural-tts-status-text').textContent,
          NEURAL_TTS_STATUS_CHROME_COPY[locale][state]
        );
        assert.equal(
          chrome.element.byTestId('neural-tts-status-attribution').textContent,
          'Kokoro-82M · Apache-2.0'
        );
        assert.doesNotMatch(chrome.element.textContent, TECHNICAL);
        assert.doesNotMatch(chrome.element.style.cssText || '', /z-index/);
        chrome.destroy();
      } finally {
        env.restore();
      }
    }
  }
});

test('switching locale repaints cached status immediately', async () => {
  const env = makeContainer();
  let calls = 0;
  try {
    const chrome = mountNeuralTtsStatusChrome(env.container, {
      locale: 'en',
      getNeuralTtsStatus: () => {
        calls += 1;
        return { state: 'preparing' };
      }
    });
    await tick();
    const before = calls;
    chrome.setLocale('zh');
    assert.equal(
      chrome.element.byTestId('neural-tts-status-text').textContent,
      NEURAL_TTS_STATUS_CHROME_COPY.zh.preparing
    );
    chrome.setLocale('ja-JP');
    assert.equal(
      chrome.element.byTestId('neural-tts-status-text').textContent,
      NEURAL_TTS_STATUS_CHROME_COPY.ja.preparing
    );
    assert.equal(calls, before, 'setLocale does not refetch');
    assert.equal(chrome.element.hidden, false);
    chrome.destroy();
  } finally {
    env.restore();
  }
});

test('stale slow responses are ignored after a newer refresh', async () => {
  const env = makeContainer();
  const slow = deferred();
  const queue = [slow.promise, Promise.resolve({ state: 'ready' })];
  try {
    const chrome = mountNeuralTtsStatusChrome(env.container, {
      locale: 'en',
      autoRefresh: false,
      getNeuralTtsStatus: () => queue.shift()
    });
    const first = chrome.refresh();
    const second = chrome.refresh();
    await second;
    assert.equal(chrome.element.dataset.state, 'ready');
    slow.resolve({ state: 'offline' });
    await first;
    await tick();
    assert.equal(chrome.element.dataset.state, 'ready');
    assert.equal(
      chrome.element.byTestId('neural-tts-status-text').textContent,
      NEURAL_TTS_STATUS_CHROME_COPY.en.ready
    );
    chrome.destroy();
  } finally {
    env.restore();
  }
});

test('responses arriving after destroy never update the DOM', async () => {
  const env = makeContainer();
  const slow = deferred();
  try {
    const chrome = mountNeuralTtsStatusChrome(env.container, {
      locale: 'en',
      getNeuralTtsStatus: () => slow.promise
    });
    chrome.destroy();
    assert.equal(chrome.element.parentNode, null);
    slow.resolve({ state: 'ready' });
    await tick();
    await tick();
    assert.equal(chrome.element.hidden, true);
    assert.equal(chrome.element.style.display, 'none');
    assert.equal(chrome.element.dataset.state, 'hidden');
    chrome.setLocale('ja');
    await chrome.refresh();
    assert.equal(chrome.element.hidden, true);
    assert.equal(chrome.element.textContent, '');
  } finally {
    env.restore();
  }
});

test('default reader uses desktopShell.getNeuralTtsStatus and desktopShell.systemTts.getNeuralTtsStatus', async () => {
  const direct = {
    desktopShell: {
      getNeuralTtsStatus: () => ({ state: 'ready' })
    }
  };
  assert.deepEqual(readDefaultNeuralTtsStatus(direct), { state: 'ready' });

  let nestedThis = null;
  const nestedOwner = {
    getNeuralTtsStatus() {
      nestedThis = this;
      return Promise.resolve({ state: 'offline' });
    }
  };
  const nested = { window: { desktopShell: { systemTts: nestedOwner } } };
  assert.deepEqual(await readDefaultNeuralTtsStatus(nested), { state: 'offline' });
  assert.equal(nestedThis, nestedOwner);

  assert.equal(readDefaultNeuralTtsStatus({}), null);
  assert.equal(
    readDefaultNeuralTtsStatus({
      desktopShell: {
        getNeuralTtsStatus() {
          throw new Error('bridge boom');
        }
      }
    }),
    null
  );

  for (const shell of [
    { getNeuralTtsStatus: async () => ({ state: 'ready' }) },
    { systemTts: { getNeuralTtsStatus: () => ({ state: 'preparing' }) } }
  ]) {
    const env = makeContainer();
    const prev = globalThis.desktopShell;
    globalThis.desktopShell = shell;
    try {
      const chrome = mountNeuralTtsStatusChrome(env.container, { locale: 'en' });
      await tick();
      await tick();
      assert.equal(chrome.element.hidden, false);
      const expected = shell.getNeuralTtsStatus ? 'ready' : 'preparing';
      assert.equal(chrome.element.dataset.state, expected);
      chrome.destroy();
    } finally {
      if (prev === undefined) delete globalThis.desktopShell;
      else globalThis.desktopShell = prev;
      env.restore();
    }
  }
});

test('source stays free of innerHTML and raw z-index', () => {
  const src = readFileSync(join(here, 'neuralTtsStatusChrome.js'), 'utf8');
  assert.doesNotMatch(src, /innerHTML/);
  assert.doesNotMatch(src, /z-index/);
  assert.doesNotMatch(src, /systemTtsBridge/);
});

test('AmbientSoundscapeUI mounts the chrome in voiceBlock and leaves systemTtsBridge alone', () => {
  const ambient = readFileSync(join(here, 'AmbientSoundscapeUI.js'), 'utf8');
  assert.match(ambient, /import \{ mountNeuralTtsStatusChrome \} from '\.\/neuralTtsStatusChrome\.js'/);
  assert.match(ambient, /this\._neuralTtsStatusChrome = mountNeuralTtsStatusChrome\(this\.voiceBlock\)/);
  assert.match(ambient, /this\._neuralTtsStatusChrome\?\.setLocale\(getLocale\(\)\)/);
  assert.match(ambient, /dispose\(\) \{\s*this\._neuralTtsStatusChrome\?\.destroy\(\)/);
  assert.match(ambient, /import \{ canOfferPracticeVoice \} from '\.\.\/core\/systemTtsBridge\.js'/);
  assert.doesNotMatch(ambient, /getNeuralTtsStatus/);
});
