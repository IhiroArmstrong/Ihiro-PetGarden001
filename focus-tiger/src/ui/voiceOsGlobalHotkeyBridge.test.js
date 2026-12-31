/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  installVoiceOsGlobalHotkeyBridge,
  summonVoiceOsBar
} from './voiceOsGlobalHotkeyBridge.js';

function makeWin({ open = false, listening = false, muted = false, withTopBar = true } = {}) {
  const events = [];
  const mk = () => {
    const attrs = new Map();
    const classes = new Set();
    return {
      clicks: 0,
      hidden: true,
      attrs,
      classList: { contains: (c) => classes.has(c) },
      classes,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      click() {
        this.clicks += 1;
      }
    };
  };
  const top = mk();
  top.setAttribute('aria-expanded', open ? 'true' : 'false');
  const bar = mk();
  bar.hidden = !open;
  const mic = mk();
  mic.setAttribute('aria-pressed', listening ? 'true' : 'false');
  const topClickOrig = top.click;
  top.click = function () {
    topClickOrig.call(this);
    const nowOpen = this.getAttribute('aria-expanded') !== 'true';
    this.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
    bar.hidden = !nowOpen;
  };
  const micClickOrig = mic.click;
  mic.click = function () {
    micClickOrig.call(this);
    const on = this.getAttribute('aria-pressed') !== 'true';
    this.setAttribute('aria-pressed', on ? 'true' : 'false');
  };
  const doc = {
    querySelector(sel) {
      if (sel === '[data-testid="ft-home-v2-topbar-voice-os"]') return withTopBar ? top : null;
      if (sel === '#ft-global-voice-os-bar') return bar;
      if (sel === '[data-testid="ft-voice-os-mic-btn"]') return bar.hidden ? null : mic;
      return null;
    }
  };
  const win = {
    document: doc,
    events,
    localStorage: {
      getItem: () => null
    },
    CustomEvent: class {
      constructor(type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
    dispatchEvent(ev) {
      events.push(ev);
      return true;
    }
  };
  return { win, top, bar, mic, muted };
}

describe('voiceOsGlobalHotkeyBridge summon', () => {
  it('dispatches summon and opens a closed bar; the bar itself starts listening', () => {
    const { win, top, mic } = makeWin();
    const res = summonVoiceOsBar(win);
    assert.equal(win.events.length, 1);
    assert.equal(win.events[0].type, 'samatia:voice-os-event');
    assert.deepEqual(win.events[0].detail, {
      type: 'summon',
      autoListen: true,
      source: 'global-shortcut'
    });
    assert.equal(top.clicks, 1);
    assert.equal(res.opened, true);
    // The mounted bar handles summon (open + listen / typing fallback) itself,
    // so the bridge must not click the mic and risk toggling listening off.
    assert.equal(mic.clicks, 0);
    assert.equal(res.startedListening, false);
  });

  it('does not toggle an already open bar closed and does not restart listening', () => {
    const { win, top, mic } = makeWin({ open: true, listening: true });
    const res = summonVoiceOsBar(win);
    assert.equal(top.clicks, 0);
    assert.equal(mic.clicks, 0);
    assert.equal(res.opened, true);
  });

  it('opens an already-created closed bar without stopping anything, and tolerates missing elements', () => {
    const { win } = makeWin({ withTopBar: false });
    const res = summonVoiceOsBar(win);
    assert.equal(res.clickedTopBar, false);
    assert.equal(win.events[0].detail.type, 'summon');
  });
});

describe('installVoiceOsGlobalHotkeyBridge', () => {
  it('degrades silently on web without the desktop bridge', () => {
    const handle = installVoiceOsGlobalHotkeyBridge({ document: {} });
    assert.equal(handle.installed, false);
    handle.destroy();
  });

  it('subscribes to the desktop trigger and destroy removes the listener', () => {
    const { win, top } = makeWin();
    let cb = null;
    let removed = 0;
    win.desktopShell = {
      isDesktop: true,
      onVoiceOsHotkeyTrigger: (fn) => {
        cb = fn;
        return () => {
          removed += 1;
        };
      }
    };
    const handle = installVoiceOsGlobalHotkeyBridge(win);
    assert.equal(handle.installed, true);
    cb({ source: 'global-shortcut', autoListen: true });
    assert.equal(top.clicks, 1);
    handle.destroy();
    assert.equal(removed, 1);
  });
});
