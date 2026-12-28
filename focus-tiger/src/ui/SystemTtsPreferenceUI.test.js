/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

test('system voice toggle lives in soundscape panel (no standalone preference card)', () => {
  const mainSrc = readFileSync(join(__dirname, '../main.js'), 'utf8');
  assert.doesNotMatch(mainSrc, /SystemTtsPreferenceUI/);
  assert.doesNotMatch(mainSrc, /__systemTtsPreference/);
});

import { SystemTtsPreferenceUI, neuralTtsStatusCopy } from './SystemTtsPreferenceUI.js';
import { setLocale, getLocale } from '../locales/i18n.js';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function installDocument() {
  const styles = new Map();
  const doc = {
    head: { appendChild(node) { styles.set(node.id, node); } },
    getElementById: (id) => styles.get(id) || null,
    createElement() {
      return {
        id: '',
        className: '',
        hidden: false,
        type: '',
        checked: false,
        textContent: '',
        children: [],
        style: {},
        dataset: {},
        append(...nodes) { this.children.push(...nodes); },
        appendChild(node) { this.children.push(node); },
        contains(node) { return node === this || this.children.includes(node); },
        setAttribute() {},
        removeAttribute() {},
        addEventListener() {},
        removeEventListener() {},
        focus() {}
      };
    },
    addEventListener() {},
    removeEventListener() {}
  };
  const previous = globalThis.document;
  globalThis.document = doc;
  return () => { globalThis.document = previous; };
}

function mountRoot() {
  return { children: [], appendChild(n) { this.children.push(n); } };
}

async function withDesktopShell(shell, fn) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'desktopShell');
  if (shell === undefined) delete globalThis.desktopShell;
  else Object.defineProperty(globalThis, 'desktopShell', { value: shell, configurable: true, writable: true });
  try {
    return await fn();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'desktopShell', previous);
    else delete globalThis.desktopShell;
  }
}

async function openWith(shell) {
  const ui = new SystemTtsPreferenceUI(mountRoot());
  await withDesktopShell(shell, async () => {
    ui.openPanel();
    await tick();
    await tick();
  });
  return ui;
}

const COPY = {
  en: {
    ready: 'Kokoro offline voice ready',
    preparing: 'Preparing offline voice quietly in the background — using system voice for now.',
    offline: 'Offline voice is resting right now — using system voice until it is ready again.'
  },
  zh: {
    ready: 'Kokoro 本地离线语音已就绪',
    preparing: '正在后台静默准备本地离线语音，当前自动使用系统语音。',
    offline: '本地离线语音暂不可用，当前自动使用系统语音，稍后会自动重试。'
  },
  ja: {
    ready: 'Kokoro ローカル音声の準備ができました',
    preparing: 'ローカル音声をバックグラウンドで静かに準備中です。今はシステム音声で読み上げます。',
    offline: 'ローカル音声は現在お休み中です。準備できるまでシステム音声で読み上げます。'
  }
};

test('neural status: ready shows gentle copy and the Apache-2.0 attribution', async () => {
  const restore = installDocument();
  const before = getLocale();
  try {
    setLocale('en', { persist: false });
    const ui = await openWith({ isDesktop: true, getNeuralTtsStatus: async () => ({ state: 'ready' }) });
    assert.equal(ui.neuralBlock.hidden, false);
    assert.equal(ui.neuralBlock.dataset.state, 'ready');
    assert.equal(ui.neuralStatusEl.textContent, COPY.en.ready);
    assert.equal(ui.neuralAttributionEl.textContent, 'Kokoro-82M · Apache-2.0');
    assert.ok(ui.panel.children.indexOf(ui.neuralBlock) < ui.panel.children.indexOf(ui.closeBtn));
    assert.ok(ui.panel.children.indexOf(ui.statusEl) < ui.panel.children.indexOf(ui.neuralBlock));
  } finally {
    setLocale(before, { persist: false });
    restore();
  }
});

test('neural status: preparing and nested systemTts bridge', async () => {
  const restore = installDocument();
  try {
    setLocale('en', { persist: false });
    const ui = await openWith({
      isDesktop: true,
      systemTts: { getNeuralTtsStatus: async () => 'downloading' }
    });
    assert.equal(ui.neuralBlock.hidden, false);
    assert.equal(ui.neuralStatusEl.textContent, COPY.en.preparing);
    assert.equal(ui.neuralAttributionEl.textContent, 'Kokoro-82M · Apache-2.0');
  } finally {
    restore();
  }
});

test('neural status: offline/error stays gentle, no raw red error or technical text', async () => {
  const restore = installDocument();
  try {
    setLocale('en', { persist: false });
    const ui = await openWith({
      isDesktop: true,
      getNeuralTtsStatus: async () => ({
        status: 'error',
        error: 'Error: sha256 mismatch',
        message: 'ECONNRESET at download',
        stack: 'Error: sha256 mismatch\n    at fetchModel'
      })
    });
    assert.equal(ui.neuralBlock.hidden, false);
    assert.equal(ui.neuralBlock.dataset.state, 'offline');
    assert.equal(ui.neuralStatusEl.textContent, COPY.en.offline);
    const shown = ui.neuralStatusEl.textContent + ui.neuralAttributionEl.textContent;
    assert.doesNotMatch(shown, /sha256|ECONNRESET|fetchModel|Error:/);
    assert.equal(ui.neuralBlock.className.includes('error'), false);
    assert.equal(ui.neuralStatusEl.className.includes('error'), false);

    const thrown = await openWith({
      isDesktop: true,
      getNeuralTtsStatus: () => { throw new Error('ipc exploded'); }
    });
    assert.equal(thrown.neuralBlock.hidden, true);
    assert.equal(thrown.neuralStatusEl.textContent, '');
    assert.equal(thrown.neuralAttributionEl.textContent, '');
  } finally {
    restore();
  }
});

test('neural status: web without bridge renders nothing (no empty row, no attribution)', async () => {
  const restore = installDocument();
  try {
    const ui = await openWith(undefined);
    assert.equal(ui.neuralBlock.hidden, true);
    assert.equal(ui.neuralStatusEl.textContent, '');
    assert.equal(ui.neuralAttributionEl.textContent, '');
    assert.equal(ui.neuralBlock.dataset.state, undefined);

    const older = await openWith({ isDesktop: true, systemTts: { speak() {} } });
    assert.equal(older.neuralBlock.hidden, true);
    assert.equal(older.neuralAttributionEl.textContent, '');
  } finally {
    restore();
  }
});

test('neural status: EN / ZH / JA copy refreshes on locale change', async () => {
  const restore = installDocument();
  const before = getLocale();
  try {
    setLocale('en', { persist: false });
    const ui = await openWith({ isDesktop: true, getNeuralTtsStatus: async () => 'preparing' });
    // zh is still a draft locale (setLocale ignores it), so its copy is checked
    // through the exported resolver; en / ja are checked on the rendered panel.
    assert.equal(neuralTtsStatusCopy('preparing', 'zh'), COPY.zh.preparing);
    assert.equal(neuralTtsStatusCopy('ready', 'zh'), COPY.zh.ready);
    assert.equal(neuralTtsStatusCopy('offline', 'zh'), COPY.zh.offline);
    for (const locale of ['en', 'ja', 'en']) {
      setLocale(locale, { persist: false });
      assert.equal(getLocale(), locale);
      assert.equal(ui.neuralStatusEl.textContent, COPY[locale].preparing, locale);
      assert.equal(ui.neuralAttributionEl.textContent, 'Kokoro-82M · Apache-2.0');
      assert.equal(neuralTtsStatusCopy('ready', locale), COPY[locale].ready);
      assert.equal(neuralTtsStatusCopy('offline', locale), COPY[locale].offline);
    }
    assert.doesNotMatch(Object.values(COPY.en).join(' '), /zen|buddh|meditat|sacred|spirit|dharma|karma/i);
  } finally {
    setLocale(before, { persist: false });
    restore();
  }
});

test('neural status: late response after close or destroy is ignored', async () => {
  const restore = installDocument();
  try {
    let release;
    const pending = new Promise((resolve) => { release = resolve; });
    const ui = new SystemTtsPreferenceUI(mountRoot());
    await withDesktopShell({ isDesktop: true, getNeuralTtsStatus: () => pending }, async () => {
      ui.openPanel();
      ui.closePanel();
      release({ state: 'ready' });
      await tick();
      await tick();
    });
    assert.equal(ui.neuralBlock.hidden, true);
    assert.equal(ui.neuralAttributionEl.textContent, '');

    let release2;
    const pending2 = new Promise((resolve) => { release2 = resolve; });
    const ui2 = new SystemTtsPreferenceUI(mountRoot());
    await withDesktopShell({ isDesktop: true, getNeuralTtsStatus: () => pending2 }, async () => {
      ui2.openPanel();
      ui2.destroy();
      release2('ready');
      await tick();
      await tick();
    });
    assert.equal(ui2.neuralBlock.hidden, true);
    assert.equal(ui2.neuralStatusEl.textContent, '');
  } finally {
    restore();
  }
});

test('neural status source never reads raw error fields', () => {
  const uiSrc = readFileSync(join(__dirname, 'SystemTtsPreferenceUI.js'), 'utf8');
  assert.doesNotMatch(uiSrc, /\.message\b/);
  assert.doesNotMatch(uiSrc, /\.stack\b/);
});
