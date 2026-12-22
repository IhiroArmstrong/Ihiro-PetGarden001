/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Voice input Batch 1: VoiceInputChrome clearOnSpeak option.

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { VoiceInputChrome, joinVoiceBaseAndTranscript } from './VoiceInputChrome.js';

function makeEl(tag) {
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    disabled: false,
    style: {},
    dataset: {},
    textContent: '',
    children: [],
    parentElement: null,
    value: '',
    maxLength: -1,
    events: [],
    append(...nodes) {
      for (const n of nodes) {
        this.children.push(n);
        if (n && typeof n === 'object') n.parentElement = this;
      }
    },
    appendChild(n) { this.append(n); return n; },
    insertBefore(n, ref) {
      const i = this.children.indexOf(ref);
      if (i < 0) this.children.push(n);
      else this.children.splice(i, 0, n);
      n.parentElement = this;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener() {},
    click() { for (const fn of [...(listeners.get('click') || [])]) fn({ target: this }); },
    dispatchEvent(ev) { this.events.push(ev && ev.type); return true; },
    setAttribute() {},
    getAttribute() { return null; },
    remove() {
      const p = this.parentElement;
      if (p) p.children = p.children.filter((c) => c !== this);
      this.parentElement = null;
    }
  };
  return el;
}

function installDom() {
  const ids = new Map();
  const head = makeEl('head');
  head.appendChild = (n) => { if (n && n.id) ids.set(n.id, n); head.children.push(n); return n; };
  globalThis.document = {
    body: makeEl('body'),
    head,
    createElement: makeEl,
    getElementById: (id) => ids.get(id) || null,
    addEventListener() {},
    removeEventListener() {}
  };
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener() {},
    removeEventListener() {}
  };
}

function makeBridge(transcripts) {
  const queue = [...transcripts];
  return {
    starts: 0,
    async getGate() { return {}; },
    async start() { this.starts += 1; return { ok: true }; },
    async stop() {
      const next = queue.length ? queue.shift() : '';
      return { ok: true, transcript: next };
    },
    async snapshot() { return { status: 'idle' }; },
    onStatus() { return () => {}; },
    onLevel() { return () => {}; }
  };
}

const tick = () => new Promise((r) => setImmediate(r));

async function speakAndStop(chrome) {
  chrome.speakBtn.click();
  await tick();
  await chrome._onStop();
  await tick();
}

function setup(opts, transcripts, initial = '') {
  installDom();
  const bridge = makeBridge(transcripts);
  globalThis.desktopShell = { isDesktop: true, voiceInput: bridge };
  const parent = makeEl('div');
  const textarea = makeEl('textarea');
  textarea.maxLength = 280;
  parent.append(textarea);
  textarea.value = initial;
  const chrome = new VoiceInputChrome({ textarea, mountParent: parent, ...opts });
  return { chrome, textarea, bridge, parent };
}

beforeEach(() => {
  delete globalThis.desktopShell;
});

describe('joinVoiceBaseAndTranscript', () => {
  it('writes the transcript alone when the base is empty or whitespace-only', () => {
    assert.equal(joinVoiceBaseAndTranscript('', 'hello'), 'hello');
    assert.equal(joinVoiceBaseAndTranscript('   ', 'hello'), 'hello');
    assert.equal(joinVoiceBaseAndTranscript('\n', 'hello'), 'hello');
  });
  it('inserts one space when the base has no trailing whitespace', () => {
    assert.equal(joinVoiceBaseAndTranscript('I felt calm', 'today'), 'I felt calm today');
  });
  it('does not double whitespace when the base already ends with whitespace or newline', () => {
    assert.equal(joinVoiceBaseAndTranscript('I felt calm ', 'today'), 'I felt calm today');
    assert.equal(joinVoiceBaseAndTranscript('line one\n', 'line two'), 'line one\nline two');
  });
  it('keeps the base when the transcript is empty', () => {
    assert.equal(joinVoiceBaseAndTranscript('kept', ''), 'kept');
  });
});

describe('VoiceInputChrome clearOnSpeak', () => {
  it('defaults to true and clears the field on Speak (existing behaviour)', async () => {
    const { chrome, textarea } = setup({}, ['new words'], 'old text');
    assert.equal(chrome.clearOnSpeak, true);
    chrome.speakBtn.click();
    await tick();
    assert.equal(textarea.value, '');
    await chrome._onStop();
    assert.equal(textarea.value, 'new words');
  });

  it('explicit true behaves like the default', async () => {
    const { chrome, textarea } = setup({ clearOnSpeak: true }, ['new words'], 'old text');
    await speakAndStop(chrome);
    assert.equal(textarea.value, 'new words');
  });

  it('false keeps the prefilled text on Speak and appends with one space', async () => {
    const { chrome, textarea } = setup({ clearOnSpeak: false }, ['and rested'], 'I felt calm');
    chrome.speakBtn.click();
    await tick();
    assert.equal(textarea.value, 'I felt calm');
    await chrome._onStop();
    assert.equal(textarea.value, 'I felt calm and rested');
    assert.ok(textarea.events.includes('input'));
  });

  it('false does not add a space when the base ends with whitespace or newline', async () => {
    const a = setup({ clearOnSpeak: false }, ['today'], 'calm ');
    await speakAndStop(a.chrome);
    assert.equal(a.textarea.value, 'calm today');
    const b = setup({ clearOnSpeak: false }, ['today'], 'calm\n');
    await speakAndStop(b.chrome);
    assert.equal(b.textarea.value, 'calm\ntoday');
  });

  it('false writes only the transcript when the base is empty or whitespace-only', async () => {
    const a = setup({ clearOnSpeak: false }, ['today'], '');
    await speakAndStop(a.chrome);
    assert.equal(a.textarea.value, 'today');
    const b = setup({ clearOnSpeak: false }, ['today'], '  ');
    await speakAndStop(b.chrome);
    assert.equal(b.textarea.value, 'today');
  });

  it('false leaves the base untouched when nothing was recognised', async () => {
    const { chrome, textarea } = setup({ clearOnSpeak: false }, [''], 'keep me');
    await speakAndStop(chrome);
    assert.equal(textarea.value, 'keep me');
    assert.equal(chrome._state, 'error');
  });

  it('false leaves the base untouched when start fails', async () => {
    const { chrome, textarea, bridge } = setup({ clearOnSpeak: false }, [], 'keep me');
    bridge.start = async () => ({ ok: false, userMessage: 'nope' });
    chrome.speakBtn.click();
    await tick();
    assert.equal(textarea.value, 'keep me');
  });

  it('false re-applying the same result does not duplicate it', async () => {
    const { chrome, textarea } = setup({ clearOnSpeak: false }, ['more'], 'base');
    await speakAndStop(chrome);
    assert.equal(textarea.value, 'base more');
    chrome._appendTranscriptToBase('more', 280);
    assert.equal(textarea.value, 'base more');
  });

  it('false second Speak appends after the previous result', async () => {
    const { chrome, textarea } = setup({ clearOnSpeak: false }, ['two', 'three'], 'one');
    await speakAndStop(chrome);
    await speakAndStop(chrome);
    assert.equal(textarea.value, 'one two three');
  });

  it('false respects maxLength on the combined text and flags truncation', async () => {
    const { chrome, textarea } = setup({ clearOnSpeak: false }, ['abcdefghij'], 'base');
    textarea.maxLength = 8;
    await speakAndStop(chrome);
    assert.equal(textarea.value, 'base abc');
    assert.equal(chrome.truncationEl.hidden, false);
  });
});
