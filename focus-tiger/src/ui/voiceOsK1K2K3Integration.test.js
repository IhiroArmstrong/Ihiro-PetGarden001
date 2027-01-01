/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T162 real K1 + K2 + K3 end-to-end integration test.
 * Wires real installVoiceOsRuntime (voiceOsIntentRouter + appCommandRegistry)
 * + GlobalVoiceOsBarUI + initVoiceOsSpeechLoop + initVoiceOsFirstVisitGuide
 * to lock down contract alignment across all three knives.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setLocale } from '../locales/i18n.js';
import { installVoiceOsRuntime } from '../core/voiceOsRuntimeInstall.js';
import { GlobalVoiceOsBarUI } from './GlobalVoiceOsBarUI.js';
import { pushOverlayEscapeLayer, resetOverlayEscapeStackForTests } from '../core/overlayEscapeStack.js';
import { searchHelpCenterAskCards } from '../core/helpCenterAskSearch.js';
import {
  VOICE_OS_EVENT_NAME,
  VOICE_OS_CONFIRM_HIGHLIGHT_CLASS,
  clearVoiceOsConfirmHighlight
} from './globalVoiceOsHighlight.js';
import { initVoiceOsSpeechLoop } from './voiceOsSpeechLoop.js';
import {
  initVoiceOsFirstVisitGuide,
  VOICE_OS_GUIDE_ID
} from './voiceOsFirstVisitGuide.js';
import {
  COLD_START_GOAL_SEEN_KEY,
  FIVE_MOMENTS_COMPASS_SEEN_KEY
} from '../core/homeYinGreetingColdStartHold.js';
import { setOfficeGlobalMuteEnabled } from '../core/yinSpeaksWithYouPreference.js';

function createFakeElement(tag = 'div') {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    isConnected: true,
    dataset: {},
    style: {},
    hidden: false,
    disabled: false,
    value: '',
    placeholder: '',
    textContent: '',
    innerHTML: '',
    children: [],
    parentElement: null,
    classList: {
      add: (...names) => names.forEach((n) => n && classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      toggle: (name, force) => {
        if (force === undefined) {
          if (classes.has(name)) classes.delete(name);
          else classes.add(name);
        } else if (force) {
          classes.add(name);
        } else {
          classes.delete(name);
        }
      },
      contains: (name) => classes.has(name)
    },
    get className() {
      return [...classes].join(' ');
    },
    set className(val) {
      classes.clear();
      String(val || '')
        .split(/\s+/)
        .filter(Boolean)
        .forEach((n) => classes.add(n));
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === 'data-testid') el.dataset.testid = String(v);
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(event) {
      const set = listeners.get(event.type);
      if (set) for (const fn of [...set]) fn(event);
      return true;
    },
    click() {
      el.dispatchEvent({ type: 'click', target: el, preventDefault() {}, stopPropagation() {} });
    },
    focus() {},
    blur() {},
    contains(other) {
      if (!other) return false;
      if (other === el) return true;
      return el.children.some((c) => c.contains?.(other));
    },
    append(...nodes) {
      for (const n of nodes) el.appendChild(n);
    },
    appendChild(child) {
      if (!child) return child;
      child.parentElement = el;
      child.isConnected = true;
      el.children.push(child);
      return child;
    },
    removeChild(child) {
      el.children = el.children.filter((c) => c !== child);
      if (child) {
        child.parentElement = null;
        child.isConnected = false;
      }
      return child;
    },
    remove() {
      if (el.parentElement) el.parentElement.removeChild(el);
      el.isConnected = false;
    },
    querySelector(selector) {
      return el.querySelectorAll(selector)[0] || null;
    },
    querySelectorAll(selector) {
      const parts = String(selector || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const out = [];
      const matchesOne = (node, sel) => {
        if (sel.startsWith('#')) return node.id === sel.slice(1);
        if (sel.startsWith('.')) return node.classList.contains(sel.slice(1));
        const m = sel.match(/^\[data-testid="([^"]+)"\]$/);
        if (m) return node.dataset?.testid === m[1];
        const mAttr = sel.match(/^\[([^=\]]+)="([^"]+)"\]$/);
        if (mAttr) return node.getAttribute(mAttr[1]) === mAttr[2];
        return false;
      };
      const walk = (node) => {
        for (const child of node.children) {
          if (parts.some((p) => matchesOne(child, p))) out.push(child);
          walk(child);
        }
      };
      walk(el);
      return out;
    }
  };
  return el;
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); }
  };
}

function createIntegrationEnv({ reducedMotion = false, muted = false } = {}) {
  const head = createFakeElement('head');
  const body = createFakeElement('body');
  const doc = {
    head,
    body,
    documentElement: createFakeElement('html'),
    visibilityState: 'visible',
    activeElement: null,
    createElement: (tag) => createFakeElement(tag),
    getElementById: (id) => body.querySelector(`#${id}`) || head.querySelector(`#${id}`),
    querySelector: (sel) => body.querySelector(sel) || head.querySelector(sel),
    querySelectorAll: (sel) => [...body.querySelectorAll(sel), ...head.querySelectorAll(sel)],
    addEventListener: body.addEventListener.bind(body),
    removeEventListener: body.removeEventListener.bind(body),
    dispatchEvent: body.dispatchEvent.bind(body)
  };

  const winListeners = new Map();
  const events = [];
  const localStorage = createMemoryStorage({
    [COLD_START_GOAL_SEEN_KEY]: '1',
    [FIVE_MOMENTS_COMPASS_SEEN_KEY]: '1'
  });
  if (muted) setOfficeGlobalMuteEnabled(true, localStorage);
  const sessionStorage = createMemoryStorage();

  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const win = {
    document: doc,
    localStorage,
    sessionStorage,
    CustomEvent: FakeCustomEvent,
    matchMedia: (q) => ({ matches: reducedMotion && String(q).includes('prefers-reduced-motion') }),
    getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
    dispatchEvent(event) {
      events.push(event);
      const set = winListeners.get(event.type);
      if (set) for (const fn of [...set]) fn(event);
      return true;
    }
  };

  return { doc, win, body, events, localStorage, sessionStorage };
}

describe('T162 real K1 + K2 + K3 integration', () => {
  it('routes safe breathing command through real K1, executes real executor, and K3 speaks once (respecting T139 mute)', async () => {
    setLocale('en');
    const { doc, win, body, events, localStorage } = createIntegrationEnv({ muted: false });

    const startedBreaths = [];
    win.__microRitualUI = {
      startBreath(durationMs, opts) {
        startedBreaths.push({ durationMs, opts });
      }
    };

    installVoiceOsRuntime({ window: win, document: doc });

    const spoken = [];
    const speechLoop = initVoiceOsSpeechLoop({
      window: win,
      storage: localStorage,
      getLocale: () => 'en',
      speakSystemTts: (payload) => {
        spoken.push(payload.text);
        return true;
      },
      stopSystemTts: () => {},
      lipSync: { speaking: false, start() {}, stop() {} }
    });

    const bar = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      minThinkingMs: 0
    });
    bar.open();

    await bar.submitText('Start a 10 minute breathing session', 'text');

    assert.equal(startedBreaths.length, 1, 'real breathing executor must run');
    assert.equal(startedBreaths[0].durationMs, 600000);
    assert.equal(bar.root.dataset.voiceOsState, 'executed');

    const voiceEventTypes = events
      .filter((e) => e.type === VOICE_OS_EVENT_NAME)
      .map((e) => e.detail.type);
    assert.deepEqual(voiceEventTypes, ['understood', 'executed']);
    assert.equal(spoken.length, 1, 'K3 speaks exactly once for safe command');
    assert.match(spoken[0], /ten-minute breathing/i);

    // T139 mute silences K3 while K1+K2 still execute safely
    setOfficeGlobalMuteEnabled(true, localStorage);
    await bar.submitText('Start a 5 minute breathing session', 'text');
    assert.equal(startedBreaths.length, 2, 'executor still runs when muted');
    assert.equal(spoken.length, 1, 'K3 stays silent under T139 mute');

    bar.destroy();
    speechLoop.destroy();
    clearVoiceOsConfirmHighlight();
  });

  it('routes confirm-guided backup command -> opens panel -> 3s warm-gold highlight -> never auto-clicks -> K3 speaks guidance & completion', async () => {
    setLocale('en');
    const { doc, win, body, events, localStorage } = createIntegrationEnv({ muted: false });

    const backupPanel = createFakeElement('div');
    backupPanel.id = 'local-practice-data-panel';
    backupPanel.hidden = true;
    const exportBtn = createFakeElement('button');
    exportBtn.dataset.testid = 'local-practice-data-export';
    let exportClicks = 0;
    exportBtn.addEventListener('click', () => {
      exportClicks += 1;
    });
    backupPanel.appendChild(exportBtn);
    body.appendChild(backupPanel);

    const backupMenuProxy = createFakeElement('button');
    backupMenuProxy.setAttribute('data-proxy', 'local-backup');
    backupMenuProxy.addEventListener('click', () => {
      backupPanel.hidden = false;
    });
    body.appendChild(backupMenuProxy);

    installVoiceOsRuntime({ window: win, document: doc });

    const spoken = [];
    const speechLoop = initVoiceOsSpeechLoop({
      window: win,
      storage: localStorage,
      getLocale: () => 'en',
      speakSystemTts: (payload) => {
        spoken.push(payload.text);
        return true;
      },
      stopSystemTts: () => {},
      lipSync: { speaking: false, start() {}, stop() {} }
    });

    const bar = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      minThinkingMs: 0
    });
    bar.open();

    await bar.submitText('Back up my data', 'text');

    assert.equal(backupPanel.hidden, false, 'backup panel must open');
    assert.equal(exportClicks, 0, 'confirm-guided MUST NEVER auto-click sensitive button');
    assert.equal(exportBtn.classList.contains(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS), true);
    assert.equal(bar.root.dataset.voiceOsState, 'confirm-guided');

    const voiceEventTypes = events
      .filter((e) => e.type === VOICE_OS_EVENT_NAME)
      .map((e) => e.detail.type);
    assert.deepEqual(voiceEventTypes, ['understood', 'confirm-guided']);
    assert.equal(spoken.length, 1, 'K3 speaks confirm-guided once (not on understood)');

    // Real user click completes maintenance
    exportBtn.click();
    assert.equal(exportClicks, 1);
    assert.equal(bar.root.dataset.voiceOsState, 'maintenance-completed');
    assert.equal(exportBtn.classList.contains(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS), false);
    assert.equal(spoken.length, 2, 'K3 speaks backup completion after user click');

    bar.destroy();
    speechLoop.destroy();
    clearVoiceOsConfirmHighlight();
  });

  it('routes help question to floating bar answer card + clickable direct jump button without trapping user in Help Center', async () => {
    setLocale('en');
    const { doc, win, body, events } = createIntegrationEnv();

    const backupPanel = createFakeElement('div');
    backupPanel.id = 'local-practice-data-panel';
    backupPanel.hidden = true;
    const exportBtn = createFakeElement('button');
    exportBtn.dataset.testid = 'local-practice-data-export';
    let exportClicks = 0;
    exportBtn.addEventListener('click', () => {
      exportClicks += 1;
    });
    backupPanel.appendChild(exportBtn);
    body.appendChild(backupPanel);

    const backupMenuProxy = createFakeElement('button');
    backupMenuProxy.setAttribute('data-proxy', 'local-backup');
    backupMenuProxy.addEventListener('click', () => {
      backupPanel.hidden = false;
    });
    body.appendChild(backupMenuProxy);

    installVoiceOsRuntime({ window: win, document: doc });

    const bar = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      minThinkingMs: 0
    });
    bar.open();

    await bar.submitText('How does backup work?', 'text');

    assert.equal(bar.root.dataset.voiceOsState, 'help-answered');
    assert.equal(bar.helpCardEl.hidden, false, 'help answer card must be visible');
    assert.ok(bar.helpAnswerEl.textContent.length > 10, 'help answer must contain real guidance');
    assert.equal(bar.helpJumpBtn.hidden, false, 'direct jump button must be visible');

    const helpEvents = events.filter(
      (e) => e.type === VOICE_OS_EVENT_NAME && e.detail.type === 'help-answered'
    );
    assert.equal(helpEvents.length, 1, 'help-answered emitted exactly once');

    // Click direct jump button -> opens backup panel + highlights export button without auto-clicking
    bar.helpJumpBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(backupPanel.hidden, false, 'jump button opens target panel');
    assert.equal(exportBtn.classList.contains(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS), true);
    assert.equal(exportClicks, 0, 'jump button never auto-clicks sensitive export button');

    bar.destroy();
    clearVoiceOsConfirmHighlight();
  });

  it('keeps Thinking... perceptible for minThinkingMs and skips delay under prefers-reduced-motion', async () => {
    setLocale('en');
    const envNormal = createIntegrationEnv({ reducedMotion: false });
    envNormal.win.__microRitualUI = { startBreath() {} };
    installVoiceOsRuntime({ window: envNormal.win, document: envNormal.doc });

    const barNormal = new GlobalVoiceOsBarUI({
      mountParent: envNormal.body,
      doc: envNormal.doc,
      win: envNormal.win,
      minThinkingMs: 60
    });
    barNormal.open();

    const t0 = Date.now();
    const pending = barNormal.submitText('Start a 5 minute breathing session', 'text');
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(barNormal.root.dataset.voiceOsState, 'thinking');
    await pending;
    assert.ok(Date.now() - t0 >= 45, 'minThinkingMs keeps Thinking... perceptible');
    assert.equal(barNormal.root.dataset.voiceOsState, 'executed');
    barNormal.destroy();

    // prefers-reduced-motion skips the minimum window
    const envReduced = createIntegrationEnv({ reducedMotion: true });
    envReduced.win.__microRitualUI = { startBreath() {} };
    installVoiceOsRuntime({ window: envReduced.win, document: envReduced.doc });
    const barReduced = new GlobalVoiceOsBarUI({
      mountParent: envReduced.body,
      doc: envReduced.doc,
      win: envReduced.win
    });
    barReduced.open();
    const t1 = Date.now();
    await barReduced.submitText('Start a 5 minute breathing session', 'text');
    assert.ok(Date.now() - t1 < 120, 'reduced-motion skips 200ms Thinking... delay');
    assert.equal(barReduced.root.dataset.voiceOsState, 'executed');
    barReduced.destroy();
  });

  it('first-visit guide yields to visible welcome banner and appears once banner hides or fades out, respecting T139 mute', () => {
    const { doc, win, body, localStorage, sessionStorage } = createIntegrationEnv({ muted: true });

    const banner = createFakeElement('div');
    banner.id = 'in-app-reminder-banner';
    banner.className = 'in-app-reminder-banner is-visible';
    banner.hidden = false;
    body.appendChild(banner);

    const timers = new Map();
    let seq = 0;
    const tick = () => {
      const entries = [...timers.entries()];
      timers.clear();
      for (const [, fn] of entries) fn();
    };

    const spoken = [];
    const guide = initVoiceOsFirstVisitGuide({
      window: win,
      document: doc,
      storage: localStorage,
      localStorage,
      sessionStorage,
      setTimeoutFn: (fn) => {
        const id = ++seq;
        timers.set(id, fn);
        return id;
      },
      clearTimeoutFn: (id) => timers.delete(id),
      speakSystemTts: (payload) => {
        spoken.push(payload.text);
        return true;
      },
      stopSystemTts: () => {},
      lipSync: { speaking: false, start() {}, stop() {} }
    });

    // While banner has is-visible, guide yields
    tick();
    tick();
    assert.equal(guide.hasShownThisSession(), false);
    assert.equal(doc.getElementById(VOICE_OS_GUIDE_ID), null);

    // Banner loses is-visible (fade-out / CSS-hidden even before hidden=true) -> guide appears after settle tick
    banner.classList.remove('is-visible');
    tick();
    tick();
    assert.equal(guide.hasShownThisSession(), true);
    assert.ok(doc.getElementById(VOICE_OS_GUIDE_ID), 'first-visit guide must mount after banner yields');
    assert.equal(spoken.length, 0, 'T139 mute silences first-visit guide speech');

    guide.dismiss();
    assert.equal(doc.getElementById(VOICE_OS_GUIDE_ID), null);
    guide.destroy();
  });
});

describe('SC-06a, SC-06b & SC-08 Voice OS auto-close, consecutive panel handoff, and knowledge routing', () => {
  function mkEl(tag, opts = {}) {
    const el = createFakeElement(tag);
    if (opts.id) el.id = opts.id;
    if (opts.className) {
      el.className = opts.className;
      for (const c of opts.className.split(/\s+/).filter(Boolean)) el.classList.add(c);
    }
    if (opts.hidden !== undefined) el.hidden = opts.hidden;
    if (opts.dataset) {
      Object.assign(el.dataset, opts.dataset);
      for (const [k, v] of Object.entries(opts.dataset)) {
        const attr = 'data-' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
        el.setAttribute(attr, String(v));
      }
    }
    return el;
  }

  it('SC-06a: auto-closes Voice OS bar on safe & confirm-guided execution and after help jump, but keeps open on help answer & error', async () => {
    const { win, doc, body } = createIntegrationEnv();
    const sitTrigger = mkEl('button', { id: 'ft-home-v2-skeleton-right-sit-yin' });
    const backupMenuBtn = mkEl('button', { dataset: { proxy: 'local-backup' } });
    const backupPanel = mkEl('section', { id: 'local-practice-data-panel', hidden: true });
    const exportBtn = mkEl('button', { dataset: { testid: 'local-practice-data-export' } });
    backupPanel.appendChild(exportBtn);
    let sitClicks = 0;
    sitTrigger.addEventListener('click', () => { sitClicks += 1; });
    backupMenuBtn.addEventListener('click', () => { backupPanel.hidden = false; });
    body.appendChild(sitTrigger);
    body.appendChild(backupMenuBtn);
    body.appendChild(backupPanel);

    const installed = installVoiceOsRuntime({ window: win, document: doc });
    const bar = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      router: installed.router,
      thinkingMinMs: 0
    });

    bar.open();
    assert.equal(bar.isOpen(), true);
    await bar.submitText('I want a meditation.');
    assert.equal(sitClicks, 1);
    assert.equal(bar.isOpen(), false, 'bar must auto-close after safe command opens panel');

    bar.open();
    await bar.submitText('I want to back up my data');
    assert.equal(backupPanel.hidden, false);
    assert.equal(exportBtn.classList.contains('ft-voice-os-confirm-highlight'), true);
    assert.equal(bar.isOpen(), false, 'bar must auto-close after confirm-guided opens panel');

    bar.open();
    await bar.submitText('How do I back up my data?');
    assert.equal(bar._state, 'help-answered');
    assert.equal(bar.isOpen(), true, 'bar stays open for pure help answer');
    const jumpBtn = bar.root.querySelector('[data-testid="ft-voice-os-help-jump-btn"]');
    assert.ok(jumpBtn && !jumpBtn.hidden, 'help answer renders direct jump button');
    jumpBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(bar.isOpen(), false, 'clicking direct jump button auto-closes bar');

    bar.open();
    await bar.submitText('zzzz completely unknown query');
    assert.equal(bar.isOpen(), true, 'bar stays open on unmatched help fallback');

    bar.destroy();
  });

  it('SC-06b: consecutive command (meditation -> back up my data) dismisses Quiet sit overlay before opening Backup & restore', async () => {
    resetOverlayEscapeStackForTests();
    const { win, doc, body } = createIntegrationEnv();
    const sitTrigger = mkEl('button', { id: 'ft-home-v2-skeleton-right-sit-yin' });
    const sitOverlay = mkEl('div', { id: 'simple-sit-overlay', hidden: true });
    const sitCloseBtn = mkEl('button', { className: 'simple-sit-close' });
    sitOverlay.appendChild(sitCloseBtn);

    let popSitEscape = null;
    const closeSit = () => {
      sitOverlay.hidden = true;
      popSitEscape?.();
      popSitEscape = null;
    };
    sitCloseBtn.addEventListener('click', closeSit);
    sitTrigger.addEventListener('click', () => {
      sitOverlay.hidden = false;
      popSitEscape = pushOverlayEscapeLayer({ id: 'simple-sit-overlay', dismiss: closeSit });
    });

    const backupMenuBtn = mkEl('button', { dataset: { proxy: 'local-backup' } });
    const backupPanel = mkEl('section', { id: 'local-practice-data-panel', hidden: true });
    const exportBtn = mkEl('button', { dataset: { testid: 'local-practice-data-export' } });
    backupPanel.appendChild(exportBtn);
    backupMenuBtn.addEventListener('click', () => { backupPanel.hidden = false; });

    body.appendChild(sitTrigger);
    body.appendChild(sitOverlay);
    body.appendChild(backupMenuBtn);
    body.appendChild(backupPanel);

    const installed = installVoiceOsRuntime({ window: win, document: doc });
    const bar = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      router: installed.router,
      thinkingMinMs: 0
    });

    bar.open();
    await bar.submitText('do some meditation');
    assert.equal(sitOverlay.hidden, false, 'Quiet sit opened first');
    assert.equal(bar.isOpen(), false);

    bar.open();
    await bar.submitText('I want to back up my data');
    assert.equal(sitOverlay.hidden, true, 'Quiet sit must be dismissed before Backup & restore opens');
    assert.equal(backupPanel.hidden, false, 'Backup & restore must be open and visible');
    assert.equal(exportBtn.classList.contains('ft-voice-os-confirm-highlight'), true);
    assert.equal(bar.isOpen(), false);

    bar.destroy();
    resetOverlayEscapeStackForTests();
  });

  it('SC-08: Quiet Practice Notes (EN/JA/ZH) + Account Hub + Hot Keys + iCloud Drive Backup route in Voice OS & hit Help Center', async () => {
    const { win, doc, body } = createIntegrationEnv();
    const circleCard = mkEl('div', { id: 'ft-home-v2-left-quiet-circle' });
    const openCircleBtn = mkEl('button', { dataset: { qc: 'open-circle', proxy: 'focus-circle' } });
    circleCard.appendChild(openCircleBtn);
    const notesSection = mkEl('section', { className: 'qpn-board', dataset: { testid: 'quiet-practice-notes' } });
    let circleOpened = 0;
    let notesScrolled = 0;
    notesSection.scrollIntoView = () => { notesScrolled += 1; };
    openCircleBtn.addEventListener('click', () => {
      circleOpened += 1;
      if (!notesSection.parentElement) body.appendChild(notesSection);
    });
    body.appendChild(circleCard);

    const installed = installVoiceOsRuntime({ window: win, document: doc });

    for (const phrase of ['Quiet Practice Notes', 'practice notes', '静かな練習ノート', '共修手记']) {
      const routed = await installed.router.route(phrase);
      assert.equal(routed.kind, 'command', phrase);
      assert.equal(routed.commandId, 'quiet-practice-notes.open', phrase);
      const hc = searchHelpCenterAskCards(phrase);
      assert.equal(hc.articleIds[0], 'KB-FUNC-0069', `Help Center search for ${phrase}`);
    }

    const execRes = await installed.router.execute('quiet-practice-notes.open', {});
    assert.equal(execRes.ok, true);
    assert.equal(circleOpened, 1);
    assert.equal(notesScrolled, 1);

    const auditCases = [
      { q: 'Account Hub', cmd: 'account.membership', kb: 'KB-FUNC-0055' },
      { q: 'アカウントハブ', cmd: 'account.membership', kb: 'KB-FUNC-0055' },
      { q: '账号中心', cmd: 'account.membership', kb: 'KB-FUNC-0055' },
      { q: 'Hot Keys', cmd: 'hot-keys.open', kb: 'KB-FUNC-0068' },
      { q: 'ショートカット一覧', cmd: 'hot-keys.open', kb: 'KB-FUNC-0068' },
      { q: '快捷键', cmd: 'hot-keys.open', kb: 'KB-FUNC-0068' },
      { q: 'iCloud Drive Backup', cmd: 'backup.icloud', kb: 'KB-FUNC-0003' },
      { q: 'iCloud バックアップ', cmd: 'backup.icloud', kb: 'KB-FUNC-0003' },
      { q: 'iCloud 自动备份', cmd: 'backup.icloud', kb: 'KB-FUNC-0003' }
    ];
    for (const row of auditCases) {
      const routed = await installed.router.route(row.q);
      assert.equal(routed.commandId, row.cmd, `Voice OS route for ${row.q}`);
      const hc = searchHelpCenterAskCards(row.q);
      assert.equal(hc.articleIds[0], row.kb, `Help Center search for ${row.q}`);
    }
  });
});
