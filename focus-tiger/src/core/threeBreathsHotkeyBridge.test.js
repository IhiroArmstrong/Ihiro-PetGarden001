/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_THREE_BREATHS_ACCELERATOR,
  canUseThreeBreathsHotkey,
  readThreeBreathsHotkey,
  writeThreeBreathsHotkey,
  normalizeThreeBreathsReason,
  threeBreathsHotkeyStatusKey
} from './threeBreathsHotkeyBridge.js';

function desktop(overrides = {}) {
  return {
    desktopShell: {
      isDesktop: true,
      getThreeBreathsHotkey: async () => ({
        accelerator: DEFAULT_THREE_BREATHS_ACCELERATOR,
        registered: true,
        available: true
      }),
      setThreeBreathsHotkey: async (accelerator) => ({
        ok: true,
        accelerator,
        registered: true,
        reason: 'ok',
        saved: true,
        available: true
      }),
      ...overrides
    }
  };
}

describe('threeBreathsHotkeyBridge', () => {
  it('default is Command+Control+Shift+B', () => {
    assert.equal(DEFAULT_THREE_BREATHS_ACCELERATOR, 'Command+Control+Shift+B');
  });

  it('is unavailable on the website and on desktop builds without the handlers', () => {
    assert.equal(canUseThreeBreathsHotkey({}), false);
    assert.equal(canUseThreeBreathsHotkey({ desktopShell: { isDesktop: true } }), false);
    assert.equal(
      canUseThreeBreathsHotkey({
        desktopShell: { isDesktop: false, getThreeBreathsHotkey() {}, setThreeBreathsHotkey() {} }
      }),
      false
    );
  });

  it('is available via desktopShell or the focusTigerDesktop alias', () => {
    assert.equal(canUseThreeBreathsHotkey(desktop()), true);
    const d = desktop();
    assert.equal(
      canUseThreeBreathsHotkey({ focusTigerDesktop: d.desktopShell }),
      true
    );
  });

  it('reads the current shortcut and falls back cleanly on web', async () => {
    const snap = await readThreeBreathsHotkey(desktop());
    assert.equal(snap.accelerator, 'Command+Control+Shift+B');
    assert.equal(snap.registered, true);
    assert.equal(snap.available, true);
    const web = await readThreeBreathsHotkey({});
    assert.equal(web.available, false);
    assert.equal(web.reason, 'unavailable');
    assert.equal(web.accelerator, 'Command+Control+Shift+B');
  });

  it('reports non-macOS desktop (available:false) as unavailable', async () => {
    const snap = await readThreeBreathsHotkey(
      desktop({
        getThreeBreathsHotkey: async () => ({
          accelerator: 'Command+Control+Shift+B',
          registered: false,
          available: false
        })
      })
    );
    assert.equal(snap.available, false);
    assert.equal(snap.reason, 'unavailable');
  });

  it('writes a custom shortcut', async () => {
    const res = await writeThreeBreathsHotkey('Command+Control+Shift+K', desktop());
    assert.equal(res.ok, true);
    assert.equal(res.accelerator, 'Command+Control+Shift+K');
    assert.equal(res.saved, true);
  });

  it('maps conflict / reserved / invalid reasons and error field, never raw text', async () => {
    for (const [reason, expected] of [
      ['sit-hotkey-conflict', 'sit-hotkey-conflict'],
      ['control-option', 'control-option'],
      ['t10-reserved', 't10-reserved'],
      ['invalid', 'invalid'],
      ['empty', 'empty'],
      ['register-failed', 'register-failed']
    ]) {
      const res = await writeThreeBreathsHotkey(
        'X',
        desktop({
          setThreeBreathsHotkey: async () => ({
            ok: false,
            accelerator: 'Command+Control+Shift+B',
            registered: true,
            reason,
            saved: false,
            available: true
          })
        })
      );
      assert.equal(res.reason, expected);
    }
    const viaError = await writeThreeBreathsHotkey(
      'X',
      desktop({
        setThreeBreathsHotkey: async () => ({ ok: false, error: 'sit-hotkey-conflict' })
      })
    );
    assert.equal(viaError.reason, 'sit-hotkey-conflict');
    const raw = await writeThreeBreathsHotkey(
      'X',
      desktop({
        setThreeBreathsHotkey: async () => ({
          ok: false,
          error: "Error invoking remote method 'desktop:three-breaths-hotkey-set'"
        })
      })
    );
    assert.equal(raw.reason, 'invalid');
  });

  it('turns exceptions into register-failed and web writes into unavailable', async () => {
    const thrown = await writeThreeBreathsHotkey(
      'X',
      desktop({
        setThreeBreathsHotkey: async () => {
          throw new Error('boom');
        }
      })
    );
    assert.equal(thrown.reason, 'register-failed');
    const web = await writeThreeBreathsHotkey('X', {});
    assert.equal(web.reason, 'unavailable');
    assert.equal(web.available, false);
  });

  it('status keys are gentle locale keys for every reason', () => {
    assert.equal(normalizeThreeBreathsReason('weird stack'), 'register-failed');
    for (const r of ['ok', 'sit-hotkey-conflict', 'control-option', 't10-reserved', 'invalid', 'unavailable', 'register-failed']) {
      assert.match(threeBreathsHotkeyStatusKey(r), /^THREE_BREATHS_HOTKEY_/);
    }
  });
});
