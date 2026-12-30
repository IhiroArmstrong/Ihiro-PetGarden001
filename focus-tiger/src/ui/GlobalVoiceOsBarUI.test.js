/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, afterEach } from 'node:test';
import { t, setLocale, getLocale } from '../locales/i18n.js';
import {
  GlobalVoiceOsBarUI,
  GLOBAL_VOICE_OS_BAR_ID,
  VOICE_OS_EVENT_NAME
} from './GlobalVoiceOsBarUI.js';
import {
  VOICE_OS_CONFIRM_HIGHLIGHT_CLASS,
  highlightVoiceOsConfirmTarget,
  clearVoiceOsConfirmHighlight
} from './globalVoiceOsHighlight.js';
import { syncHomeLayoutV2TopBar } from './homeLayoutV2TopBar.js';

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, '..', 'styles', 't162-voice-os.css'), 'utf8');

function matchesSelector(node, sel) {
  const s = sel.trim();
  if (s.startsWith('#')) return node.id === s.slice(1);
  if (s.startsWith('[data-testid="') && s.endsWith('"]')) {
    return node.dataset.testid === s.slice('[data-testid="'.length, -2);
  }
  if (s.startsWith('.')) {
    return node.className.split(/\s+/).includes(s.slice(1));
  }
  return false;
}

function walkDom(node, sel, acc) {
  if (matchesSelector(node, sel)) acc.push(node);
  for (const child of node.children) walkDom(child, sel, acc);
}

function createFakeElement(tag) {
  const node = {
    tagName: tag.toUpperCase(),
    id: '',
    type: '',
    value: '',
    placeholder: '',
    className: '',
    hidden: false,
    disabled: false,
    textContent: '',
    innerHTML: '',
    focused: false,
    clickCount: 0,
    dataset: {},
    children: [],
    parentElement: null,
    attributes: {},
    listeners: {}
  };
  const classSet = () => new Set(node.className.split(/\s+/).filter(Boolean));
  const writeClass = (set) => {
    node.className = [...set].join(' ');
  };
  node.classList = {
    add(name) {
      const set = classSet();
      set.add(name);
      writeClass(set);
    },
    remove(name) {
      const set = classSet();
      set.delete(name);
      writeClass(set);
    },
    toggle(name, force) {
      const has = classSet().has(name);
      const on = force === undefined ? !has : Boolean(force);
      if (on) node.classList.add(name);
      else node.classList.remove(name);
      return on;
    },
    contains(name) {
      return classSet().has(name);
    }
  };
  node.setAttribute = (k, v) => {
    node.attributes[k] = String(v);
  };
  node.getAttribute = (k) =>
    Object.prototype.hasOwnProperty.call(node.attributes, k) ? node.attributes[k] : null;
  node.append = (...kids) => {
    for (const kid of kids) {
      kid.parentElement = node;
      node.children.push(kid);
    }
  };
  node.appendChild = (kid) => {
    node.append(kid);
    return kid;
  };
  node.prepend = (...kids) => {
    for (let i = kids.length - 1; i >= 0; i -= 1) {
      kids[i].parentElement = node;
      node.children.unshift(kids[i]);
    }
  };
  node.addEventListener = (type, fn) => {
    (node.listeners[type] ||= []).push(fn);
  };
  node.removeEventListener = (type, fn) => {
    if (!node.listeners[type]) return;
    node.listeners[type] = node.listeners[type].filter((f) => f !== fn);
  };
  node.dispatch = (type, ev = {}) => {
    const list = [...(node.listeners[type] || [])];
    for (const fn of list) fn(ev);
  };
  node.click = () => {
    node.clickCount += 1;
    node.dispatch('click', {});
  };
  node.focus = () => {
    node.focused = true;
  };
  node.remove = () => {
    const parent = node.parentElement;
    if (!parent) return;
    parent.children = parent.children.filter((c) => c !== node);
    node.parentElement = null;
  };
  node.querySelector = (sel) => {
    const acc = [];
    for (const child of node.children) walkDom(child, sel, acc);
    return acc[0] ?? null;
  };
  node.querySelectorAll = (sel) => {
    const acc = [];
    for (const child of node.children) walkDom(child, sel, acc);
    return acc;
  };
  return node;
}

function createFakeEnv() {
  const body = createFakeElement('body');
  const head = createFakeElement('head');
  const winListeners = {};
  const events = [];

  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const doc = {
    body,
    head,
    createElement: (tag) => createFakeElement(tag),
    getElementById: (id) => body.querySelector('#' + id) || head.querySelector('#' + id),
    querySelector: (sel) => body.querySelector(sel),
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  const win = {
    CustomEvent: FakeCustomEvent,
    innerWidth: 1440,
    addEventListener: (type, fn) => {
      (winListeners[type] ||= []).push(fn);
    },
    removeEventListener: (type, fn) => {
      if (!winListeners[type]) return;
      winListeners[type] = winListeners[type].filter((f) => f !== fn);
    },
    dispatchEvent: (ev) => {
      events.push(ev);
      const list = [...(winListeners[ev.type] || [])];
      for (const fn of list) fn(ev);
      return true;
    },
    fireKeyDown: (ev) => {
      const e = {
        key: '',
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        shiftKey: false,
        isComposing: false,
        defaultPrevented: false,
        stopped: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        stopPropagation() {
          this.stopped = true;
        },
        ...ev
      };
      const list = [...(winListeners.keydown || [])];
      for (const fn of list) fn(e);
      return e;
    },
    listenerCount: (type) => (winListeners[type] || []).length
  };

  return { doc, win, body, events };
}

describe('T162-K2 GlobalVoiceOsBarUI', () => {
  const prevLocale = getLocale();

  afterEach(() => {
    clearVoiceOsConfirmHighlight();
    setLocale(prevLocale);
  });

  it('CSS adheres to T161 washi/wood tokens, circadian night, warm ochre-gold primary, and zero raw z-index', () => {
    assert.match(cssSrc, /--washi-surface-strong/);
    assert.match(cssSrc, /--wood-frame-border/);
    assert.match(cssSrc, /data-night-backdrop='true'/);
    assert.match(cssSrc, /data-circadian-period='night'/);
    assert.match(cssSrc, /rgb\(165,\s*130,\s*46\)/);
    assert.match(cssSrc, /#fffaf2/);
    assert.match(cssSrc, /rgba\(255,\s*252,\s*245,\s*0\.78\)/);
    assert.match(cssSrc, /z-index:\s*var\(--z-voice-undo\)/);
    assert.doesNotMatch(cssSrc, /z-index:\s*-?\d+/);
    assert.match(cssSrc, /prefers-reduced-motion:\s*reduce/);
    assert.match(cssSrc, /\.ft-voice-os-confirm-highlight/);
  });

  it('mounts topbar mic button beside help-center (?) and opens the bar on click', () => {
    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    const prevStorage = globalThis.localStorage;
    const { doc, win, body } = createFakeEnv();
    globalThis.document = doc;
    globalThis.window = win;
    globalThis.localStorage = { getItem: () => null, setItem: () => {} };

    try {
      syncHomeLayoutV2TopBar(true);
      const topBar = doc.getElementById('ft-home-v2-skeleton-topbar');
      const persistGroup = topBar.querySelector('[data-testid="ft-home-v2-topbar-persist-group"]');
      const ids = persistGroup.children.map((c) => c.dataset.testid);
      const helpIdx = ids.indexOf('ft-home-v2-topbar-hint-help');
      const voiceIdx = ids.indexOf('ft-home-v2-topbar-voice-os');
      assert.ok(helpIdx >= 0 && voiceIdx === helpIdx + 1, 'mic button mounts in default-visible persistGroup right beside ?');

      const micTrigger = topBar.querySelector('[data-testid="ft-home-v2-topbar-voice-os"]');
      const floatingBar = body.querySelector(`[data-testid="${GLOBAL_VOICE_OS_BAR_ID}"]`);
      assert.ok(floatingBar);
      assert.equal(floatingBar.hidden, true);

      micTrigger.click();
      assert.equal(floatingBar.hidden, false);
      assert.equal(micTrigger.getAttribute('aria-expanded'), 'true');

      micTrigger.click();
      assert.equal(floatingBar.hidden, true);
      assert.equal(micTrigger.getAttribute('aria-expanded'), 'false');
    } finally {
      syncHomeLayoutV2TopBar(false);
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
      globalThis.localStorage = prevStorage;
    }
  });

  it('opens/toggles via Cmd+K / Ctrl+K and closes on Esc while stopping active voice session', async () => {
    const { doc, win, body } = createFakeEnv();
    let stopCalls = 0;
    const fakeBridge = {
      start: async () => ({ ok: true }),
      stop: async () => {
        stopCalls += 1;
        return { ok: true, transcript: '' };
      },
      onStatus: () => () => {}
    };

    const ui = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      getVoiceBridge: () => fakeBridge
    });

    assert.equal(ui.isOpen(), false);
    const cmdK = win.fireKeyDown({ key: 'k', metaKey: true });
    assert.equal(cmdK.defaultPrevented, true);
    assert.equal(ui.isOpen(), true);

    ui.micBtn.click();
    await Promise.resolve();
    assert.equal(ui.root.dataset.voiceOsState, 'listening');

    const esc = win.fireKeyDown({ key: 'Escape' });
    assert.equal(esc.defaultPrevented, true);
    assert.equal(ui.isOpen(), false);
    await Promise.resolve();
    assert.equal(stopCalls, 1);

    const ctrlK = win.fireKeyDown({ key: 'K', ctrlKey: true });
    assert.equal(ctrlK.defaultPrevented, true);
    assert.equal(ui.isOpen(), true);

    ui.destroy();
    assert.equal(win.listenerCount('keydown'), 0);
  });

  it('handles voice partial -> final transcript -> Thinking... -> executed via window router', async () => {
    setLocale('en');
    const { doc, win, body, events } = createFakeEnv();
    let statusCb = null;
    let resolveRoute;
    const routeCalls = [];

    win.__SAMATIA_VOICE_OS_ROUTER__ = {
      route(text, ctx) {
        routeCalls.push({ text, ctx });
        return new Promise((resolve) => {
          resolveRoute = resolve;
        });
      }
    };
    win.__SAMATIA_APP_COMMANDS__ = { openFocus: () => {} };

    const fakeBridge = {
      start: async () => ({ ok: true }),
      stop: async () => ({ ok: true, transcript: 'start 25 minute focus' }),
      onStatus: (cb) => {
        statusCb = cb;
        return () => {
          statusCb = null;
        };
      }
    };

    const ui = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      getVoiceBridge: () => fakeBridge
    });
    ui.open();

    ui.micBtn.click();
    await Promise.resolve();
    assert.equal(ui.root.dataset.voiceOsState, 'listening');

    statusCb({ status: 'listening', partial: 'start 25' });
    assert.equal(ui.transcriptEl.hidden, false);
    assert.equal(ui.transcriptEl.textContent, 'start 25');
    assert.equal(ui.inputEl.value, 'start 25');

    // Stop triggers final transcript -> Thinking...
    const stopPromise = ui._toggleVoiceListening();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(ui.root.dataset.voiceOsState, 'thinking');
    assert.equal(ui.statusTextEl.textContent, t('VOICE_OS_STATUS_THINKING'));
    assert.equal(ui.thinkingDotsEl.hidden, false);
    assert.equal(routeCalls.length, 1);
    assert.equal(routeCalls[0].text, 'start 25 minute focus');
    assert.equal(routeCalls[0].ctx.source, 'voice');
    assert.equal(routeCalls[0].ctx.appCommands, win.__SAMATIA_APP_COMMANDS__);

    resolveRoute({ type: 'executed', command: 'focus.start', message: 'Focus started.' });
    await stopPromise;

    assert.equal(ui.root.dataset.voiceOsState, 'executed');
    assert.equal(ui.statusTextEl.textContent, 'Focus started.');
    const voiceEvents = events
      .filter((e) => e.type === VOICE_OS_EVENT_NAME)
      .map((e) => e.detail.type);
    assert.deepEqual(voiceEvents, ['understood', 'executed']);

    ui.destroy();
  });

  it('confirm-guided highlights target button for 3s, NEVER auto-clicks, and emits maintenance-completed on user click', async () => {
    setLocale('en');
    const { doc, win, body, events } = createFakeEnv();
    const backupBtn = createFakeElement('button');
    backupBtn.dataset.testid = 'account-local-backup-btn';
    body.append(backupBtn);

    const ui = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      router: {
        async route() {
          return {
            type: 'confirm-guided',
            command: 'account.backup.export',
            targetSelector: '[data-testid="account-local-backup-btn"]'
          };
        }
      }
    });
    ui.open();

    await ui.submitText('back up my data', 'text');
    assert.equal(ui.root.dataset.voiceOsState, 'confirm-guided');
    assert.equal(backupBtn.classList.contains(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS), true);
    assert.equal(backupBtn.clickCount, 0, 'MUST NEVER auto-click sensitive maintenance button');

    const beforeClickTypes = events
      .filter((e) => e.type === VOICE_OS_EVENT_NAME)
      .map((e) => e.detail.type);
    assert.deepEqual(beforeClickTypes, ['confirm-guided']);

    // User clicks the highlighted button
    backupBtn.click();
    assert.equal(backupBtn.clickCount, 1);
    assert.equal(backupBtn.classList.contains(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS), false);
    const afterClickTypes = events
      .filter((e) => e.type === VOICE_OS_EVENT_NAME)
      .map((e) => e.detail.type);
    assert.deepEqual(afterClickTypes, ['confirm-guided', 'maintenance-completed']);
    assert.equal(ui.root.dataset.voiceOsState, 'maintenance-completed');

    ui.destroy();
  });

  it('highlightVoiceOsConfirmTarget removes highlight automatically after durationMs', async () => {
    const { doc, win, body } = createFakeEnv();
    const target = createFakeElement('button');
    target.dataset.testid = 'sign-out-btn';
    body.append(target);

    const handle = highlightVoiceOsConfirmTarget('[data-testid="sign-out-btn"]', {
      durationMs: 25,
      completionWindowMs: 40,
      doc,
      win
    });
    assert.equal(target.classList.contains(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS), true);
    assert.equal(target.clickCount, 0);

    await new Promise((r) => setTimeout(r, 45));
    assert.equal(target.classList.contains(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS), false);
    handle.cancel();
  });

  it('help-answered renders gentle short answer + jump button wired to appCommands', async () => {
    setLocale('en');
    const { doc, win, body, events } = createFakeEnv();
    let jumped = false;

    const ui = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win,
      appCommands: {
        openHelpCenter: () => {
          jumped = true;
        }
      },
      router: async () => ({
        type: 'help-answered',
        answer: 'Your reflections stay private on your Mac by default.',
        jumpLabel: 'Open Privacy Guide',
        actionId: 'openHelpCenter'
      })
    });
    ui.open();

    await ui.submitText('where are my notes stored?', 'text');
    assert.equal(ui.root.dataset.voiceOsState, 'help-answered');
    assert.equal(ui.helpCardEl.hidden, false);
    assert.equal(ui.helpAnswerEl.textContent, 'Your reflections stay private on your Mac by default.');
    assert.equal(ui.helpJumpBtn.hidden, false);
    assert.equal(ui.helpJumpBtn.textContent, 'Open Privacy Guide');

    ui.helpJumpBtn.click();
    assert.equal(jumped, true);
    const evTypes = events
      .filter((e) => e.type === VOICE_OS_EVENT_NAME)
      .map((e) => e.detail.type);
    assert.deepEqual(evTypes, ['help-answered']);

    ui.destroy();
  });

  it('degrades gracefully when router is unmounted or throws, and updates copy via setLocale()', async () => {
    setLocale('en');
    const { doc, win, body, events } = createFakeEnv();

    const ui = new GlobalVoiceOsBarUI({
      mountParent: body,
      doc,
      win
    });
    ui.open();

    await ui.submitText('open settings', 'text');
    assert.equal(ui.root.dataset.voiceOsState, 'error');
    assert.equal(ui.statusTextEl.textContent, t('VOICE_OS_ROUTER_UNAVAILABLE'));
    assert.equal(events.at(-1).detail.type, 'error');
    assert.equal(events.at(-1).detail.code, 'router_unavailable');

    // Locale switch updates placeholder, button label, and current localized status
    ui.setLocale('ja');
    assert.equal(ui.sendBtn.textContent, t('VOICE_OS_SEND_LABEL'));
    assert.equal(ui.inputEl.placeholder, t('VOICE_OS_INPUT_PLACEHOLDER'));
    assert.equal(ui.statusTextEl.textContent, t('VOICE_OS_ROUTER_UNAVAILABLE'));

    ui.setLocale('zh');
    assert.equal(ui.sendBtn.textContent, t('VOICE_OS_SEND_LABEL'));
    assert.equal(ui.inputEl.placeholder, t('VOICE_OS_INPUT_PLACEHOLDER'));

    // Voice unavailable in web/test environment degrades calmly without throwing
    ui.micBtn.click();
    await Promise.resolve();
    assert.equal(ui.statusTextEl.textContent, t('VOICE_OS_VOICE_UNAVAILABLE'));
    assert.equal(ui.inputEl.focused, true);

    ui.destroy();
  });
});
