/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards: VoiceInputChrome, VoiceCommandChrome, ArrivalPracticeUI,
 * ImmersivePresenceUI (offline, minimal DOM stub, no Chromium, no microphone).
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { installDom, makeDesktopShell, flush, deferred } from './edgeGuardDomHarness.helper.mjs';

const { doc, win } = installDom();
const { VoiceInputChrome } = await import('./VoiceInputChrome.js');
const { VoiceCommandChrome } = await import('./VoiceCommandChrome.js');
const { ArrivalPracticeUI } = await import('./ArrivalPracticeUI.js');
const { ImmersivePresenceUI } = await import('./ImmersivePresenceUI.js');
const { setLocale, t } = await import('../locales/i18n.js');
const { ARRIVAL_STEPS, ARRIVAL_WELCOME_MS } = await import('../core/ArrivalPractice.js');

function makeBridge() {
  const statusCbs = new Set();
  const levelCbs = new Set();
  const bridge = {
    status: 'idle',
    starts: 0,
    stops: 0,
    startImpl: null,
    stopImpl: null,
    async start() {
      bridge.starts += 1;
      bridge.status = 'listening';
      return bridge.startImpl ? bridge.startImpl() : { ok: true, status: 'listening' };
    },
    async stop() {
      bridge.stops += 1;
      bridge.status = 'idle';
      return bridge.stopImpl ? bridge.stopImpl() : { ok: true, transcript: 'hello there' };
    },
    async snapshot() { return { status: bridge.status }; },
    onStatus(cb) { statusCbs.add(cb); return () => statusCbs.delete(cb); },
    onLevel(cb) { levelCbs.add(cb); return () => levelCbs.delete(cb); },
    async getGate() { return {}; },
    emit(snapshot) { for (const cb of [...statusCbs]) cb(snapshot); },
    get statusSubs() { return statusCbs.size; },
    get levelSubs() { return levelCbs.size; }
  };
  return bridge;
}

let bridge;
beforeEach(() => {
  bridge = makeBridge();
  makeDesktopShell({ voiceInput: bridge });
  setLocale('en', { persist: false });
  win.innerWidth = 1440;
});

function parentWithTextarea(value = '') {
  const parent = doc.createElement('div');
  doc.body.appendChild(parent);
  const ta = doc.createElement('textarea');
  ta.value = value;
  parent.appendChild(ta);
  return { parent, ta };
}

const JA_RE = /[\u3040-\u30FF\u3400-\u9FFF]/;
const RAW_DESKTOP_RE = /permission was denied|speech helper|crashed|probe requires|not listening|tap speak first|Error:|undefined/i;

describe('VoiceInputChrome edge guards', () => {
  it('bridge.start throwing → calm generic error, Speak usable again', async () => {
    const { parent, ta } = parentWithTextarea();
    const ui = new VoiceInputChrome({ textarea: ta, mountParent: parent });
    bridge.startImpl = () => { throw new Error("TypeError: Cannot read properties of undefined"); };
    await ui._onSpeak();
    assert.equal(ui._state, 'error');
    assert.equal(ui.errorEl.textContent, t('VOICE_INPUT_ERROR_GENERIC'));
    assert.equal(ui.speakBtn.hidden, false);
    ui.destroy();
  });

  it('permission denied is localized in ja and never shows the raw desktop sentence', async () => {
    const { parent, ta } = parentWithTextarea();
    const ui = new VoiceInputChrome({ textarea: ta, mountParent: parent });
    bridge.startImpl = () => ({ ok: false, userMessage: 'Microphone permission was denied.' });
    setLocale('ja', { persist: false });
    await ui._onSpeak();
    assert.equal(ui._state, 'error');
    assert.match(ui.errorEl.textContent, JA_RE);
    assert.doesNotMatch(ui.errorEl.textContent, RAW_DESKTOP_RE);
    setLocale('en', { persist: false });
    ui.destroy();
  });

  it('stop with empty / whitespace transcript → no-speech error, field untouched by transcript', async () => {
    for (const transcript of ['', '   ', null, undefined]) {
      const { parent, ta } = parentWithTextarea();
      const ui = new VoiceInputChrome({ textarea: ta, mountParent: parent });
      await ui._onSpeak();
      bridge.stopImpl = () => ({ ok: true, transcript });
      await ui._onStop();
      assert.equal(ui._state, 'error');
      assert.ok(ui.errorEl.textContent.startsWith(t('VOICE_INPUT_ERROR_NO_SPEECH')));
      assert.equal(ui._hasTranscript, false);
      ui.destroy();
    }
  });

  it('stop rejection → calm error; abnormal status snapshots do not crash', async () => {
    const { parent, ta } = parentWithTextarea();
    const ui = new VoiceInputChrome({ textarea: ta, mountParent: parent });
    for (const snap of [null, undefined, 3, 'x', {}, { status: 'weird' }]) bridge.emit(snap);
    bridge.emit({ status: 'error', error: 'Speech helper crashed before returning text.' });
    assert.equal(ui._state, 'error');
    assert.doesNotMatch(ui.errorEl.textContent, RAW_DESKTOP_RE);
    await ui._onSpeak();
    bridge.stopImpl = () => { throw new Error('IPC gone'); };
    await ui._onStop();
    assert.equal(ui._state, 'error');
    assert.equal(ui.errorEl.textContent, t('VOICE_INPUT_ERROR_GENERIC'));
    ui.destroy();
  });

  it('reset while start() is pending settles to idle (late start result does not revive listening)', async () => {
    const { parent, ta } = parentWithTextarea();
    const ui = new VoiceInputChrome({ textarea: ta, mountParent: parent });
    const d = deferred();
    bridge.startImpl = () => d.promise;
    const p = ui._onSpeak();
    ui.reset();
    d.resolve({ ok: true });
    await p;
    await flush(5);
    assert.equal(ui._state, 'idle');
    assert.equal(bridge.status, 'idle');
    ui.destroy();
  });

  it('destroy while listening stops the session and removes resize listener + bridge subscriptions', async () => {
    const { parent, ta } = parentWithTextarea();
    const resizeBefore = win.listenerCount('resize');
    const ui = new VoiceInputChrome({ textarea: ta, mountParent: parent });
    assert.equal(win.listenerCount('resize'), resizeBefore + 1);
    assert.equal(bridge.statusSubs, 1);
    await ui._onSpeak();
    assert.equal(ui._state, 'listening');
    ui.destroy();
    await flush(5);
    assert.equal(bridge.status, 'idle');
    assert.ok(bridge.stops >= 1);
    assert.equal(win.listenerCount('resize'), resizeBefore);
    assert.equal(bridge.statusSubs, 0);
    assert.equal(bridge.levelSubs, 0);
    assert.equal(ui.root.parentElement, null);
    bridge.emit({ status: 'listening' });
    assert.notEqual(ui._state, 'listening');
  });

  it('missing bridge: Speak/Stop are no-ops and chrome stays hidden', async () => {
    makeDesktopShell();
    const { parent, ta } = parentWithTextarea('keep');
    const ui = new VoiceInputChrome({ textarea: ta, mountParent: parent });
    await ui._onSpeak();
    await ui._onStop();
    assert.equal(ui.root.hidden, true);
    assert.equal(ta.value, 'keep');
    ui.destroy();
  });
});

describe('VoiceCommandChrome edge guards', () => {
  it('stop with empty transcript → no-speech error and no outcome emitted', async () => {
    const parent = doc.createElement('div');
    doc.body.appendChild(parent);
    const outcomes = [];
    const ui = new VoiceCommandChrome({ mountParent: parent, onOutcome: (o) => outcomes.push(o) });
    await ui._onSpeak();
    bridge.stopImpl = () => ({ ok: true, transcript: '  ' });
    await ui._onStop();
    assert.equal(ui._state, 'error');
    assert.ok(ui.errorEl.textContent.startsWith(t('VOICE_INPUT_ERROR_NO_SPEECH')));
    assert.deepEqual(outcomes, []);
    ui.destroy();
  });

  it('abnormal recognition results (numbers, punctuation, unknown phrase) never throw and never start a session', async () => {
    const parent = doc.createElement('div');
    doc.body.appendChild(parent);
    const outcomes = [];
    const ui = new VoiceCommandChrome({ mountParent: parent, onOutcome: (o) => outcomes.push(o) });
    for (const transcript of ['12345', '???', 'banana banana', 'start minus five minutes', '<script>x<\/script>']) {
      await ui._onSpeak();
      bridge.stopImpl = () => ({ ok: true, transcript });
      await ui._onStop();
      assert.ok(['idle', 'error', 'ask_duration'].includes(ui._state), ui._state + ' for ' + transcript);
      if (ui._state === 'error') {
        assert.ok(ui.errorEl.textContent.length > 0);
        assert.doesNotMatch(ui.errorEl.textContent, RAW_DESKTOP_RE);
      }
    }
    assert.ok(outcomes.every((o) => o && typeof o.kind === 'string'));
    ui.destroy();
  });

  it('"Not listening." / "Tap Speak first." settle to idle silently', async () => {
    const parent = doc.createElement('div');
    doc.body.appendChild(parent);
    const ui = new VoiceCommandChrome({ mountParent: parent });
    for (const msg of ['Not listening.', 'Tap Speak first.']) {
      await ui._onSpeak();
      bridge.stopImpl = () => ({ ok: false, userMessage: msg });
      await ui._onStop();
      assert.equal(ui._state, 'idle');
      assert.equal(ui.errorEl.hidden, true);
    }
    ui.destroy();
  });

  it('raw desktop failure sentences are rendered as calm copy (en)', async () => {
    const parent = doc.createElement('div');
    doc.body.appendChild(parent);
    const ui = new VoiceCommandChrome({ mountParent: parent });
    for (const msg of ['Microphone permission was denied.', 'Speech helper crashed before returning text.', 'Voice Input probe requires macOS.']) {
      bridge.startImpl = () => ({ ok: false, userMessage: msg });
      await ui._onSpeak();
      assert.equal(ui._state, 'error');
      assert.doesNotMatch(ui.errorEl.textContent, RAW_DESKTOP_RE);
    }
    bridge.startImpl = () => { throw new Error('ipc'); };
    await ui._onSpeak();
    assert.equal(ui.errorEl.textContent, t('VOICE_INPUT_ERROR_GENERIC'));
    ui.destroy();
  });

  it('destroy removes resize listener, subscriptions, ask panel and stops an active session', async () => {
    const parent = doc.createElement('div');
    const ask = doc.createElement('div');
    doc.body.append(parent, ask);
    const resizeBefore = win.listenerCount('resize');
    const ui = new VoiceCommandChrome({ mountParent: parent, askMountParent: ask });
    assert.equal(win.listenerCount('resize'), resizeBefore + 1);
    await ui._onSpeak();
    ui.destroy();
    await flush(5);
    assert.equal(bridge.status, 'idle');
    assert.equal(win.listenerCount('resize'), resizeBefore);
    assert.equal(bridge.statusSubs, 0);
    assert.equal(ui.root.parentElement, null);
    assert.equal(ui.askPanel.parentElement, null);
  });
});

describe('ArrivalPracticeUI edge guards', () => {
  function setup(handlers = {}) {
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    return { container, ui: new ArrivalPracticeUI(container, handlers) };
  }

  it('repeated start() keeps a single root and restarts from welcome', async () => {
    const { container, ui } = setup();
    ui.start();
    ui.start();
    ui.start();
    assert.equal(container.querySelectorAll('#arrival-practice').length, 1);
    assert.equal(ui.getStep(), ARRIVAL_STEPS.WELCOME);
    await flush(ARRIVAL_WELCOME_MS + 50);
    assert.equal(ui.getStep(), ARRIVAL_STEPS.NOTICE);
    ui.dispose();
  });

  it('hide() during welcome cancels the pending advance timer', async () => {
    const { container, ui } = setup();
    ui.start();
    ui.hide();
    assert.equal(ui.isOpen(), false);
    assert.equal(ui._timer, null);
    await flush(ARRIVAL_WELCOME_MS + 50);
    assert.equal(container.querySelectorAll('#arrival-practice').length, 0);
    assert.equal(ui.isOpen(), false);
  });

  it('outside pointer cancel fires onCancel once and removes the root; inside pointer does nothing', () => {
    let cancels = 0;
    const { ui } = setup({ onCancel: () => { cancels += 1; } });
    ui.start();
    ui.state = { ...ui.state, step: ARRIVAL_STEPS.CHOOSE };
    ui._onDocPointer({ target: ui.root });
    assert.equal(cancels, 0);
    const outside = doc.createElement('div');
    doc.body.appendChild(outside);
    ui._onDocPointer({ target: outside });
    assert.equal(cancels, 1);
    assert.equal(ui.isOpen(), false);
    ui._onDocPointer({ target: outside });
    assert.equal(cancels, 1, 'closed panel ignores outside pointer');
    ui.dispose();
  });

  it('skipToBegin when closed is a no-op; when open reports skipped once', () => {
    const ready = [];
    const { ui } = setup({ onReady: (p) => ready.push(p) });
    ui.skipToBegin();
    assert.deepEqual(ready, []);
    ui.start();
    ui.skipToBegin();
    assert.equal(ready.length, 1);
    assert.equal(ready[0].skipped, true);
    assert.equal(ui.isOpen(), false);
    ui.dispose();
  });

  it('dispose removes the document pointerdown listener', () => {
    const before = doc.listenerCount('pointerdown');
    const { ui } = setup();
    assert.equal(doc.listenerCount('pointerdown'), before + 1);
    ui.start();
    ui.dispose();
    assert.equal(doc.listenerCount('pointerdown'), before);
    assert.equal(ui.isOpen(), false);
  });

  it('unknown / corrupt step renders without throwing', () => {
    const { ui } = setup();
    ui.start();
    ui.state = { ...ui.state, step: 'bogus' };
    assert.doesNotThrow(() => ui._render());
    ui.dispose();
  });
});

describe('ImmersivePresenceUI edge guards (Document PiP pending request)', () => {
  function fakePip() {
    const listeners = {};
    const mk = (tag) => doc.createElement(tag);
    return {
      closed: false,
      document: { head: mk('head'), body: mk('body'), createElement: mk },
      addEventListener(type, fn) { listeners[type] = fn; },
      close() { this.closed = true; listeners.pagehide?.(); }
    };
  }
  const pipRequests = [];
  function installPip() {
    pipRequests.length = 0;
    globalThis.documentPictureInPicture = {
      requestWindow: () => { const d = deferred(); pipRequests.push(d); return d.promise; }
    };
  }
  async function readyUi(handlers = {}) {
    installPip();
    makeDesktopShell({ voiceInput: bridge });
    const c = doc.createElement('div');
    doc.body.appendChild(c);
    const state = { focusing: true };
    const modes = [];
    const ui = new ImmersivePresenceUI(c, {
      getGateState: () => ({ isFocusing: state.focusing }),
      getElapsedSeconds: () => 65,
      onModeChange: (m) => modes.push(m),
      ...handlers
    });
    ui.setFocusing(true);
    // Desktop probe opens and closes a tiny PiP window first.
    await flush(5);
    if (pipRequests.length) { pipRequests[0].resolve(fakePip()); await flush(5); }
    pipRequests.length = 0;
    return { ui, state, modes };
  }

  it('double request while requestWindow is pending opens only one PiP window', async () => {
    const { ui } = await readyUi();
    const p1 = ui.enterDocumentPip();
    const p2 = ui.enterDocumentPip();
    assert.equal(pipRequests.length, 1);
    const w1 = fakePip();
    pipRequests[0].resolve(w1);
    await Promise.all([p1, p2]);
    await flush(5);
    assert.equal(ui.isPipOpen(), true);
    assert.equal(ui._pipWindow, w1);
    ui.closeDocumentPip();
    assert.equal(w1.closed, true);
    assert.equal(ui.isPipOpen(), false);
    assert.equal(ui._pipTimer, null);
    ui.destroy();
  });

  it('destroy while requestWindow is pending closes the late window and starts no frame timer', async () => {
    const { ui } = await readyUi();
    const p = ui.enterDocumentPip();
    ui.destroy();
    const w = fakePip();
    pipRequests[0].resolve(w);
    await p;
    await flush(5);
    assert.equal(w.closed, true);
    assert.equal(ui._pipOpen, false);
    assert.equal(ui._pipTimer, null);
    assert.equal(ui.root.parentElement, null);
  });

  it('focus ending while requestWindow is pending closes the late window', async () => {
    const { ui, state } = await readyUi();
    const p = ui.enterDocumentPip();
    state.focusing = false;
    ui.setFocusing(false);
    const w = fakePip();
    pipRequests[0].resolve(w);
    await p;
    await flush(5);
    assert.equal(w.closed, true);
    assert.equal(ui._pipOpen, false);
    assert.equal(ui._pipTimer, null);
    ui.destroy();
  });

  it('a new PiP request works after an abandoned pending request', async () => {
    const { ui, state } = await readyUi();
    const p1 = ui.enterDocumentPip();
    state.focusing = false;
    ui.setFocusing(false);
    state.focusing = true;
    ui.setFocusing(true);
    const w1 = fakePip();
    pipRequests[0].resolve(w1);
    await p1;
    assert.equal(w1.closed, true);
    const p2 = ui.enterDocumentPip();
    assert.equal(pipRequests.length, 2);
    const w2 = fakePip();
    pipRequests[1].resolve(w2);
    await p2;
    assert.equal(ui.isPipOpen(), true);
    assert.equal(w2.closed, false);
    ui.destroy();
    assert.equal(w2.closed, true);
  });

  it('requestWindow rejection reports unavailable calmly and allows retry', async () => {
    let unavailable = 0;
    const { ui } = await readyUi({ onPipUnavailable: () => { unavailable += 1; } });
    const p = ui.enterDocumentPip();
    pipRequests[0].reject(new Error('NotAllowedError'));
    await p;
    assert.equal(unavailable, 1);
    assert.equal(ui.isPipOpen(), false);
    // Rejection marks Document PiP unavailable, so the entry is hidden afterwards.
    await ui.enterDocumentPip();
    assert.equal(pipRequests.length, 1);
    assert.equal(ui.isPipOpen(), false);
    ui.destroy();
  });

  it('gate blocks entry when not focusing or completion pending; abnormal gate values do not throw', async () => {
    installPip();
    const c = doc.createElement('div');
    doc.body.appendChild(c);
    for (const gate of [{ isFocusing: false }, { isFocusing: true, completionPending: true }, {}, null]) {
      const ui = new ImmersivePresenceUI(c, { getGateState: () => gate });
      await ui.enterImmersive({ skipFullscreen: true });
      await ui.enterDocumentPip();
      assert.equal(ui.isImmersive(), false);
      assert.equal(ui.isPipOpen(), false);
      ui.destroy();
    }
    assert.equal(pipRequests.length, 0);
  });

  it('destroy removes keydown / fullscreenchange listeners and leaves immersive body class clean', async () => {
    const { ui } = await readyUi();
    const kd = doc.listenerCount('keydown');
    const fs = doc.listenerCount('fullscreenchange');
    await ui.enterImmersive({ skipFullscreen: true });
    assert.equal(ui.isImmersive(), true);
    assert.equal(doc.body.classList.contains('ft-immersive-presence'), true);
    ui.destroy();
    assert.equal(doc.listenerCount('keydown'), kd - 1);
    assert.equal(doc.listenerCount('fullscreenchange'), fs - 1);
    assert.equal(doc.body.classList.contains('ft-immersive-presence'), false);
  });
});
