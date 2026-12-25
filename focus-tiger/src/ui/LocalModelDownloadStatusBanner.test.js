/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Directed unit tests for LocalModelDownloadStatusBanner.js and
 * localModelDownloadCopy.js: all 8 states, EN/ZH/JA copy, Pause/Resume/Retry
 * callbacks, bridge subscription cleanup, and zero raw error / ENOSPC leaks.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  LOCAL_MODEL_BANNER_STATES,
  buildLocalModelDownloadBannerView,
  createLocalModelDownloadStatusBanner
} from './LocalModelDownloadStatusBanner.js';
import { formatDownloadBytes } from './localModelDownloadCopy.js';

function createMiniDom() {
  class MiniElement {
    constructor(tagName) {
      this.tagName = tagName.toUpperCase();
      this.id = '';
      this.className = '';
      this.type = '';
      this.hidden = false;
      this.textContent = '';
      this.style = {};
      this.children = [];
      this.parentNode = null;
      this._attrs = new Map();
      this._listeners = new Map();
    }
    setAttribute(name, value) {
      this._attrs.set(name, String(value));
    }
    getAttribute(name) {
      return this._attrs.has(name) ? this._attrs.get(name) : null;
    }
    removeAttribute(name) {
      this._attrs.delete(name);
    }
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    click() {
      for (const fn of this._listeners.get('click') || []) fn();
    }
    queryByTestId(testId) {
      if (this.getAttribute('data-testid') === testId) return this;
      for (const child of this.children) {
        const hit = child.queryByTestId(testId);
        if (hit) return hit;
      }
      return null;
    }
    queryByRole(role) {
      if (this.getAttribute('role') === role) return this;
      for (const child of this.children) {
        const hit = child.queryByRole(role);
        if (hit) return hit;
      }
      return null;
    }
  }

  const head = new MiniElement('head');
  const body = new MiniElement('body');
  const doc = {
    head,
    body,
    createElement: (tag) => new MiniElement(tag),
    getElementById: (id) =>
      [...head.children, ...body.children].find((el) => el.id === id) || null
  };
  return { doc, head, body };
}

describe('LocalModelDownloadStatusBanner', () => {
  it('formats byte sizes cleanly', () => {
    assert.equal(formatDownloadBytes(0), '0 B');
    assert.equal(formatDownloadBytes(4_215_695_776), '4.22 GB');
    assert.equal(formatDownloadBytes(5_500_000_000), '5.50 GB');
    assert.equal(formatDownloadBytes(420_000_000), '420.0 MB');
  });

  it('renders all 8 states with accurate progress, fallback note, and contextual buttons', () => {
    const { doc, body } = createMiniDom();
    const banner = createLocalModelDownloadStatusBanner({
      doc,
      container: body,
      locale: 'en',
      initialSnapshot: { state: 'idle' }
    });

    for (const state of LOCAL_MODEL_BANNER_STATES) {
      banner.update({
        state,
        downloadedBytes: 2_107_847_888,
        totalBytes: 4_215_695_776,
        percent: 50,
        requiredBytes: 5_500_000_000,
        availableBytes: 2_100_000_000
      });
      assert.equal(banner.element.getAttribute('data-state'), state);
      const fallbackEl = banner.element.queryByTestId('local-model-download-fallback');
      if (state === 'ready') {
        assert.equal(banner.element.getAttribute('data-fallback-active'), 'false');
        assert.equal(fallbackEl.hidden, true);
      } else {
        assert.equal(banner.element.getAttribute('data-fallback-active'), 'true');
        assert.equal(fallbackEl.hidden, false);
        assert.ok(fallbackEl.textContent.length > 0);
      }
    }

    // Downloading state shows progress bar + Pause button
    banner.update({
      state: 'downloading',
      downloadedBytes: 1_053_923_944,
      totalBytes: 4_215_695_776,
      percent: 25
    });
    const progressWrap = banner.element.queryByTestId('local-model-download-progress');
    const bar = banner.element.queryByRole('progressbar');
    const metrics = banner.element.queryByTestId('local-model-download-metrics');
    assert.equal(progressWrap.hidden, false);
    assert.equal(bar.getAttribute('aria-valuenow'), '25');
    assert.equal(metrics.textContent, '1.05 GB / 4.22 GB (25%)');
    assert.ok(banner.element.queryByTestId('local-model-download-pause'));

    // Insufficient space shows gentle required/available space hint + Retry button
    banner.update({
      state: 'insufficient_space',
      requiredBytes: 5_500_000_000,
      availableBytes: 1_800_000_000
    });
    const bodyText = banner.element.queryByTestId('local-model-download-body').textContent;
    assert.match(bodyText, /5.50 GB/);
    assert.match(bodyText, /1.80 GB/);
    assert.ok(banner.element.queryByTestId('local-model-download-retry'));

    banner.destroy();
    assert.equal(body.children.length, 0);
  });

  it('switches cleanly across EN / ZH / JA locales', () => {
    for (const [locale, expectedPause, expectedTitleRe] of [
      ['en', 'Pause', /Downloading local companion model/],
      ['zh', '暂停', /正在下载本地陪伴模型/],
      ['ja', '一時停止', /ローカルモデルをダウンロード中/]
    ]) {
      const view = buildLocalModelDownloadBannerView(
        { state: 'downloading', downloadedBytes: 100, totalBytes: 1000, percent: 10 },
        locale
      );
      assert.equal(view.action?.label, expectedPause);
      assert.match(view.title, expectedTitleRe);
      assert.ok(view.fallbackNote.length > 0);
    }

    const { doc } = createMiniDom();
    const banner = createLocalModelDownloadStatusBanner({
      doc,
      locale: 'en',
      initialSnapshot: { state: 'paused', downloadedBytes: 500, totalBytes: 1000, percent: 50 }
    });
    assert.equal(banner.element.queryByTestId('local-model-download-resume').textContent, 'Resume');
    banner.setLocale('zh');
    assert.equal(banner.element.queryByTestId('local-model-download-resume').textContent, '继续下载');
    banner.setLocale('ja');
    assert.equal(banner.element.queryByTestId('local-model-download-resume').textContent, '再開');
    banner.destroy();
  });

  it('invokes Start / Pause / Resume / Retry callbacks and wires bridge lifecycle', async () => {
    const { doc } = createMiniDom();
    const calls = [];
    let pushSnap = null;
    let unsubscribed = false;

    const bridge = {
      getDownloadStatus: async () => ({
        state: 'downloading',
        downloadedBytes: 500,
        totalBytes: 1000,
        percent: 50
      }),
      startDownload: async () => {
        calls.push('bridge:start');
        return { state: 'downloading', downloadedBytes: 0, totalBytes: 1000, percent: 0 };
      },
      pauseDownload: async () => {
        calls.push('bridge:pause');
        return { state: 'paused', downloadedBytes: 500, totalBytes: 1000, percent: 50 };
      },
      resumeDownload: async () => {
        calls.push('bridge:resume');
        return { state: 'downloading', downloadedBytes: 500, totalBytes: 1000, percent: 50 };
      },
      onDownloadStatus: (cb) => {
        pushSnap = cb;
        return () => {
          unsubscribed = true;
        };
      }
    };

    const banner = createLocalModelDownloadStatusBanner({ doc, bridge, locale: 'en' });
    // Flush initial getDownloadStatus microtask
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(banner.element.getAttribute('data-state'), 'downloading');

    banner.element.queryByTestId('local-model-download-pause').click();
    await Promise.resolve();
    assert.equal(banner.element.getAttribute('data-state'), 'paused');

    banner.element.queryByTestId('local-model-download-resume').click();
    await Promise.resolve();
    assert.equal(banner.element.getAttribute('data-state'), 'downloading');

    pushSnap({ state: 'error', code: 'DOWNLOAD_NETWORK_ERROR' });
    assert.equal(banner.element.getAttribute('data-state'), 'error');
    banner.element.queryByTestId('local-model-download-retry').click();
    await Promise.resolve();

    assert.deepEqual(calls, ['bridge:pause', 'bridge:resume', 'bridge:start']);

    banner.destroy();
    assert.equal(unsubscribed, true);
  });

  it('never leaks raw ENOSPC, error messages, or stack traces into rendered UI', () => {
    const hostileSnapshot = {
      state: 'insufficient_space',
      code: 'ENOSPC: no space left on device, write',
      error: 'Error: ENOSPC\n    at Object.writeSync (node:fs:123:45)',
      message: 'ENOSPC stack trace',
      requiredBytes: 5_500_000_000,
      availableBytes: 1_000_000_000
    };
    for (const locale of ['en', 'zh', 'ja']) {
      for (const state of ['insufficient_space', 'error']) {
        const view = buildLocalModelDownloadBannerView(
          { ...hostileSnapshot, state },
          locale
        );
        const combined = `${view.title} ${view.body} ${view.fallbackNote}`;
        assert.doesNotMatch(combined, /ENOSPC|writeSync|node:fs|Error:/);
      }
    }
  });
});
