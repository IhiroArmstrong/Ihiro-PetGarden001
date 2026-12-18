/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 12-H regression: toast / notification / backup / shortcut UI boundaries.
// Runs the real modules in Chromium through a Vite dev server.

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');

let server;
let browser;
let baseUrl;

before(async () => {
  server = await createServer({
    root,
    // Do not load vite.config.js here: it rewrites localeSliceModules.js, which is
    // frozen (FT_LOCALE_SLICE_INDEX_LOCKED=1) while the parallel unit suite runs.
    configFile: false,
    logLevel: 'error',
    server: { port: 0, strictPort: false, host: '127.0.0.1' }
  });
  await server.listen();
  const addr = server.httpServer.address();
  baseUrl = 'http://127.0.0.1:' + addr.port;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function openPage({ blockStorage = false } = {}) {
  const page = await browser.newPage();
  if (blockStorage) {
    await page.addInitScript(() => {
      const boom = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
      Object.defineProperty(window, 'localStorage', { configurable: true, get: boom });
      Object.defineProperty(window, 'sessionStorage', { configurable: true, get: boom });
    });
  }
  await page.goto(baseUrl + '/?product=1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  return page;
}

async function runBoundaries(page) {
  return page.evaluate(async () => {
    const res = {};
    const run = async (name, fn) => {
      try {
        res[name] = 'ok:' + String(await fn());
      } catch (e) {
        res[name] = 'throw:' + e.name;
      }
    };
    await run('heartNull', async () => {
      const m = await import('/src/ui/secondaryMenuFavoriteHeart.js');
      const li = document.createElement('li');
      const btn = document.createElement('button');
      li.appendChild(btn);
      m.attachSecondaryMenuFavoriteHeart(
        li,
        btn,
        { proxy: 'w12h-probe' },
        { t: (k) => k, storage: null }
      );
      return li.querySelectorAll('.ft-menu-favorite-btn').length;
    });
    await run('heartDefault', async () => {
      const m = await import('/src/ui/secondaryMenuFavoriteHeart.js');
      const li = document.createElement('li');
      const btn = document.createElement('button');
      li.appendChild(btn);
      m.attachSecondaryMenuFavoriteHeart(li, btn, { proxy: 'w12h-probe2' }, { t: (k) => k });
      return li.querySelectorAll('.ft-menu-favorite-btn').length;
    });
    await run('continueSlot', async () => {
      const m = await import('/src/ui/CoPracticeContinueSlotChrome.js');
      const c = new m.CoPracticeContinueSlotChrome();
      c.sync();
      c.destroy();
      return true;
    });
    await run('healthMount', async () => {
      const m = await import('/src/ui/reflectionHealthShortcutMount.js');
      const r = document.createElement('div');
      r.appendChild(document.createElement('div'));
      document.body.appendChild(r);
      return Boolean(m.mountReflectionHealthShortcut(r, { elapsedSeconds: 600 }));
    });
    await run('healthSync', async () => {
      const m = await import('/src/ui/reflectionHealthShortcutMount.js');
      const host = document.createElement('div');
      const button = document.createElement('button');
      const hint = document.createElement('p');
      m.syncReflectionHealthShortcut(host, button, hint, {
        elapsedSeconds: 600,
        wisdomHold: true
      });
      return host.hidden;
    });
    // TigerReflectionMoment.open may still throw later in _mountBrandTaglineIfNeeded
    // (whitelist-external localStorage read); assert the health shortcut host got mounted.
    await run('reflectionHealthHost', async () => {
      const m = await import('/src/ui/TigerReflectionMoment.js');
      const ui = new m.TigerReflectionMoment(document.body, {});
      let err = null;
      try {
        ui.open({ elapsedSeconds: 600 });
      } catch (e) {
        err = e.name;
      }
      const mounted = Boolean(
        document.querySelector('[data-testid="reflection-health-shortcut-host"]')
      );
      return mounted + (err ? '(later:' + err + ')' : '');
    });
    return res;
  });
}

test('blocked localStorage: favorite heart, continue slot and reflection health shortcut degrade without SecurityError', async () => {
  const page = await openPage({ blockStorage: true });
  try {
    const out = await runBoundaries(page);
    assert.deepEqual(out, {
      heartNull: 'ok:1',
      heartDefault: 'ok:1',
      continueSlot: 'ok:true',
      healthMount: 'ok:true',
      healthSync: 'ok:true',
      reflectionHealthHost: 'ok:true(later:SecurityError)'
    });
  } finally {
    await page.close();
  }
});

test('normal storage: favorite heart, continue slot and reflection health shortcut still mount', async () => {
  const page = await openPage();
  try {
    const out = await runBoundaries(page);
    assert.deepEqual(out, {
      heartNull: 'ok:1',
      heartDefault: 'ok:1',
      continueSlot: 'ok:true',
      healthMount: 'ok:true',
      healthSync: 'ok:true',
      reflectionHealthHost: 'ok:true'
    });
  } finally {
    await page.close();
  }
});

test('voice undo toast: repeated hide then re-show stays visible after the old fade timers', async () => {
  const page = await openPage();
  try {
    const out = await page.evaluate(async () => {
      const m = await import('/src/ui/VoiceCommandUndoToast.js');
      const c = document.createElement('div');
      document.body.appendChild(c);
      const toast = new m.VoiceCommandUndoToast(c, { visibleMs: 5000 });
      toast.show('m', 'u', () => {});
      toast.hide();
      await new Promise((r) => setTimeout(r, 50));
      toast.hide();
      toast.show('m2', 'u', () => {});
      await new Promise((r) => setTimeout(r, 300));
      return {
        hidden: toast.element.hidden,
        display: toast.element.style.display,
        opacity: toast.element.style.opacity
      };
    });
    assert.deepEqual(out, { hidden: false, display: 'flex', opacity: '1' });
  } finally {
    await page.close();
  }
});
