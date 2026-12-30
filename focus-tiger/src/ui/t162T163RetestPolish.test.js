
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T162/T163 retest polish: collapsed-ancestor highlight, T163 summon keep-open,
// hotkey card shortcut display + placement, JA help matching, Thinking window.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  expandCollapsedAncestors,
  highlightVoiceOsConfirmTarget,
  VOICE_OS_CONFIRM_HIGHLIGHT_CLASS
} from './globalVoiceOsHighlight.js';
import { GlobalVoiceOsBarUI, VOICE_OS_DEFAULT_MIN_THINKING_MS } from './GlobalVoiceOsBarUI.js';
import { summonVoiceOsBar } from './voiceOsGlobalHotkeyBridge.js';
import { formatVoiceOsAcceleratorForDisplay } from './VoiceOsHotkeyPreferenceUI.js';
import { createVoiceOsIntentRouter } from '../core/voiceOsIntentRouter.js';

function el(tag) {
  const node = {
    tagName: tag.toUpperCase(),
    id: '',
    hidden: false,
    open: undefined,
    className: '',
    dataset: {},
    attributes: {},
    children: [],
    parentElement: null,
    listeners: {},
    clickCount: 0,
    focused: false,
    style: {},
    ownerDocument: null
  };
  const classes = () => new Set(node.className.split(/\s+/).filter(Boolean));
  node.classList = {
    add: (c) => { const s = classes(); s.add(c); node.className = [...s].join(' '); },
    remove: (c) => { const s = classes(); s.delete(c); node.className = [...s].join(' '); },
    contains: (c) => classes().has(c),
    toggle: (c, f) => { const on = f === undefined ? !classes().has(c) : Boolean(f); if (on) node.classList.add(c); else node.classList.remove(c); return on; }
  };
  node.setAttribute = (k, v) => { node.attributes[k] = String(v); };
  node.getAttribute = (k) => (k in node.attributes ? node.attributes[k] : null);
  node.append = (...kids) => { for (const k of kids) { k.parentElement = node; node.children.push(k); } };
  node.appendChild = (k) => { node.append(k); return k; };
  node.contains = (other) => { let n = other; while (n) { if (n === node) return true; n = n.parentElement; } return false; };
  node.addEventListener = (t, fn) => { (node.listeners[t] ||= []).push(fn); };
  node.removeEventListener = (t, fn) => { node.listeners[t] = (node.listeners[t] || []).filter((f) => f !== fn); };
  node.click = () => { node.clickCount += 1; for (const fn of [...(node.listeners.click || [])]) fn({}); };
  node.focus = () => { node.focused = true; };
  node.remove = () => {};
  const walk = (n, sel, acc) => {
    for (const c of n.children) {
      if (match(c, sel)) acc.push(c);
      walk(c, sel, acc);
    }
  };
  node.querySelector = (sel) => { const acc = []; walk(node, sel, acc); return acc[0] ?? null; };
  node.querySelectorAll = (sel) => { const acc = []; walk(node, sel, acc); return acc; };
  return node;
}

function match(node, sel) {
  const s = sel.trim();
  let m = s.match(/^\[data-testid="([^"]+)"\]$/);
  if (m) return node.dataset.testid === m[1];
  m = s.match(/^\[aria-controls="([^"]+)"\]\[aria-expanded="false"\]$/);
  if (m) return node.getAttribute('aria-controls') === m[1] && node.getAttribute('aria-expanded') === 'false';
  if (s === '[aria-expanded="false"]') return node.getAttribute('aria-expanded') === 'false';
  if (s.startsWith('#')) return node.id === s.slice(1);
  return false;
}

function makeDoc(body) {
  return {
    body,
    createElement: (t) => el(t),
    getElementById: (id) => body.querySelector('#' + id),
    querySelector: (sel) => (match(body, sel) ? body : body.querySelector(sel)),
    querySelectorAll: (sel) => body.querySelectorAll(sel),
    addEventListener() {},
    removeEventListener() {}
  };
}

function makeWin() {
  const listeners = {};
  const events = [];
  return {
    events,
    innerWidth: 1440,
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] || []).filter((f) => f !== fn); },
    dispatchEvent(ev) { events.push(ev); for (const fn of [...(listeners[ev.type] || [])]) fn(ev); return true; },
    localStorage: { getItem: () => null, setItem() {} }
  };
}

describe('P1-1 collapsed ancestors expand before highlight', () => {
  it('opens the collapsed Export data card via its header toggle, never clicking the export button', () => {
    const body = el('body');
    const doc = makeDoc(body);
    const card = el('div');
    const head = el('button');
    head.dataset.testid = 'local-practice-data-export-head';
    head.setAttribute('aria-expanded', 'false');
    const cardBody = el('div');
    cardBody.hidden = true;
    const exportBtn = el('button');
    exportBtn.dataset.testid = 'local-practice-data-export';
    let expandedState = false;
    head.addEventListener('click', () => {
      expandedState = !expandedState;
      cardBody.hidden = !expandedState;
      head.setAttribute('aria-expanded', expandedState ? 'true' : 'false');
    });
    cardBody.append(exportBtn);
    card.append(head, cardBody);
    body.append(card);
    for (const n of [card, head, cardBody, exportBtn]) n.ownerDocument = doc;

    const handle = highlightVoiceOsConfirmTarget('[data-testid="local-practice-data-export"]', {
      doc,
      win: makeWin(),
      durationMs: 3000
    });
    assert.equal(head.clickCount, 1, 'disclosure header expanded once');
    assert.equal(expandedState, true);
    assert.equal(cardBody.hidden, false, 'collapsed body revealed');
    assert.equal(exportBtn.clickCount, 0, 'target button never auto-clicked');
    assert.equal(exportBtn.classList.contains(VOICE_OS_CONFIRM_HIGHLIGHT_CLASS), true);
    handle.cancel();
  });

  it('opens closed <details> ancestors and leaves already-open sections alone', () => {
    const body = el('body');
    const details = el('details');
    details.open = false;
    const inner = el('button');
    details.append(inner);
    body.append(details);
    assert.equal(expandCollapsedAncestors(inner), 1);
    assert.equal(details.open, true);
    assert.equal(inner.clickCount, 0);

    const card = el('div');
    const head = el('button');
    head.setAttribute('aria-expanded', 'true');
    const cardBody = el('div');
    const btn = el('button');
    cardBody.append(btn);
    card.append(head, cardBody);
    body.append(card);
    assert.equal(expandCollapsedAncestors(btn), 0);
    assert.equal(head.clickCount, 0);
  });
});

describe('P1-2 T163 summon keeps the bar open', () => {
  function setup(getVoiceBridge) {
    const body = el('body');
    const doc = makeDoc(body);
    const win = makeWin();
    const bar = new GlobalVoiceOsBarUI({ mountParent: body, doc, win, getVoiceBridge, minThinkingMs: 0 });
    return { body, doc, win, bar };
  }

  it('summon with no STT bridge keeps bar open, shows calm notice, focuses text input', () => {
    const { win, bar } = setup(() => null);
    bar.close();
    win.dispatchEvent(new win.CustomEvent('samatia:voice-os-event', {
      detail: { type: 'summon', autoListen: true, source: 'global-shortcut' }
    }));
    assert.equal(bar.isOpen(), true);
    assert.equal(bar.root.hidden, false);
    assert.equal(bar.root.dataset.voiceOsState, 'error');
    assert.equal(bar.inputEl.focused, true);
    // second summon does not toggle closed
    win.dispatchEvent(new win.CustomEvent('samatia:voice-os-event', {
      detail: { type: 'summon', autoListen: true, source: 'global-shortcut' }
    }));
    assert.equal(bar.isOpen(), true);
    bar.destroy();
  });

  it('summon with a failing desktop bridge stays open and listens when start succeeds', async () => {
    let starts = 0;
    const failing = { start: async () => { starts += 1; return { ok: false, error: 'nope' }; }, stop: async () => ({ ok: true }) };
    const a = setup(() => failing);
    a.win.dispatchEvent(new a.win.CustomEvent('samatia:voice-os-event', { detail: { type: 'summon', autoListen: true } }));
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(starts, 1);
    assert.equal(a.bar.isOpen(), true);
    assert.equal(a.bar.inputEl.focused, true);
    a.bar.destroy();

    const ok = { start: async () => ({ ok: true }), stop: async () => ({ ok: true }) };
    const b = setup(() => ok);
    b.win.dispatchEvent(new b.win.CustomEvent('samatia:voice-os-event', { detail: { type: 'summon', autoListen: true } }));
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(b.bar.isOpen(), true);
    assert.equal(b.bar.root.dataset.voiceOsState, 'listening');
    b.bar.destroy();
  });

  it('bridge trusts hidden bar over stale aria-expanded and does not double-drive the mic', () => {
    const top = el('button');
    top.dataset.testid = 'ft-home-v2-topbar-voice-os';
    top.setAttribute('aria-expanded', 'true'); // stale
    const barEl = el('div');
    barEl.id = 'ft-global-voice-os-bar';
    barEl.hidden = true;
    const mic = el('button');
    mic.dataset.testid = 'ft-voice-os-mic-btn';
    barEl.append(mic);
    top.addEventListener('click', () => { barEl.hidden = false; });
    const body = el('body');
    body.append(top, barEl);
    const doc = makeDoc(body);
    const win = makeWin();
    win.document = doc;
    const res = summonVoiceOsBar(win, { autoListen: true });
    assert.equal(top.clickCount, 1);
    assert.equal(barEl.hidden, false);
    assert.equal(res.opened, true);
    assert.equal(mic.clickCount, 0, 'bar handles listening itself');
  });
});

describe('P2-3 hotkey display formatting', () => {
  it('formats CommandOrControl+Shift+Y per platform', () => {
    assert.equal(formatVoiceOsAcceleratorForDisplay('CommandOrControl+Shift+Y', true), '⌘⇧Y');
    assert.equal(formatVoiceOsAcceleratorForDisplay('Command+Shift+Y', true), '⌘⇧Y');
    assert.equal(formatVoiceOsAcceleratorForDisplay('CommandOrControl+Shift+Y', false), 'Ctrl+Shift+Y');
  });
});

describe('P2-2 JA help questions', () => {
  it('returns matched JA help answers instead of the fallback', async () => {
    const router = createVoiceOsIntentRouter();
    for (const q of [
      'バックアップはどうやるの？',
      'バックアップの方法',
      'データ移行',
      '同期はどうやるの？',
      'ミュートにするには？',
      '消音の方法',
      '呼吸のやり方は？',
      '深呼吸はどうやるの？',
      'Thought Dropとは？',
      '思いをつぶやく方法',
      '記録はどうやるの？'
    ]) {
      const res = await router.route(q, { locale: 'ja', skipLocalAi: true });
      assert.equal(res.kind, 'answer', q);
      assert.equal(res.matched, true, q);
      assert.doesNotMatch(String(res.answerText), /見つかりませんでした/, q);
    }
    const backup = await router.route('バックアップはどうやるの？', { locale: 'ja', skipLocalAi: true });
    assert.equal(backup.actionCommandId, 'backup.local');
    assert.ok(backup.actionLabel);
    const cmd = await router.route('バックアップして', { locale: 'ja', skipLocalAi: true });
    assert.equal(cmd.kind, 'command');
  });
});

describe('P2-1 Thinking minimum window', () => {
  it('defaults to 420ms', () => {
    assert.equal(VOICE_OS_DEFAULT_MIN_THINKING_MS, 420);
  });
});
