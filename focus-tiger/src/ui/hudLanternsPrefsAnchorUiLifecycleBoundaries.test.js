/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 12-F regression: HUD / lanterns / prefs / anchor UI lifecycle boundaries.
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

async function openPage({ blockStorage = false, desktopShell = false } = {}) {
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
  if (desktopShell) {
    await page.addInitScript(() => {
      let state = false;
      window.__aotNative = () => state;
      window.desktopShell = {
        isDesktop: true,
        getAlwaysOnTop: () => {
          const snap = state;
          return new Promise((r) => setTimeout(() => r(snap), 600));
        },
        setAlwaysOnTop: (v) =>
          new Promise((r) =>
            setTimeout(() => {
              state = Boolean(v);
              r(state);
            }, 50)
          )
      };
    });
  }
  await page.goto(baseUrl + '/?product=1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  return page;
}

test('blocked localStorage: co-practice contract, kindness badges and lanterns mount without SecurityError', async () => {
  const page = await openPage({ blockStorage: true });
  try {
    const out = await page.evaluate(async () => {
      const res = {};
      const mk = () => {
        const d = document.createElement('div');
        document.body.appendChild(d);
        return d;
      };
      const run = async (name, fn) => {
        try {
          res[name] = 'ok:' + String(await fn());
        } catch (e) {
          res[name] = 'throw:' + e.name;
        }
      };
      await run('contract', async () => {
        const m = await import('/src/ui/coPracticeContractMount.js');
        const host = mk();
        m.mountCoPracticeContractSurface(host, {});
        return host.querySelectorAll('.co-practice-contract__row').length > 0;
      });
      await run('badges', async () => {
        const m = await import('/src/ui/TipKindnessBadgesChrome.js');
        const c = new m.TipKindnessBadgesChrome(mk(), {});
        c.refresh();
        c.destroy();
        return true;
      });
      await run('lanterns', async () => {
        const m = await import('/src/ui/QuietTogetherLanternsChrome.js');
        const c = new m.QuietTogetherLanternsChrome(mk(), {});
        c.refresh();
        c.destroy();
        return true;
      });
      return res;
    });
    assert.deepEqual(out, {
      contract: 'ok:true',
      badges: 'ok:true',
      lanterns: 'ok:true'
    });
  } finally {
    await page.close();
  }
});

test('normal storage: co-practice contract still reads provided storage handler', async () => {
  const page = await openPage();
  try {
    const ok = await page.evaluate(async () => {
      const m = await import('/src/ui/coPracticeContractMount.js');
      const host = document.createElement('div');
      document.body.appendChild(host);
      let reads = 0;
      const storage = {
        getItem() {
          reads += 1;
          return null;
        },
        setItem() {},
        removeItem() {}
      };
      m.mountCoPracticeContractSurface(host, { getStorage: () => storage });
      return host.querySelectorAll('.co-practice-contract__row').length > 0;
    });
    assert.equal(ok, true);
  } finally {
    await page.close();
  }
});

test('awareness card: re-show during fade removes the fading card (no ghost duplicate)', async () => {
  const page = await openPage();
  try {
    const out = await page.evaluate(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const m = await import('/src/ui/FocusAwarenessCardUI.js');
      const c = document.createElement('div');
      document.body.appendChild(c);
      const ui = new m.FocusAwarenessCardUI(c);
      ui.tryShow();
      ui.hide();
      ui.tryShow();
      const current = ui.root;
      await sleep(700);
      const res = {
        cards: c.querySelectorAll('#focus-awareness-card').length,
        currentConnected: current.isConnected,
        visible: ui.isVisible()
      };
      ui.destroy();
      res.afterDestroy = c.querySelectorAll('#focus-awareness-card').length;
      return res;
    });
    assert.deepEqual(out, {
      cards: 1,
      currentConnected: true,
      visible: true,
      afterDestroy: 0
    });
  } finally {
    await page.close();
  }
});

test('awareness card: immediate hide / destroy during fade removes the fading card', async () => {
  const page = await openPage();
  try {
    const out = await page.evaluate(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const m = await import('/src/ui/FocusAwarenessCardUI.js');
      const c1 = document.createElement('div');
      document.body.appendChild(c1);
      const a = new m.FocusAwarenessCardUI(c1);
      a.tryShow();
      a.hide();
      a.hide({ immediate: true });
      const immediate = c1.querySelectorAll('#focus-awareness-card').length;

      const c2 = document.createElement('div');
      document.body.appendChild(c2);
      const b = new m.FocusAwarenessCardUI(c2);
      b.tryShow();
      b.hide();
      b.destroy();
      const destroyed = c2.querySelectorAll('#focus-awareness-card').length;

      const c3 = document.createElement('div');
      document.body.appendChild(c3);
      const d = new m.FocusAwarenessCardUI(c3);
      d.tryShow();
      d.hide();
      await sleep(700);
      const natural = c3.querySelectorAll('#focus-awareness-card').length;
      const naturalRoot = d.root;
      d.destroy();
      return { immediate, destroyed, natural, naturalRootCleared: naturalRoot === null };
    });
    assert.deepEqual(out, {
      immediate: 0,
      destroyed: 0,
      natural: 0,
      naturalRootCleared: true
    });
  } finally {
    await page.close();
  }
});

test('always-on-top: stale hydrate read does not overwrite a toggle made while opening', async () => {
  const page = await openPage({ desktopShell: true });
  try {
    const out = await page.evaluate(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const m = await import('/src/ui/AlwaysOnTopPreferenceUI.js');
      const d = document.createElement('div');
      document.body.appendChild(d);
      const ui = new m.AlwaysOnTopPreferenceUI(d, {});
      ui.openPanel();
      await sleep(100);
      ui.toggleInput.checked = true;
      ui.toggleInput.dispatchEvent(new Event('change'));
      await sleep(1200);
      return {
        checked: ui.toggleInput.checked,
        enabled: ui._enabled,
        native: window.__aotNative()
      };
    });
    assert.deepEqual(out, { checked: true, enabled: true, native: true });
  } finally {
    await page.close();
  }
});

test('always-on-top: hydrate still applies when no toggle raced it, and later toggles settle on latest', async () => {
  const page = await openPage({ desktopShell: true });
  try {
    const out = await page.evaluate(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const m = await import('/src/ui/AlwaysOnTopPreferenceUI.js');
      const d = document.createElement('div');
      document.body.appendChild(d);
      const ui = new m.AlwaysOnTopPreferenceUI(d, {});
      // seed native = true
      await window.desktopShell.setAlwaysOnTop(true);
      ui.openPanel();
      await sleep(900);
      const hydrated = ui.toggleInput.checked;
      // refresh (hydrate) racing with a toggle to off
      ui.refresh();
      await sleep(100);
      ui.toggleInput.checked = false;
      ui.toggleInput.dispatchEvent(new Event('change'));
      await sleep(1200);
      return { hydrated, checked: ui.toggleInput.checked, native: window.__aotNative() };
    });
    assert.deepEqual(out, { hydrated: true, checked: false, native: false });
  } finally {
    await page.close();
  }
});
