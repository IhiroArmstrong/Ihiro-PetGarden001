/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PORTFOLIO_PDF_CSP,
  buildGrowthPortfolioPdfHtml,
  escapePortfolioHtml
} from './portfolioPdfHtml.js';
import {
  buildGrowthPortfolioPdfFilename,
  exportGrowthPortfolioPdf
} from './portfolioPdfExporter.js';

const safeItems = [
  { title: 'Morning sit', body: 'Sat quietly before work.', dateLabel: 'Dec 2', category: 'Practice' },
  { title: 'Evening note', body: 'One thing I was grateful for.' }
];

function makeHarness(overrides = {}) {
  const log = { windows: [], dialogs: [], writes: [], destroyed: 0, constructed: 0 };
  class FakeWindow {
    constructor(options) {
      log.constructed += 1;
      this.options = options;
      this.destroyed = false;
      this.handlers = {};
      const self = this;
      this.webContents = {
        on(name, fn) {
          self.handlers[name] = fn;
        },
        setWindowOpenHandler(fn) {
          self.openHandler = fn;
        },
        async printToPDF(opts) {
          self.printOpts = opts;
          if (overrides.printThrows) throw new Error('print failed');
          return Buffer.from('%PDF-1.4 mock');
        }
      };
      log.windows.push(this);
    }
    async loadURL(url) {
      this.loadedUrl = url;
      if (overrides.loadThrows) throw new Error('load failed');
    }
    isDestroyed() {
      return this.destroyed;
    }
    destroy() {
      this.destroyed = true;
      log.destroyed += 1;
    }
  }
  const dialog = {
    async showSaveDialog(...args) {
      log.dialogs.push(args);
      if (overrides.dialogResult) return overrides.dialogResult;
      return { canceled: false, filePath: '/tmp/out/samatia-growth-portfolio.pdf' };
    }
  };
  const fs = {
    async writeFile(p, buf) {
      if (overrides.writeThrows) throw new Error('write failed');
      log.writes.push({ path: p, buf });
    }
  };
  return { log, deps: { BrowserWindow: FakeWindow, dialog, fs } };
}

describe('portfolioPdfHtml · escaping and external resources', () => {
  it('escapes all HTML-significant characters', () => {
    assert.equal(escapePortfolioHtml(`<a href="x" title='y'>&</a>`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  });

  it('neutralises XSS / HTML injection in every field', () => {
    const out = buildGrowthPortfolioPdfHtml({
      title: '<script>alert(1)</script>',
      subtitle: '<img src=x onerror=alert(1)>',
      rangeLabel: '"><svg onload=alert(1)>',
      exportedDateLabel: '</style><script>alert(2)</script>',
      items: [
        {
          title: '<script>alert(3)</script>',
          body: '"><svg onload=alert(4)><img src=x onerror=alert(5)>',
          category: '<iframe src="x"></iframe>',
          dateLabel: '<a href="#">x</a>'
        }
      ]
    });
    assert.equal(out.ok, true);
    assert.doesNotMatch(out.html, /<script/i);
    assert.doesNotMatch(out.html, /<img/i);
    assert.doesNotMatch(out.html, /<svg/i);
    assert.doesNotMatch(out.html, /<iframe/i);
    assert.doesNotMatch(out.html, /<a\b/i);
    assert.doesNotMatch(out.html, /onerror\s*=/i);
    assert.doesNotMatch(out.html, /onload\s*=/i);
  });

  it('blocks external links / resources and ships a strict CSP', () => {
    const out = buildGrowthPortfolioPdfHtml({
      title: 'Portfolio',
      items: [
        {
          title: 'Links',
          body: 'see https://evil.example/tracker.png and http://evil.example javascript:alert(1) data:text/html,x file:///etc/passwd focus-tiger://x'
        }
      ]
    });
    assert.equal(out.ok, true);
    assert.ok(out.html.includes(PORTFOLIO_PDF_CSP));
    assert.match(out.html, /default-src 'none'/);
    assert.doesNotMatch(out.html, /https?:/i);
    assert.doesNotMatch(out.html, /javascript:/i);
    assert.doesNotMatch(out.html, /file:\/\//i);
    assert.doesNotMatch(out.html, /focus-tiger:/i);
    assert.doesNotMatch(out.html, /<link/i);
    assert.doesNotMatch(out.html, /<img/i);
    assert.doesNotMatch(out.html, /url\(\s*['"]?http/i);
    assert.doesNotMatch(out.html, /@import/i);
    assert.doesNotMatch(out.html, /<script/i);
  });

  it('footer is default OFF and opt-in ON', () => {
    const off = buildGrowthPortfolioPdfHtml({ items: safeItems });
    assert.equal(off.footerIncluded, false);
    assert.ok(!off.html.includes('Made with Samatia · twinsology.com'));
    const on = buildGrowthPortfolioPdfHtml({ items: safeItems, includeFooter: true });
    assert.equal(on.footerIncluded, true);
    assert.ok(on.html.includes('Made with Samatia · twinsology.com'));
    assert.match(off.html, /break-inside: avoid/);
  });
});

describe('portfolioPdfHtml · crisis filter', () => {
  it('excludes crisis items and fails closed when the checker throws or is missing', () => {
    const mixed = buildGrowthPortfolioPdfHtml({
      items: [...safeItems, { title: 'I want to kill myself' }, { title: 'x', body: 'suicide' }]
    });
    assert.equal(mixed.items.length, 2);
    assert.ok(!/suicide|kill myself/.test(mixed.html));
    const throwing = buildGrowthPortfolioPdfHtml({
      items: safeItems,
      crisisChecker: () => {
        throw new Error('boom');
      }
    });
    assert.deepEqual(throwing, { ok: false, reason: 'no-safe-items' });
    assert.deepEqual(buildGrowthPortfolioPdfHtml({ items: safeItems, crisisChecker: null }), {
      ok: false,
      reason: 'no-safe-items'
    });
  });
});

describe('portfolioPdfExporter', () => {
  it('default filename is samatia-growth-portfolio-<range>-<date>.pdf', () => {
    assert.equal(
      buildGrowthPortfolioPdfFilename({ range: 'thisYear', now: new Date(2026, 11, 9) }),
      'samatia-growth-portfolio-thisYear-2026-12-09.pdf'
    );
  });

  it('prints with a hardened hidden sandboxed window and destroys it', async () => {
    const { log, deps } = makeHarness();
    const res = await exportGrowthPortfolioPdf(
      { items: safeItems, range: 'thisYear' },
      { ...deps, now: new Date(2026, 11, 29) }
    );
    assert.equal(res.ok, true);
    assert.equal(log.constructed, 1);
    const win = log.windows[0];
    assert.equal(win.options.show, false);
    assert.equal(win.options.webPreferences.sandbox, true);
    assert.equal(win.options.webPreferences.contextIsolation, true);
    assert.equal(win.options.webPreferences.nodeIntegration, false);
    assert.equal(win.options.webPreferences.javascript, false);
    assert.equal(win.options.webPreferences.webSecurity, true);
    assert.ok(win.loadedUrl.startsWith('data:text/html;charset=utf-8,'));
    const html = decodeURIComponent(win.loadedUrl.slice('data:text/html;charset=utf-8,'.length));
    assert.ok(html.includes('Morning sit'));
    assert.equal(win.printOpts.printBackground, true);
    assert.equal(win.printOpts.pageSize, 'A4');
    assert.equal(log.writes.length, 1);
    assert.equal(log.destroyed, 1);
    const dialogOpts = log.dialogs[0][0];
    assert.equal(dialogOpts.defaultPath, 'samatia-growth-portfolio-thisYear-2026-12-29.pdf');
    assert.deepEqual(dialogOpts.filters, [{ name: 'PDF', extensions: ['pdf'] }]);
    // navigation + new windows denied
    let prevented = false;
    win.handlers['will-navigate']({ preventDefault: () => { prevented = true; } }, 'https://evil.example');
    assert.equal(prevented, true);
    assert.deepEqual(win.openHandler(), { action: 'deny' });
  });

  it('returns canceled without creating a window', async () => {
    const { log, deps } = makeHarness({ dialogResult: { canceled: true } });
    const res = await exportGrowthPortfolioPdf({ items: safeItems }, deps);
    assert.deepEqual(res, { ok: false, canceled: true });
    assert.equal(log.constructed, 0);
  });

  it('all-crisis payload returns no-safe-items before dialog or window', async () => {
    const { log, deps } = makeHarness();
    const res = await exportGrowthPortfolioPdf({ items: [{ title: 'suicide' }] }, deps);
    assert.deepEqual(res, { ok: false, reason: 'no-safe-items' });
    const throwing = await exportGrowthPortfolioPdf(
      { items: safeItems },
      { ...deps, crisisChecker: () => { throw new Error('x'); } }
    );
    assert.deepEqual(throwing, { ok: false, reason: 'no-safe-items' });
    assert.equal(log.dialogs.length, 0);
    assert.equal(log.constructed, 0);
  });

  for (const stage of ['loadThrows', 'printThrows', 'writeThrows']) {
    it(`destroys the window when ${stage}`, async () => {
      const { log, deps } = makeHarness({ [stage]: true });
      const res = await exportGrowthPortfolioPdf({ items: safeItems }, deps);
      assert.equal(res.ok, false);
      assert.equal(res.reason, 'export-failed');
      assert.equal(log.constructed, 1);
      assert.equal(log.destroyed, 1);
    });
  }

  it('footer default OFF in the printed document', async () => {
    const { log, deps } = makeHarness();
    await exportGrowthPortfolioPdf({ items: safeItems }, deps);
    const html = decodeURIComponent(log.windows[0].loadedUrl.split(',').slice(1).join(','));
    assert.ok(!html.includes('Made with Samatia · twinsology.com'));
  });
});
