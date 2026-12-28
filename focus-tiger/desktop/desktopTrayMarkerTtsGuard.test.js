/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Guard tests: desktop tray policy, floating companion policy, System TTS IPC
// argument sanitising / window lifecycle. Test-only; no product runtime change.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DESKTOP_DISPLAY_NAME,
  HIDE_REASON_NONE,
  HIDE_REASON_TRAY,
  isTrayHideReason,
  loadProductLocalePrefs,
  normalizeProductLocale,
  productLocalePrefsPath,
  resolveTrayMenuLocale,
  saveProductLocalePrefs,
  shouldQuitOnWindowClose,
  trayMenuLabels
} from './trayPolicy.js';
import {
  DEFAULT_FLOATING_MARKER_PREFS,
  collectionBehaviorTokens,
  isCoveringWindow,
  normalizeFloatingMarkerPrefs,
  shouldOrderOutForFullScreen
} from './floatingMarker/floatingMarkerPolicy.js';

const here = path.dirname(fileURLToPath(import.meta.url));

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ft-tray-guard-'));
}

describe('trayPolicy guard: close / hide reasons', () => {
  it('red-close hides to tray for missing or falsy quit state', () => {
    assert.equal(shouldQuitOnWindowClose(), false);
    assert.equal(shouldQuitOnWindowClose({}), false);
    for (const v of [false, 0, '', null, undefined, NaN]) {
      assert.equal(shouldQuitOnWindowClose({ isQuitting: v }), false, String(v));
    }
    assert.equal(shouldQuitOnWindowClose({ isQuitting: true }), true);
  });

  it('tray hide reason matches only the exact tray token', () => {
    assert.equal(isTrayHideReason(HIDE_REASON_TRAY), true);
    for (const v of [HIDE_REASON_NONE, 'Tray', 'TRAY', ' tray', 'tray ', '', null, undefined, 0, {}, ['tray']]) {
      assert.equal(isTrayHideReason(v), false, JSON.stringify(v));
    }
  });

  it('display name stays the packaged product name', () => {
    assert.equal(DESKTOP_DISPLAY_NAME, 'Samatia');
  });
});

describe('trayPolicy guard: locale normalisation and labels', () => {
  it('normalises only ja / ja-* to ja and everything else to en', () => {
    for (const v of ['ja', 'JA', 'ja-JP', ' ja-jp ', 'Ja-Hans']) {
      assert.equal(normalizeProductLocale(v), 'ja', JSON.stringify(v));
    }
    for (const v of ['japan', 'jab', 'en', 'zh-Hans', '', '   ', null, undefined, 0, 42, {}, [], true]) {
      assert.equal(normalizeProductLocale(v), 'en', JSON.stringify(v));
    }
  });

  it('tray menu locale follows the product locale and ignores the OS locale', () => {
    assert.equal(resolveTrayMenuLocale(), 'en');
    assert.equal(resolveTrayMenuLocale({}), 'en');
    assert.equal(resolveTrayMenuLocale({ appLocale: 'ja-JP' }), 'en');
    assert.equal(resolveTrayMenuLocale({ productLocale: 'en', appLocale: 'ja' }), 'en');
    assert.equal(resolveTrayMenuLocale({ productLocale: 'ja-JP', appLocale: 'en-US' }), 'ja');
    assert.equal(resolveTrayMenuLocale({ productLocale: 'zh-CN', appLocale: 'ja' }), 'en');
  });

  it('every locale returns the same complete, non-empty label set', () => {
    const keys = Object.keys(trayMenuLabels('en')).sort();
    assert.equal(keys.length, 8);
    for (const loc of ['en', 'ja', 'zh', undefined, null, '', 'fr-FR', 7]) {
      const labels = trayMenuLabels(loc);
      assert.deepEqual(Object.keys(labels).sort(), keys, String(loc));
      for (const k of keys) {
        assert.equal(typeof labels[k], 'string');
        assert.ok(labels[k].trim().length > 0, `${String(loc)}:${k}`);
      }
    }
  });

  it('ja labels are Japanese and differ from English for every row', () => {
    const en = trayMenuLabels('en');
    const ja = trayMenuLabels('ja-JP');
    for (const k of Object.keys(en)) {
      assert.notEqual(ja[k], en[k], k);
      assert.match(ja[k], /[\u3040-\u30ff\u4e00-\u9fff]/, k);
    }
  });
});

describe('trayPolicy guard: product locale prefs file', () => {
  it('missing, corrupt or non-object prefs fall back to en', () => {
    const dir = tmpDir();
    try {
      assert.equal(loadProductLocalePrefs(dir), 'en');
      for (const body of ['{not json', '', 'null', '42', '"ja"', '[]', '{"locale":null}', '{"locale":{}}']) {
        fs.writeFileSync(productLocalePrefsPath(dir), body);
        assert.equal(loadProductLocalePrefs(dir), 'en', JSON.stringify(body));
      }
      fs.writeFileSync(productLocalePrefsPath(dir), '{"locale":"ja-JP"}');
      assert.equal(loadProductLocalePrefs(dir), 'ja');
      const dir2 = tmpDir();
      fs.mkdirSync(productLocalePrefsPath(dir2));
      assert.equal(loadProductLocalePrefs(dir2), 'en');
      fs.rmSync(dir2, { recursive: true, force: true });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('save normalises, creates nested dirs and round-trips', () => {
    const base = tmpDir();
    const dir = path.join(base, 'nested', 'user-data');
    try {
      assert.deepEqual(saveProductLocalePrefs(dir, { locale: 'JA-jp' }), { locale: 'ja' });
      assert.equal(loadProductLocalePrefs(dir), 'ja');
      assert.deepEqual(saveProductLocalePrefs(dir, { locale: 'zh-CN' }), { locale: 'en' });
      assert.equal(loadProductLocalePrefs(dir), 'en');
      assert.deepEqual(saveProductLocalePrefs(dir, undefined), { locale: 'en' });
      assert.deepEqual(saveProductLocalePrefs(dir, null), { locale: 'en' });
      const stored = JSON.parse(fs.readFileSync(productLocalePrefsPath(dir), 'utf8'));
      assert.deepEqual(stored, { locale: 'en' });
    } finally {
      fs.rmSync(base, { recursive: true, force: true });
    }
  });
});

describe('floatingMarkerPolicy guard', () => {
  it('defaults are frozen: companion off, hide in fullscreen on', () => {
    assert.ok(Object.isFrozen(DEFAULT_FLOATING_MARKER_PREFS));
    assert.deepEqual({ ...DEFAULT_FLOATING_MARKER_PREFS }, { show: false, hideInFullScreen: true });
  });

  it('normalises malformed prefs to safe booleans', () => {
    for (const raw of [null, undefined, 0, 1, 'x', true, [], () => {}]) {
      assert.deepEqual(normalizeFloatingMarkerPrefs(raw), { show: false, hideInFullScreen: true }, String(raw));
    }
    assert.deepEqual(normalizeFloatingMarkerPrefs({ show: 'true', hideInFullScreen: 'false' }), {
      show: false,
      hideInFullScreen: true
    });
    assert.deepEqual(normalizeFloatingMarkerPrefs({ show: 1, hideInFullScreen: 0 }), {
      show: false,
      hideInFullScreen: true
    });
    assert.deepEqual(normalizeFloatingMarkerPrefs({ show: true, hideInFullScreen: false }), {
      show: true,
      hideInFullScreen: false
    });
    assert.deepEqual(normalizeFloatingMarkerPrefs({ hideInFullScreen: null }), {
      show: false,
      hideInFullScreen: true
    });
  });

  it('hide-in-fullscreen never joins all spaces; showing keeps the auxiliary pair', () => {
    const hide = collectionBehaviorTokens(true);
    assert.ok(!hide.includes('canJoinAllSpaces'));
    assert.ok(!hide.includes('fullScreenAuxiliary'));
    const stay = collectionBehaviorTokens(false);
    assert.ok(stay.includes('canJoinAllSpaces'));
    assert.ok(stay.includes('fullScreenAuxiliary'));
    assert.notDeepEqual(hide, stay);
  });

  it('orders out only when hiding is enabled and fullscreen presence is detected', () => {
    assert.equal(shouldOrderOutForFullScreen(true), false);
    assert.equal(shouldOrderOutForFullScreen(true, {}), false);
    assert.equal(shouldOrderOutForFullScreen(true, { menuBarCollapsed: false, coveringWindow: false }), false);
    assert.equal(shouldOrderOutForFullScreen(true, { menuBarCollapsed: true }), true);
    assert.equal(shouldOrderOutForFullScreen(true, { coveringWindow: true }), true);
    assert.equal(shouldOrderOutForFullScreen(false, { menuBarCollapsed: true, coveringWindow: true }), false);
  });

  it('covering-window ratio rejects non-positive / NaN areas and trips at 97%', () => {
    assert.equal(isCoveringWindow(100, 100), true);
    assert.equal(isCoveringWindow(97, 100), true);
    assert.equal(isCoveringWindow(96.9, 100), false);
    for (const [a, b] of [
      [NaN, 100],
      [100, NaN],
      [NaN, NaN],
      [0, 100],
      [100, 0],
      [-5, 100],
      [100, -5],
      [undefined, 100],
      [100, undefined]
    ]) {
      assert.equal(isCoveringWindow(a, b), false, `${a}/${b}`);
    }
    assert.equal(isCoveringWindow(Infinity, 100), true);
  });
});

function fakeIpcMain() {
  const handlers = new Map();
  const removed = [];
  return {
    handlers,
    removed,
    handle(ch, fn) {
      if (handlers.has(ch)) throw new Error(`duplicate handler: ${ch}`);
      handlers.set(ch, fn);
    },
    removeHandler(ch) {
      removed.push(ch);
      handlers.delete(ch);
    }
  };
}

describe('systemTtsIpc guard: registration and window lifecycle', () => {
  it('registers the five channels and survives repeated re-attach', async () => {
    const { attachSystemTtsIpc } = await import('./systemTts/systemTtsIpc.js');
    const ipcMain = fakeIpcMain();
    const p1 = attachSystemTtsIpc({ ipcMain, getMainWindow: () => null });
    assert.deepEqual([...ipcMain.handlers.keys()].sort(), [
      'desktop:system-tts-gate',
      'desktop:system-tts-neural-status',
      'desktop:system-tts-snapshot',
      'desktop:system-tts-speak',
      'desktop:system-tts-stop'
    ]);
    assert.doesNotThrow(() => attachSystemTtsIpc({ ipcMain, getMainWindow: () => null }));
    const p3 = attachSystemTtsIpc({ ipcMain, getMainWindow: () => null });
    assert.equal(ipcMain.handlers.size, 5);
    assert.equal(ipcMain.removed.length, 15);
    assert.notEqual(p1, p3);
  });

  it('snapshot and stop are safe with no window, and stop while idle is a visible no-op', async () => {
    const { attachSystemTtsIpc } = await import('./systemTts/systemTtsIpc.js');
    const ipcMain = fakeIpcMain();
    attachSystemTtsIpc({ ipcMain, getMainWindow: () => null });
    const snap = await ipcMain.handlers.get('desktop:system-tts-snapshot')({});
    assert.equal(snap.status, 'idle');
    assert.equal(snap.error, null);
    const stop = await ipcMain.handlers.get('desktop:system-tts-stop')({});
    assert.equal(stop.ok, false);
    assert.equal(stop.userMessage, 'Nothing is speaking.');
  });

  it('gate / speak on a non-mac host return sanitised failures without leaking internals', async () => {
    if (process.platform === 'darwin') {
      assert.equal(process.platform, 'darwin');
      return;
    }
    const { attachSystemTtsIpc } = await import('./systemTts/systemTtsIpc.js');
    const ipcMain = fakeIpcMain();
    attachSystemTtsIpc({ ipcMain, getMainWindow: () => ({ isDestroyed: () => true, webContents: null }) });
    const gate = await ipcMain.handlers.get('desktop:system-tts-gate')({}, null);
    assert.equal(gate.gatePassed, false);
    const speak = await ipcMain.handlers.get('desktop:system-tts-speak')({}, ['not', 'an', 'object']);
    assert.equal(speak.ok, false);
    assert.equal(typeof speak.userMessage, 'string');
    assert.ok(speak.userMessage.length > 0);
    assert.doesNotMatch(speak.userMessage, /\/|ENOENT|stderr|platform_not_darwin/);
  });

});

describe('systemTtsIpc guard: payload sanitising and destroyed windows (mocked native)', () => {
  // mock.module needs --experimental-test-module-mocks; drive the real IPC in a child process.
  const childScript = `
import { mock } from 'node:test';
const calls = [];
mock.module(new URL('../voiceInput/macosSpeechNative.js', import.meta.url).href, {
  namedExports: {
    probeMacosTtsGate: async (locale) => { calls.push({ kind: 'gate', locale }); return { ok: true, gatePassed: true, locale }; },
    stopMacosSpeechSpeak: () => true,
    startMacosSpeechSpeak: (...args) => {
      calls.push({ kind: 'speak', text: args[0], locale: args[1] });
      const onRange = args[3]?.onRange;
      queueMicrotask(() => onRange?.({ phase: 'range', location: 0, length: 1 }));
      return {
        child: { stdin: { write() {}, destroyed: false } },
        started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 5 }),
        finished: Promise.resolve({ ok: true, json: { ok: true, phase: 'finished' } })
      };
    }
  }
});
const { attachSystemTtsIpc } = await import('./systemTtsIpc.js');
const handlers = new Map();
const ipcMain = {
  handle(ch, fn) { if (handlers.has(ch)) throw new Error('dup ' + ch); handlers.set(ch, fn); },
  removeHandler(ch) { handlers.delete(ch); }
};
const sent = [];
let win = null;
attachSystemTtsIpc({ ipcMain, getMainWindow: () => win });
const speak = handlers.get('desktop:system-tts-speak');
const gate = handlers.get('desktop:system-tts-gate');
const out = { speak: [], gate: [] };
for (const pl of [null, undefined, [], 'str', 7, { text: 5 }, { text: 'hello', locale: '  ja-JP ' }, { text: 'hello', locale: '   ' }, { text: 'hello', locale: 9 }, Object.create(null)]) {
  calls.length = 0;
  const r = await speak({}, pl);
  out.speak.push({ ok: r.ok, call: calls.find((c) => c.kind === 'speak') || null });
}
for (const l of [null, undefined, 5, {}, '', '   ', '  ja-JP  ', 'en-GB']) {
  calls.length = 0;
  await gate({}, l);
  out.gate.push(calls.find((c) => c.kind === 'gate')?.locale ?? null);
}
const windows = {
  none: null,
  winDestroyed: { isDestroyed: () => true, webContents: { isDestroyed: () => false, send: (c) => sent.push('destroyedWin:' + c) } },
  noContents: { isDestroyed: () => false, webContents: null },
  contentsDestroyed: { isDestroyed: () => false, webContents: { isDestroyed: () => true, send: (c) => sent.push('destroyedContents:' + c) } },
  live: { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (c) => sent.push('live:' + c) } }
};
out.sentByWindow = {};
for (const [name, w] of Object.entries(windows)) {
  win = w;
  sent.length = 0;
  const r = await speak({}, { text: 'hi' });
  out.sentByWindow[name] = { ok: r.ok, sent: [...sent] };
}
process.stdout.write('\\n__RESULT__' + JSON.stringify(out) + '\\n');
`;

  function runChild() {
    const run = spawnSync(
      process.execPath,
      ['--experimental-test-module-mocks', '--no-warnings', '--input-type=module', '-e', childScript],
      { cwd: path.join(here, 'systemTts'), encoding: 'utf8', timeout: 20000 }
    );
    assert.equal(run.status, 0, run.stderr);
    const line = run.stdout.split('\n').find((l) => l.startsWith('__RESULT__'));
    assert.ok(line, 'missing child result: ' + run.stdout + run.stderr);
    return JSON.parse(line.slice('__RESULT__'.length));
  }

  const out = runChild();

  it('malformed speak payloads fall back to the default sample and en-US', () => {
    for (const row of out.speak.slice(0, 6)) {
      assert.equal(row.ok, true);
      assert.equal(row.call.locale, 'en-US');
      assert.equal(typeof row.call.text, 'string');
      assert.ok(row.call.text.length > 0);
      assert.notEqual(row.call.text, 'hello');
    }
  });

  it('speak trims a string locale and falls back to en-US for blank / non-string locales', () => {
    assert.deepEqual(out.speak[6].call, { kind: 'speak', text: 'hello', locale: 'ja-JP' });
    assert.equal(out.speak[7].call.locale, 'en-US');
    assert.equal(out.speak[8].call.locale, 'en-US');
    assert.equal(out.speak[9].call.locale, 'en-US');
    assert.equal(out.speak[6].call.text, 'hello');
  });

  it('gate trims string locales and defaults blank / non-string locales to en-US', () => {
    assert.deepEqual(out.gate, ['en-US', 'en-US', 'en-US', 'en-US', 'en-US', 'en-US', 'ja-JP', 'en-GB']);
  });

  it('status / range pushes are dropped for missing or destroyed windows and delivered to a live one', () => {
    for (const name of ['none', 'winDestroyed', 'noContents', 'contentsDestroyed']) {
      assert.equal(out.sentByWindow[name].ok, true, name);
      assert.deepEqual(out.sentByWindow[name].sent, [], name);
    }
    const live = out.sentByWindow.live;
    assert.equal(live.ok, true);
    assert.ok(live.sent.includes('live:desktop:system-tts-status'));
    assert.ok(live.sent.includes('live:desktop:system-tts-range'));
  });

});
