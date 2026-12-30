/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  voiceOsHotkeyCopy,
  voiceOsHotkeyStatusKey,
  canUseVoiceOsHotkey
} from './VoiceOsHotkeyPreferenceUI.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  fs.readFileSync(path.join(here, '../locales/slices/t163-voice-os-global-hotkey.json'), 'utf8')
);

describe('VoiceOsHotkeyPreferenceUI copy', () => {
  it('ships EN / JA / ZH with identical keys and English fallback', () => {
    const keys = Object.keys(slice.en).sort();
    assert.deepEqual(Object.keys(slice.ja).sort(), keys);
    assert.deepEqual(Object.keys(slice.zh).sort(), keys);
    assert.equal(voiceOsHotkeyCopy('VOICE_OS_HOTKEY_PANEL_TITLE', 'en'), slice.en.VOICE_OS_HOTKEY_PANEL_TITLE);
    assert.equal(voiceOsHotkeyCopy('VOICE_OS_HOTKEY_PANEL_TITLE', 'ja'), slice.ja.VOICE_OS_HOTKEY_PANEL_TITLE);
    assert.equal(voiceOsHotkeyCopy('VOICE_OS_HOTKEY_PANEL_TITLE', 'zh'), slice.zh.VOICE_OS_HOTKEY_PANEL_TITLE);
    assert.equal(voiceOsHotkeyCopy('VOICE_OS_HOTKEY_PANEL_TITLE', 'fr'), slice.en.VOICE_OS_HOTKEY_PANEL_TITLE);
    for (const loc of ['en', 'ja', 'zh']) {
      for (const v of Object.values(slice[loc])) assert.doesNotMatch(v, /badge|徽章|バッジ/i);
    }
    assert.doesNotMatch(JSON.stringify(slice.en), /zen|meditat|sacred|spiritual|divine|pray/i);
  });

  it('explains that the idle shortcut never holds the microphone', () => {
    assert.match(slice.en.VOICE_OS_HOTKEY_HINT, /never uses the microphone/);
    assert.match(slice.en.VOICE_OS_HOTKEY_HINT, /orange/);
    assert.match(slice.ja.VOICE_OS_HOTKEY_HINT, /マイク/);
    assert.match(slice.zh.VOICE_OS_HOTKEY_HINT, /麦克风/);
  });

  it('maps conflict reasons to gentle copy keys', () => {
    assert.equal(voiceOsHotkeyStatusKey('sit-hotkey-conflict'), 'VOICE_OS_HOTKEY_STATUS_SIT_CONFLICT');
    assert.equal(
      voiceOsHotkeyStatusKey('three-breaths-hotkey-conflict'),
      'VOICE_OS_HOTKEY_STATUS_THREE_BREATHS_CONFLICT'
    );
    assert.equal(voiceOsHotkeyStatusKey('disabled'), 'VOICE_OS_HOTKEY_STATUS_DISABLED');
    assert.equal(canUseVoiceOsHotkey({}), false);
  });

  it('uses textContent only, no innerHTML, and mounts from the Three Breaths bootstrap', () => {
    const src = fs.readFileSync(path.join(here, 'VoiceOsHotkeyPreferenceUI.js'), 'utf8');
    assert.doesNotMatch(src, /innerHTML/);
    const boot = fs.readFileSync(path.join(here, 'threeBreathsQuickSessionBootstrap.js'), 'utf8');
    assert.match(boot, /installVoiceOsGlobalHotkeyBridge/);
    assert.match(boot, /mountVoiceOsHotkeySettingsEntry/);
  });
});
