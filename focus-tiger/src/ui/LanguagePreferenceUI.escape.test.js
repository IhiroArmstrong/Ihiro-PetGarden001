/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { installNotifMembershipDataDom } from './notifMembershipDataEdgeGuardDom.helper.mjs';

let env = installNotifMembershipDataDom();
const { LanguagePreferenceUI } = await import('./LanguagePreferenceUI.js');
const {
  adoptPreferencePanelIntoSheet,
  releasePreferencePanelFromSheet,
  requestClosePreferencePanel
} = await import('../core/preferenceSheetEmbed.js');
const escape = await import('../core/overlayEscapeStack.js');
const { WideIdleMoreMenu } = await import('./WideIdleMoreMenu.js');
const { NarrowIdleShell } = await import('./NarrowIdleShell.js');
const { setLocale } = await import('../locales/i18n.js');

let uiList = [];
function setup(t) {
  escape.resetOverlayEscapeStackForTests();
  env = installNotifMembershipDataDom();
  setLocale('en', { persist: false });
  uiList = [];
  t.after(() => {
    for (const ui of uiList) ui.destroy();
    escape.resetOverlayEscapeStackForTests();
  });
  let closes = 0;
  const ui = new LanguagePreferenceUI(env.doc.body, { onClose: () => { closes += 1; } });
  uiList.push(ui);
  return { ...env, ui, closes: () => closes };
}

function key(f, name = 'Escape', target = f.doc) {
  const ev = {
    type: 'keydown',
    key: name,
    target,
    defaultPrevented: false,
    stopped: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.stopped = true; },
    stopImmediatePropagation() { this.stopped = true; this.immediate = true; }
  };
  const emit = (node, capture) => {
    if (ev.immediate) return;
    for (const fn of [...(node._ls.get('keydown' + (capture ? ':c' : '')) || [])]) {
      fn.call(node, ev);
      if (ev.immediate) break;
    }
  };
  emit(f.win, true);
  if (!ev.stopped) emit(f.doc, true);
  const path = [];
  for (let n = target; n && n !== f.doc; n = n.parentNode) path.push(n);
  for (const n of [...path].reverse()) {
    if (!ev.stopped) emit(n, true);
  }
  for (const n of path) {
    if (!ev.stopped) emit(n, false);
  }
  if (!ev.stopped) emit(f.doc, false);
  if (!ev.stopped) emit(f.win, false);
  return ev;
}

function parentKeyListener(f) {
  let received = 0;
  const onKey = (e) => { if (e.key === 'Escape') received += 1; };
  f.doc.addEventListener('keydown', onKey);
  f.win.addEventListener('keydown', onKey);
  return () => received;
}

test('Escape closes the standalone Language panel and stops propagation to the parent', (t) => {
  const f = setup(t);
  let parentOpen = true;
  escape.pushOverlayEscapeLayer({ id: 'parent', dismiss: () => { parentOpen = false; } });
  const received = parentKeyListener(f);
  f.ui.openPanel();
  const ev = key(f, 'Escape', f.ui.listEl);
  assert.equal(f.ui.isOpen(), false);
  assert.equal(f.ui.root.hidden, true);
  assert.equal(f.closes(), 1);
  assert.equal(ev.defaultPrevented, true);
  assert.equal(ev.stopped, true);
  assert.equal(received(), 0);
  assert.equal(parentOpen, true);
  assert.deepEqual(escape.peekOverlayEscapeStackIds(), ['parent']);

  key(f);
  assert.equal(parentOpen, false);
});

test('non-Escape keys leave Language open; a higher overlay keeps Escape priority', (t) => {
  const f = setup(t);
  f.ui.openPanel();
  for (const name of ['Enter', 'Tab', 'ArrowDown', 'a', ' ']) {
    const ev = key(f, name, f.ui.listEl);
    assert.equal(ev.defaultPrevented, false);
    assert.equal(ev.stopped, false);
    assert.equal(f.ui.isOpen(), true);
  }
  let higherOpen = true;
  let pop;
  pop = escape.pushOverlayEscapeLayer({
    id: 'higher-dialog',
    dismiss: () => { higherOpen = false; pop(); }
  });
  const ev = key(f);
  assert.equal(higherOpen, false);
  assert.equal(f.ui.isOpen(), true);
  assert.equal(ev.defaultPrevented, true);
  key(f);
  assert.equal(f.ui.isOpen(), false);
});

for (const kind of ['wide', 'narrow']) {
  test('Escape returns the ' + kind + ' embedded Language panel to its parent Preferences list', (t) => {
    const f = setup(t);
    const { doc, ui } = f;
    const make = (tag, className = '') => {
      const el = doc.createElement(tag);
      el.className = className;
      return el;
    };
    const host = make('div', kind === 'wide' ? 'ft-wide-more__menu' : 'ft-narrow-sheet');
    if (kind === 'wide') host.id = 'ft-wide-more-menu';
    doc.body.appendChild(host);
    const list = make('ul');
    const row = make('button');
    row.setAttribute('data-proxy', 'language');
    list.appendChild(row);
    const slot = make('div', 'ft-pref-sheet-page');
    const back = make('button', 'ft-pref-sheet-back');
    host.append(back, list, slot);

    const proto = kind === 'wide' ? WideIdleMoreMenu.prototype : NarrowIdleShell.prototype;
    const parent = Object.create(proto);
    Object.assign(parent, {
      listEl: list,
      prefPageSlot: slot,
      prefBack: back,
      _menuOpen: true,
      _refreshItems() {},
      _positionGroupSheet() {}
    });
    back.addEventListener('click', () => parent._exitPreferencePage());
    escape.pushOverlayEscapeLayer({
      id: kind + '-parent',
      dismiss: () => { host.hidden = true; }
    });
    parent._enterPreferencePage('language');
    ui.openPanel();
    adoptPreferencePanelIntoSheet(ui.panel, slot);
    assert.equal(ui.panel.parentNode, slot);
    ui.listEl.focus();
    const received = parentKeyListener(f);

    const ev = key(f, 'Escape', ui.listEl);
    assert.equal(ev.defaultPrevented, true);
    assert.equal(received(), 0);
    assert.equal(ui.isOpen(), false);
    assert.equal(f.closes(), 1);
    assert.equal(ui.panel.parentNode, ui.root);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.panel.dataset.prefSheetEmbed, undefined);
    assert.equal(slot.hidden, true);
    assert.equal(list.hidden, false);
    assert.equal(back.hidden, true);
    assert.equal(host.hidden, false);
    assert.equal(parent._prefPage, null);
    assert.equal(doc.activeElement, row);
    assert.deepEqual(escape.peekOverlayEscapeStackIds(), [kind + '-parent']);
    assert.equal(f.win.listenerCount('keydown'), 1);

    key(f);
    assert.equal(host.hidden, true);
  });
}

test('closing and destroying Language removes its keydown listener without duplicates', (t) => {
  const f = setup(t);
  const { ui, win, doc } = f;
  assert.equal(win.listenerCount('keydown'), 0);
  ui.openPanel();
  ui.openPanel();
  assert.equal(win.listenerCount('keydown'), 1);
  ui.closeBtn.click();
  assert.equal(win.listenerCount('keydown'), 0);
  assert.deepEqual(escape.peekOverlayEscapeStackIds(), []);

  const closedEvent = key(f);
  assert.equal(closedEvent.defaultPrevented, false);
  assert.equal(closedEvent.stopped, false);

  ui.openPanel();
  assert.equal(win.listenerCount('keydown'), 1);
  key(f);
  assert.equal(win.listenerCount('keydown'), 0);

  ui.openPanel();
  const slot = doc.createElement('div');
  doc.body.appendChild(slot);
  adoptPreferencePanelIntoSheet(ui.panel, slot);
  // The offline DOM does not implement the parent's id-suffix selector.
  const query = ui.panel.querySelector.bind(ui.panel);
  ui.panel.querySelector = (sel) =>
    sel.startsWith('button[id$="-close"]') ? ui.closeBtn : query(sel);
  requestClosePreferencePanel('language');
  releasePreferencePanelFromSheet(ui.panel);
  assert.equal(win.listenerCount('keydown'), 0);

  ui.openPanel();
  adoptPreferencePanelIntoSheet(ui.panel, slot);
  ui.destroy();
  ui.destroy();
  assert.equal(win.listenerCount('keydown'), 0);
  assert.deepEqual(escape.peekOverlayEscapeStackIds(), []);
  assert.equal(ui.panel.isConnected, false);
  assert.equal(key(f).defaultPrevented, false);
});
