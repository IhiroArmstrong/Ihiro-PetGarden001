/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Japanese (ja-JP) Speak-to-type + Voice input Batch 4 coverage guard.
 *
 * - UI locale → dictation locale mapping (ja → ja-JP) and renderer-side bridge arguments.
 * - Japanese join rules for clearOnSpeak: false.
 * - Japanese VOICE_INPUT_* copy and ja error mapping for English desktop messages.
 * - Static guard: every text panel wired in Voice Input V1 / Batch 1–3 still mounts
 *   VoiceInputChrome and still destroys it, and every Speak-to-type mount goes
 *   through the shared chrome (so the locale is always passed).
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VoiceInputChrome, joinVoiceBaseAndTranscript } from './VoiceInputChrome.js';
import {
  localizeVoiceInputDesktopMessage,
  resolveVoiceInputSpeechLocale,
  voiceInputBridgeLocaleOptions
} from '../core/voiceInputBridge.js';
import { setLocale, getLocale, t, listLoadedDictionaries } from '../locales/i18n.js';
import { isJaProperNounAllowlisted, hasJapaneseScript } from '../locales/jaCopyGuards.js';
// Merged dictionaries (base + slices/voice-input-ja.json), not the base ledgers.
const { en, ja } = listLoadedDictionaries();

const SRC_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('resolveVoiceInputSpeechLocale', () => {
  it('maps Japanese UI locales to ja-JP', () => {
    for (const l of ['ja', 'ja-JP', 'ja_JP', 'JA', ' ja-jp ']) {
      assert.equal(resolveVoiceInputSpeechLocale(l), 'ja-JP', String(l));
    }
  });
  it('keeps en-US for English, Chinese and unknown locales', () => {
    for (const l of ['en', 'en-US', 'zh', 'zh-CN', '', null, undefined, 'javanese']) {
      assert.equal(resolveVoiceInputSpeechLocale(l), 'en-US', String(l));
    }
  });
  it('builds the bridge options object', () => {
    assert.deepEqual(voiceInputBridgeLocaleOptions('ja'), { locale: 'ja-JP' });
    assert.deepEqual(voiceInputBridgeLocaleOptions('en'), { locale: 'en-US' });
  });
});

describe('joinVoiceBaseAndTranscript Japanese', () => {
  it('does not insert a space between Japanese text', () => {
    assert.equal(joinVoiceBaseAndTranscript('今日は', '晴れです'), '今日は晴れです');
    assert.equal(joinVoiceBaseAndTranscript('今日は。', '明日は雨'), '今日は。明日は雨');
    assert.equal(joinVoiceBaseAndTranscript('メモ、', '続き'), 'メモ、続き');
    assert.equal(joinVoiceBaseAndTranscript('カタカナ', '漢字'), 'カタカナ漢字');
    assert.equal(joinVoiceBaseAndTranscript('今日は', '「引用」'), '今日は「引用」');
  });
  it('keeps one space for English and mixed Latin boundaries', () => {
    assert.equal(joinVoiceBaseAndTranscript('I felt calm', 'today'), 'I felt calm today');
    assert.equal(joinVoiceBaseAndTranscript('今日は', 'OK'), '今日は OK');
    assert.equal(joinVoiceBaseAndTranscript('note', '今日は'), 'note 今日は');
  });
  it('still respects trailing whitespace and empty base', () => {
    assert.equal(joinVoiceBaseAndTranscript('今日は\n', '明日'), '今日は\n明日');
    assert.equal(joinVoiceBaseAndTranscript('', 'こんにちは'), 'こんにちは');
  });
});

describe('Japanese VOICE_INPUT copy', () => {
  const keys = Object.keys(en).filter((k) => k.startsWith('VOICE_INPUT_'));
  it('covers the chrome keys', () => {
    assert.ok(keys.length >= 13, String(keys.length));
  });
  it('every VOICE_INPUT_* key is Japanese in ja.json and no longer allowlisted as English', () => {
    for (const k of keys) {
      assert.equal(typeof ja[k], 'string', k);
      assert.ok(hasJapaneseScript(ja[k]), k + ' lacks Japanese script: ' + ja[k]);
      assert.notEqual(ja[k], en[k], k);
      assert.equal(isJaProperNounAllowlisted(k), false, k + ' still allowlisted');
    }
  });
  it('Japanese aria labels no longer claim English dictation', () => {
    assert.doesNotMatch(ja.VOICE_INPUT_SPEAK_TO_TYPE_ARIA, /English/i);
    assert.doesNotMatch(ja.VOICE_INPUT_SPEAK_AGAIN_ARIA, /English/i);
  });
});

describe('localizeVoiceInputDesktopMessage', () => {
  it('leaves English UI messages unchanged', () => {
    assert.deepEqual(
      localizeVoiceInputDesktopMessage('On-device English speech recognition is not available on this Mac.', 'en'),
      { text: 'On-device English speech recognition is not available on this Mac.' }
    );
  });
  it('maps known English desktop failures to Japanese keys under ja', () => {
    assert.equal(
      localizeVoiceInputDesktopMessage('On-device English speech recognition is not available on this Mac.', 'ja').key,
      'VOICE_INPUT_ERROR_ON_DEVICE_UNAVAILABLE'
    );
    assert.equal(
      localizeVoiceInputDesktopMessage('Microphone permission was denied.', 'ja-JP').key,
      'VOICE_INPUT_ERROR_PERMISSION'
    );
    assert.equal(localizeVoiceInputDesktopMessage('Already listening.', 'ja').key, 'VOICE_INPUT_ERROR_GENERIC');
  });
  it('keeps capture diagnostics and already-Japanese messages', () => {
    const r = localizeVoiceInputDesktopMessage('No speech was heard. (buffers=0 peak=0.000)', 'ja');
    assert.equal(r.key, 'VOICE_INPUT_ERROR_NO_SPEECH');
    assert.equal(r.diagnostics, '(buffers=0 peak=0.000)');
    assert.deepEqual(localizeVoiceInputDesktopMessage('音声入力エラー', 'ja'), { text: '音声入力エラー' });
  });
});

// ---- DOM harness (fake DOM, no browser) ----
function makeEl(tag) {
  const listeners = new Map();
  return {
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
    insertBefore(n) { this.children.push(n); n.parentElement = this; },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener() {},
    click() { for (const fn of [...(listeners.get('click') || [])]) fn({ target: this }); },
    dispatchEvent(ev) { this.events.push(ev && ev.type); return true; },
    setAttribute(k, v) { this['attr_' + k] = v; },
    getAttribute(k) { return this['attr_' + k] ?? null; },
    remove() {
      const p = this.parentElement;
      if (p) p.children = p.children.filter((c) => c !== this);
      this.parentElement = null;
    }
  };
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
  globalThis.window = { innerWidth: 1280, innerHeight: 800, addEventListener() {}, removeEventListener() {} };
}

function makeBridge({ startResult = { ok: true }, stopResult = { ok: true, transcript: 'x' } } = {}) {
  return {
    gateArgs: [],
    startArgs: [],
    async getGate(...args) { this.gateArgs.push(args); return {}; },
    async start(...args) { this.startArgs.push(args); return startResult; },
    async stop() { return stopResult; },
    async snapshot() { return { status: 'idle' }; },
    onStatus(cb) { this.statusCb = cb; return () => {}; },
    onLevel() { return () => {}; }
  };
}

const tick = () => new Promise((r) => setImmediate(r));
const tick2 = async () => { await tick(); await tick(); };

function setup(bridge, opts = {}) {
  installDom();
  globalThis.desktopShell = { isDesktop: true, voiceInput: bridge };
  const parent = makeEl('div');
  const textarea = makeEl('textarea');
  textarea.maxLength = 280;
  parent.append(textarea);
  const chrome = new VoiceInputChrome({ textarea, mountParent: parent, ...opts });
  return { chrome, textarea };
}

const initialLocale = getLocale();
beforeEach(() => { delete globalThis.desktopShell; });
afterEach(() => { setLocale(initialLocale); });

describe('VoiceInputChrome dictation locale', () => {
  it('passes { locale: "ja-JP" } to getGate and start when the UI is Japanese', async () => {
    setLocale('ja');
    const bridge = makeBridge();
    const { chrome } = setup(bridge);
    await tick2();
    chrome.speakBtn.click();
    await tick2();
    assert.deepEqual(bridge.gateArgs.at(-1), [{ locale: 'ja-JP' }]);
    assert.deepEqual(bridge.startArgs, [[{ locale: 'ja-JP' }]]);
  });

  it('passes { locale: "en-US" } when the UI is English', async () => {
    setLocale('en');
    const bridge = makeBridge();
    const { chrome } = setup(bridge);
    await tick2();
    chrome.speakBtn.click();
    await tick2();
    assert.deepEqual(bridge.startArgs, [[{ locale: 'en-US' }]]);
  });

  it('uses the locale at Speak time after switching language, and re-warms the gate', async () => {
    setLocale('en');
    const bridge = makeBridge();
    const { chrome } = setup(bridge);
    await tick2();
    setLocale('ja');
    chrome._syncVisibility();
    await tick2();
    chrome.speakBtn.click();
    await tick2();
    assert.deepEqual(bridge.startArgs, [[{ locale: 'ja-JP' }]]);
    assert.deepEqual(bridge.gateArgs.at(-1), [{ locale: 'ja-JP' }]);
  });

  it('shows Japanese button copy and aria in the Japanese UI', async () => {
    setLocale('ja');
    const { chrome } = setup(makeBridge());
    assert.equal(chrome.speakBtn.textContent, '🎙 音声で入力');
    assert.equal(chrome.speakBtn.getAttribute('aria-label'), '音声で入力する');
    assert.equal(chrome.stopBtn.textContent, '停止');
  });

  it('shows a Japanese error when the desktop bridge fails in English under ja', async () => {
    setLocale('ja');
    const bridge = makeBridge({
      startResult: { ok: false, userMessage: 'On-device English speech recognition is not available on this Mac.' }
    });
    const { chrome } = setup(bridge);
    chrome.speakBtn.click();
    await tick2();
    assert.equal(chrome.errorEl.textContent, t('VOICE_INPUT_ERROR_ON_DEVICE_UNAVAILABLE'));
    assert.ok(hasJapaneseScript(chrome.errorEl.textContent));
  });

  it('shows a Japanese error when stop fails in English under ja', async () => {
    setLocale('ja');
    const bridge = makeBridge({ stopResult: { ok: false, userMessage: 'Microphone permission was denied.' } });
    const { chrome } = setup(bridge);
    chrome.speakBtn.click();
    await tick2();
    await chrome._onStop();
    await tick2();
    assert.equal(chrome.errorEl.textContent, t('VOICE_INPUT_ERROR_PERMISSION'));
  });

  it('keeps the English desktop message under en', async () => {
    setLocale('en');
    const bridge = makeBridge({ stopResult: { ok: false, userMessage: 'Microphone permission was denied.' } });
    const { chrome } = setup(bridge);
    chrome.speakBtn.click();
    await tick2();
    await chrome._onStop();
    await tick2();
    // formatUserFriendlyError may soften permission errors into calm permission copy.
    assert.match(chrome.errorEl.textContent, /Microphone permission was denied|Microphone or speech access/);
    assert.doesNotMatch(chrome.errorEl.textContent, /[\u3040-\u30FF\u3400-\u9FFF]/);
  });

  it('appends a Japanese transcript to a Japanese base without a space (clearOnSpeak: false)', async () => {
    setLocale('ja');
    const bridge = makeBridge({ stopResult: { ok: true, transcript: '晴れです' } });
    const { chrome, textarea } = setup(bridge, { clearOnSpeak: false });
    textarea.value = '今日は';
    chrome.speakBtn.click();
    await tick2();
    await chrome._onStop();
    await tick2();
    assert.equal(textarea.value, '今日は晴れです');
  });
});

// ---- Batch 4 static coverage guard ----

/** Panels that mount Speak-to-type, with the number of VoiceInputChrome constructions in source. */
const WIRED_PANELS = Object.freeze({
  'ui/ArrivalPracticeUI.js': 1,
  'ui/ConfideToYinUI.js': 3, // main input + Inner Mirror correct + weekly change (Batch 1)
  'ui/DailyNoticingUI.js': 1,
  'ui/HelpCenterUI.js': 1,
  'ui/TigerReflectionMoment.js': 1,
  'ui/CustomRitualsLibraryPanelUI.js': 3, // editor title + per-step prompt (Batch 2) + grounding/reflection step text helper (SC-10)
  'ui/GrowthJourneyDetailUI.js': 1, // Batch 3
  'ui/FocusCirclePanelUI.js': 1, // Batch 3
  'ui/FocusCirclePracticeNotesUI.js': 1, // SC-10 Quiet Practice Notes
  'ui/ReflectionMomentSaveCardUI.js': 1, // SC-10
  'ui/ReflectionPeriodicLookbackUI.js': 1, // SC-10 correction boxes
  'ui/InAppFeedbackModalUI.js': 1, // SC-10
  'ui/QuietWisdomCardModalUI.js': 1, // SC-10
  'ui/BeforeAfterReflectionPromptUI.js': 1, // SC-10
  'ui/clarityMomentsPracticeWiring.js': 1, // SC-10 subtle after-note
  'ui/customRitualsLibraryIdleSurface.js': 1, // SC-10 playback reflection (HUD is core, mic attached from UI)
  'ui/hacp/todaysQuietQuestionUI.js': 1 // T167-K2A Today's Quiet Question optional note
});

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(js|mjs)$/.test(name) && !/\.test\.js$/.test(name)) out.push(p);
  }
  return out;
}

const count = (src, re) => (src.match(re) || []).length;

describe('Voice input Batch 4 coverage guard', () => {
  const files = walk(SRC_ROOT).map((p) => ({ rel: relative(SRC_ROOT, p), src: readFileSync(p, 'utf8') }));

  it('every wired text panel still constructs VoiceInputChrome (no silent regression)', () => {
    for (const [rel, expected] of Object.entries(WIRED_PANELS)) {
      const f = files.find((x) => x.rel === rel);
      assert.ok(f, rel + ' missing');
      assert.match(f.src, /import \{ VoiceInputChrome \} from '\.{1,2}\/VoiceInputChrome\.js'/, rel);
      assert.equal(count(f.src, /new VoiceInputChrome\(/g), expected, rel + ' VoiceInputChrome mounts');
    }
  });

  it('no unregistered Speak-to-type mount exists outside the wired panel list', () => {
    const mounts = files
      .filter((f) => /new VoiceInputChrome\(/.test(f.src))
      .map((f) => f.rel)
      .sort();
    assert.deepEqual(mounts, Object.keys(WIRED_PANELS).sort());
  });

  it('every wired panel destroys its VoiceInputChrome (listener lifecycle)', () => {
    for (const rel of Object.keys(WIRED_PANELS)) {
      const f = files.find((x) => x.rel === rel);
      assert.match(f.src, /[vV]oiceInputChromes?\??\.destroy\(|_destroy\w*VoiceInputChromes?\(/, rel + ' never destroys voice chrome');
    }
  });

  it('Speak-to-type goes only through VoiceInputChrome, which passes the dictation locale to the bridge', () => {
    const chrome = files.find((f) => f.rel === 'ui/VoiceInputChrome.js').src;
    assert.match(chrome, /this\._bridge\.start\(this\._speechLocaleOptions\(\)\)/);
    assert.match(chrome, /this\._bridge\.getGate\(this\._speechLocaleOptions\(\)\)/);
    assert.match(chrome, /voiceInputBridgeLocaleOptions\(getLocale\(\)\)/);
    // Panels must not talk to the native voice bridge directly (would bypass locale + chrome lifecycle).
    for (const rel of Object.keys(WIRED_PANELS)) {
      const f = files.find((x) => x.rel === rel);
      // Confide also drives the bridge directly for the Yin voice-command confirm window
      // (_listenOperating); Speak-to-type fields themselves must still go through the chrome.
      if (rel !== 'ui/ConfideToYinUI.js') {
        assert.doesNotMatch(f.src, /getVoiceInputBridge\(|voiceInput\.start\(/, rel + ' bypasses VoiceInputChrome');
      }
    }
  });

  it('renderer never uses the Web Speech API for dictation (privacy: on-device only)', () => {
    for (const f of files) {
      assert.doesNotMatch(f.src, /webkitSpeechRecognition|\bnew SpeechRecognition\b/, f.rel);
    }
  });
});
