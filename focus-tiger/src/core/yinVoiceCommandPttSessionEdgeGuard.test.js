/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge-guard regression tests for the Yin voice command / push-to-talk core:
 * yinVoiceCommandEntry, yinVoiceCommandRunner, yinVoiceOperatingSession,
 * yinVoicePushToTalk, voiceInputBridge, voiceCommandGate.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  YIN_VOICE_BACKUP_CONFIRM_LISTEN_MS,
  backupConfirmWindow,
  classifyHelpCenterOperatingCommand,
  classifyYinVoiceConfirmReply,
  classifyYinVoiceEntry,
  matchClosedOperatingCommand,
  nextPickerLocaleId,
  normalizeYinVoiceListenResult,
  normalizeYinVoiceUtterance
} from './yinVoiceCommandEntry.js';
import { runYinVoiceCommand } from './yinVoiceCommandRunner.js';
import {
  planBackupAfterListen,
  planForgetAfterListen
} from './yinVoiceOperatingSession.js';
import {
  createPushToTalkToggle,
  nextPushToTalkPhase,
  routePushToTalkTranscript
} from './yinVoicePushToTalk.js';
import {
  applyVoiceTranscriptToField,
  canShowVoiceInputChrome,
  foldVoiceRecognitionHypothesis,
  getVoiceInputBridge,
  hasVoiceInputBridge,
  localizeVoiceInputDesktopMessage,
  resolveVoiceInputSpeechLocale,
  voiceInputBridgeLocaleOptions,
  voiceTranscriptNeedsTruncationNotice,
  withVoiceCaptureDiagnostics
} from './voiceInputBridge.js';
import {
  canRouteSpokenYinCommand,
  canShowVoiceCommandChrome
} from './voiceCommandGate.js';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function desktopGlobal(voiceInput, { isDesktop = true } = {}) {
  return { desktopShell: { isDesktop, voiceInput } };
}

function makeDeps(overrides = {}) {
  const calls = { show: [], writes: 0, journeyOpened: 0, journeyClosed: 0, switched: 0, undone: 0, listen: [] };
  const deps = {
    show(userText, key, opts) {
      calls.show.push({ userText, key, opts });
    },
    speakAndWait: async () => true,
    listen: async (ms) => {
      calls.listen.push(ms);
      return '';
    },
    writeBackup: async () => {
      calls.writes += 1;
    },
    openJourney() {
      calls.journeyOpened += 1;
    },
    closeJourney() {
      calls.journeyClosed += 1;
    },
    switchLanguage: () => {
      calls.switched += 1;
      return {
        changed: true,
        undo() {
          calls.undone += 1;
        }
      };
    },
    ...overrides
  };
  return { deps, calls };
}

const cmd = (command, extra = {}) => ({
  channel: 'command',
  command,
  raw: 'Hi Yin, please do it',
  display: 'Hi Yin, please do it',
  ...extra
});

describe('yinVoiceCommandEntry edge guard', () => {
  it('normalizes nullish, numeric and punctuation-heavy input', () => {
    assert.equal(normalizeYinVoiceUtterance(null), '');
    assert.equal(normalizeYinVoiceUtterance(undefined), '');
    assert.equal(normalizeYinVoiceUtterance(42), '42');
    assert.equal(normalizeYinVoiceUtterance("  Don’t,  Yin!! "), 'dont yin');
  });

  it('routes invalid transcripts to confide without throwing', () => {
    for (const raw of [null, undefined, 12, {}, [], '__proto__', 'constructor', 'toString']) {
      const out = classifyYinVoiceEntry(raw);
      assert.equal(out.channel, 'confide');
    }
    assert.equal(classifyYinVoiceEntry('Hi Yin, please backup', { enabled: false }).reason, 'gate_closed');
  });

  it('keeps safety ahead of a closed operating command', () => {
    const out = classifyHelpCenterOperatingCommand(null);
    assert.equal(out.channel, 'ask_search');
    assert.equal(matchClosedOperatingCommand(''), null);
    assert.equal(matchClosedOperatingCommand('backup the moon tomorrow'), null);
  });

  it('classifies confirm replies and listen results defensively', () => {
    assert.equal(classifyYinVoiceConfirmReply(null), 'empty');
    assert.equal(classifyYinVoiceConfirmReply('  '), 'empty');
    assert.equal(classifyYinVoiceConfirmReply('Never mind'), 'no');
    assert.equal(classifyYinVoiceConfirmReply('maybe later'), 'unrecognized');
    assert.deepEqual(normalizeYinVoiceListenResult(null), { transcript: '', captureDiagnostics: '' });
    assert.deepEqual(normalizeYinVoiceListenResult([]), { transcript: '', captureDiagnostics: '' });
    assert.deepEqual(normalizeYinVoiceListenResult({ transcript: ' hi ', captureDiagnostics: ' d ' }), {
      transcript: 'hi',
      captureDiagnostics: 'd'
    });
  });

  it('backup confirm window closes on missing, reversed or non-finite clocks', () => {
    assert.deepEqual(backupConfirmWindow(null, 5), { open: false, timedOut: false });
    assert.deepEqual(backupConfirmWindow(10, 5), { open: false, timedOut: false });
    assert.deepEqual(backupConfirmWindow(0, 5), { open: true, timedOut: false });
    assert.deepEqual(backupConfirmWindow('0', '5'), { open: true, timedOut: false });
    assert.deepEqual(backupConfirmWindow(0, YIN_VOICE_BACKUP_CONFIRM_LISTEN_MS), {
      open: false,
      timedOut: true
    });
    for (const [a, b] of [
      [NaN, 5],
      [0, NaN],
      [0, Infinity],
      [-Infinity, 0],
      [Infinity, Infinity],
      ['abc', 5]
    ]) {
      assert.deepEqual(backupConfirmWindow(a, b), { open: false, timedOut: false }, String(a) + '/' + String(b));
    }
  });

  it('picker locale cycling tolerates missing lists and unknown current id', () => {
    assert.equal(nextPickerLocaleId('a', null), null);
    assert.equal(nextPickerLocaleId('a', ['a']), null);
    assert.equal(nextPickerLocaleId('x', ['a', 'b']), null);
    assert.equal(nextPickerLocaleId('b', ['a', 'b', null]), 'a');
  });
});

describe('yinVoiceCommandRunner edge guard', () => {
  it('drops a concurrent duplicate backup so the export is written once', async () => {
    const { deps, calls } = makeDeps({
      speakAndWait: async () => {
        await delay(5);
        return true;
      },
      listen: async () => {
        await delay(5);
        return 'yes';
      }
    });
    await Promise.all([
      runYinVoiceCommand(cmd('backup'), deps),
      runYinVoiceCommand(cmd('backup'), deps),
      runYinVoiceCommand(cmd('backup'), deps)
    ]);
    assert.equal(calls.writes, 1);
    assert.equal(calls.show.filter((s) => s.key === 'YIN_VOICE_BACKUP_RECAP').length, 1);
  });

  it('drops a concurrent command of another kind while one is in flight', async () => {
    const { deps, calls } = makeDeps({
      listen: async () => {
        await delay(5);
        return '';
      }
    });
    await Promise.all([
      runYinVoiceCommand(cmd('forget_all'), deps),
      runYinVoiceCommand(cmd('open_journey_log'), deps)
    ]);
    assert.equal(calls.journeyOpened, 0);
    await runYinVoiceCommand(cmd('open_journey_log'), deps);
    assert.equal(calls.journeyOpened, 1);
  });

  it('releases the in-flight lock after a dependency throws', async () => {
    const { deps } = makeDeps({
      speakAndWait: async () => {
        throw new Error('tts boom');
      }
    });
    await assert.rejects(runYinVoiceCommand(cmd('backup'), deps), /tts boom/);
    const second = makeDeps({ listen: async () => 'yes' });
    await runYinVoiceCommand(cmd('backup'), second.deps);
    assert.equal(second.calls.writes, 1);
  });

  it('ignores nullish decisions and unknown or prototype command keys', async () => {
    for (const decision of [null, undefined, 'backup', 7]) {
      await runYinVoiceCommand(decision, null);
    }
    for (const command of ['__proto__', 'constructor', 'toString', 'unknown', undefined]) {
      const { deps, calls } = makeDeps();
      await runYinVoiceCommand(cmd(command), deps);
      assert.deepEqual(calls.show, []);
      assert.equal(calls.writes, 0);
    }
  });

  it('shows the failure line when writing the backup throws', async () => {
    const { deps, calls } = makeDeps({
      listen: async () => 'yes',
      writeBackup: async () => {
        throw new Error('disk full');
      }
    });
    await runYinVoiceCommand(cmd('backup'), deps);
    assert.equal(calls.show.at(-1).key, 'YIN_VOICE_BACKUP_FAILED');
  });

  it('does not listen when the recap speech never finished, and cancels on No', async () => {
    const notEnded = makeDeps({ speakAndWait: async () => false });
    await runYinVoiceCommand(cmd('backup'), notEnded.deps);
    assert.deepEqual(notEnded.calls.listen, []);
    assert.equal(notEnded.calls.writes, 0);

    const cancelled = makeDeps({ listen: async () => 'cancel' });
    await runYinVoiceCommand(cmd('backup'), cancelled.deps);
    assert.equal(cancelled.calls.writes, 0);
    assert.equal(cancelled.calls.show.at(-1).key, 'YIN_VOICE_CANCELLED');
  });

  it('forget never wipes and uses raw text when display is missing', async () => {
    const { deps, calls } = makeDeps({ speakAndWait: async () => false, listen: async () => 'yes forget everything' });
    await runYinVoiceCommand({ command: 'forget_all', raw: 'raw text' }, deps);
    assert.deepEqual(calls.listen, []);
    assert.equal(calls.show[0].userText, 'raw text');
    assert.equal(calls.show.at(-1).key, 'YIN_VOICE_FORGET_NOT_ERASED');
  });

  it('journey log opens, and a spoken No within the undo window closes it', async () => {
    const keep = makeDeps({ listen: async () => 'ok' });
    await runYinVoiceCommand(cmd('open_journey_log'), keep.deps);
    assert.equal(keep.calls.journeyOpened, 1);
    assert.equal(keep.calls.journeyClosed, 0);

    const undo = makeDeps({ listen: async () => ({ transcript: 'No' }) });
    await runYinVoiceCommand(cmd('open_journey_log'), undo.deps);
    assert.equal(undo.calls.journeyClosed, 1);
    assert.equal(undo.calls.show.at(-1).key, 'YIN_VOICE_CANCELLED');
  });

  it('language switch reports unchanged and does not undo when reply is not No', async () => {
    const same = makeDeps({ switchLanguage: () => ({ changed: false, undo() {} }) });
    await runYinVoiceCommand(cmd('switch_language', { targetLocale: 'en' }), same.deps);
    assert.equal(same.calls.show.at(-1).key, 'YIN_VOICE_LANGUAGE_UNCHANGED');

    const missing = makeDeps({ switchLanguage: () => undefined, listen: async () => 'yes' });
    await runYinVoiceCommand(cmd('switch_language'), missing.deps);
    assert.equal(missing.calls.show.at(-1).key, 'YIN_VOICE_LANGUAGE_UNCHANGED');

    const keep = makeDeps({ listen: async () => 'yes' });
    await runYinVoiceCommand(cmd('switch_language'), keep.deps);
    assert.equal(keep.calls.undone, 0);
  });
});

describe('yinVoiceOperatingSession edge guard', () => {
  it('plans safely for missing input and cancel replies', () => {
    assert.equal(planBackupAfterListen({}).writeBackup, false);
    assert.equal(planBackupAfterListen({ reply: 'yes' }).reason, 'window_not_open');
    const cancel = planBackupAfterListen({ reply: 'no', speechEnded: true });
    assert.equal(cancel.writeBackup, false);
    assert.equal(cancel.sayKey, 'YIN_VOICE_CANCELLED');
    assert.equal(planBackupAfterListen({ reply: undefined, speechEnded: true }).reason, 'unclear');
    assert.equal(planForgetAfterListen({}).wipe, false);
    assert.equal(planForgetAfterListen({ reply: 'forget_confirm' }).sayKey, 'YIN_VOICE_FORGET_HEARD_NOT_ERASED');
  });
});

describe('yinVoicePushToTalk edge guard', () => {
  it('serializes a rapid second press until start() settles, so the mic is stopped', async () => {
    const calls = [];
    let mic = false;
    const seen = [];
    const toggle = createPushToTalkToggle({
      start: async () => {
        calls.push('start');
        await delay(20);
        mic = true;
      },
      stop: async () => {
        calls.push('stop');
        await delay(5);
        const was = mic;
        mic = false;
        return { transcript: was ? '  Hi Yin, please backup ' : '' };
      },
      onTranscript: (raw) => seen.push(raw)
    });
    await Promise.all([toggle(), toggle()]);
    await delay(30);
    assert.deepEqual(calls, ['start', 'stop']);
    assert.equal(mic, false);
    assert.deepEqual(seen, ['Hi Yin, please backup']);
    await toggle();
    await delay(30);
    assert.equal(mic, true);
  });

  it('serializes a press that lands while stop() is still in flight', async () => {
    const calls = [];
    const toggle = createPushToTalkToggle({
      start: async () => {
        calls.push('start');
      },
      stop: async () => {
        calls.push('stop');
        await delay(15);
        return { transcript: '' };
      },
      onTranscript: () => calls.push('emit')
    });
    await toggle();
    const stopping = toggle();
    const restart = toggle();
    await Promise.all([stopping, restart]);
    assert.deepEqual(calls, ['start', 'stop', 'start']);
  });

  it('returns to idle when start() rejects, so the next press starts again', async () => {
    const calls = [];
    const toggle = createPushToTalkToggle({
      start: async () => {
        calls.push('start');
        throw new Error('mic denied');
      },
      stop: async () => {
        calls.push('stop');
        return { transcript: 'stale' };
      },
      onTranscript: () => calls.push('emit')
    });
    await assert.rejects(toggle(), /mic denied/);
    await assert.rejects(toggle(), /mic denied/);
    assert.deepEqual(calls, ['start', 'start']);
  });

  it('keeps working after stop() or onTranscript throws', async () => {
    const calls = [];
    let failStop = true;
    const toggle = createPushToTalkToggle({
      start: async () => {
        calls.push('start');
      },
      stop: async () => {
        calls.push('stop');
        if (failStop) {
          failStop = false;
          throw new Error('ipc stop failed');
        }
        return null;
      },
      onTranscript: () => calls.push('emit')
    });
    await toggle();
    await assert.rejects(toggle(), /ipc stop failed/);
    await toggle();
    await toggle();
    assert.deepEqual(calls, ['start', 'stop', 'start', 'stop']);

    const boom = [];
    const t2 = createPushToTalkToggle({
      start: async () => {
        boom.push('start');
      },
      stop: async () => ({ transcript: 'hello' }),
      onTranscript: () => {
        boom.push('emit');
        throw new Error('handler boom');
      }
    });
    await t2();
    await assert.rejects(t2(), /handler boom/);
    await t2();
    assert.deepEqual(boom, ['start', 'emit', 'start']);
  });

  it('treats unknown phases as idle and tolerates missing route input', () => {
    for (const phase of ['bogus', null, undefined, '__proto__']) {
      assert.equal(nextPushToTalkPhase(phase), 'listening');
    }
    assert.equal(routePushToTalkTranscript().channel, 'confide');
    assert.equal(routePushToTalkTranscript({ rawTranscript: null, enabled: false }).reason, 'gate_closed');
    assert.equal(routePushToTalkTranscript({ focusing: true, rawTranscript: null }).channel, 'focus_hold');
  });
});

describe('voiceInputBridge edge guard', () => {
  it('returns no bridge for missing or malformed desktop shells', () => {
    for (const g of [undefined, null, {}, { desktopShell: null }, desktopGlobal(null), desktopGlobal('x')]) {
      assert.equal(getVoiceInputBridge(g), null);
      assert.equal(hasVoiceInputBridge(g), false);
    }
    const bridge = { start: async () => ({ ok: true }) };
    assert.equal(getVoiceInputBridge(desktopGlobal(bridge)), bridge);
  });

  it('shows voice chrome only on desktop wide viewports with a bridge', () => {
    const g = desktopGlobal({});
    assert.equal(canShowVoiceInputChrome({ widthPx: 1440, globalObj: g }), true);
    assert.equal(canShowVoiceInputChrome({ widthPx: 479, globalObj: g }), false);
    for (const w of [NaN, -1, Infinity, undefined]) {
      assert.equal(canShowVoiceInputChrome({ widthPx: w, globalObj: g }), false);
    }
    assert.equal(canShowVoiceInputChrome({ widthPx: 1440, globalObj: desktopGlobal({}, { isDesktop: false }) }), false);
    assert.equal(canShowVoiceInputChrome({ widthPx: 1440, globalObj: null }), false);
    assert.equal(canShowVoiceInputChrome(), false);
  });

  it('folds hypotheses and truncation notice flags', () => {
    assert.deepEqual(foldVoiceRecognitionHypothesis('', 'hello'), { text: 'hello', shrunk: false });
    assert.deepEqual(foldVoiceRecognitionHypothesis('kept', ''), { text: 'kept', shrunk: false });
    const long = 'a'.repeat(60);
    assert.deepEqual(foldVoiceRecognitionHypothesis(long, 'tail'), { text: long, shrunk: true });
    assert.equal(voiceTranscriptNeedsTruncationNotice(), false);
    assert.equal(voiceTranscriptNeedsTruncationNotice({ hypothesisShrunk: true }), true);
    assert.equal(withVoiceCaptureDiagnostics(' Base ', ''), 'Base');
    assert.equal(withVoiceCaptureDiagnostics('Base', ' peak=1 '), 'Base (peak=1)');
  });

  it('applies transcripts with invalid max lengths and ignores empty text', () => {
    const make = () => ({ value: 'old', events: 0, dispatchEvent() { this.events += 1; } });
    let el = make();
    assert.deepEqual(applyVoiceTranscriptToField(el, '   '), { truncated: false });
    assert.equal(el.value, 'old');
    for (const max of [NaN, -3, 0, Infinity, undefined]) {
      el = make();
      assert.deepEqual(applyVoiceTranscriptToField(el, 'hello world', max), { truncated: false });
      assert.equal(el.value, 'hello world');
      assert.equal(el.events, 1);
    }
    el = make();
    assert.deepEqual(applyVoiceTranscriptToField(el, 'hello world', 5), { truncated: true });
    assert.equal(el.value, 'hello');
  });

  it('maps dictation locale and localizes desktop failures for ja UI', () => {
    assert.equal(resolveVoiceInputSpeechLocale('ja_JP'), 'ja-JP');
    assert.equal(resolveVoiceInputSpeechLocale(null), 'en-US');
    assert.deepEqual(voiceInputBridgeLocaleOptions('zh'), { locale: 'en-US' });
    assert.deepEqual(localizeVoiceInputDesktopMessage('Whatever', 'en'), { text: 'Whatever' });
    assert.deepEqual(localizeVoiceInputDesktopMessage('', 'ja'), { key: 'VOICE_INPUT_ERROR_GENERIC', diagnostics: '' });
    assert.equal(localizeVoiceInputDesktopMessage('Microphone permission was denied.', 'ja').key, 'VOICE_INPUT_ERROR_PERMISSION');
    assert.equal(localizeVoiceInputDesktopMessage('No speech was heard.', 'ja').key, 'VOICE_INPUT_ERROR_NO_SPEECH');
    assert.equal(
      localizeVoiceInputDesktopMessage('On-device English speech recognition is not available', 'ja').key,
      'VOICE_INPUT_ERROR_ON_DEVICE_UNAVAILABLE'
    );
    assert.deepEqual(localizeVoiceInputDesktopMessage('音声エラー', 'ja'), { text: '音声エラー' });
  });
});

describe('voiceCommandGate edge guard', () => {
  it('chrome requires English locale, routing does not', () => {
    const g = desktopGlobal({});
    assert.equal(canShowVoiceCommandChrome({ widthPx: 1440, locale: 'en', globalObj: g }), true);
    for (const locale of ['ja', 'EN', 'en-US', null]) {
      assert.equal(canShowVoiceCommandChrome({ widthPx: 1440, locale, globalObj: g }), false);
    }
    assert.equal(canRouteSpokenYinCommand({ widthPx: 1440, globalObj: g }), true);
    assert.equal(canRouteSpokenYinCommand({ widthPx: 1440, globalObj: desktopGlobal(null) }), false);
  });

  it('downgrades safely on missing bridge, narrow or invalid widths', () => {
    assert.equal(canRouteSpokenYinCommand(), false);
    assert.equal(canShowVoiceCommandChrome(), false);
    for (const w of [NaN, -10, Infinity, 0]) {
      assert.equal(canRouteSpokenYinCommand({ widthPx: w, globalObj: desktopGlobal({}) }), false);
    }
    assert.equal(canRouteSpokenYinCommand({ widthPx: 1440, globalObj: null }), false);
  });
});
