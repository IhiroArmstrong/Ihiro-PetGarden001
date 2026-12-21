/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// 5173 D #7 / #8 / #9: elements marked hidden must compute to display:none
// even when their own class sets display:flex. Checks computed style, not
// just the hidden attribute.
//
// The three components used to be loaded with `import('/src/ui/*.js')` from a
// Vite dev server on a hardcoded :5217, which always fails under the default
// Playwright config (static dist server on :5199, no /src modules). Instead,
// the spec bundles the same source modules once with Vite's build API into an
// IIFE and injects it into a blank page, so it runs the same on the static
// dist server, the dev server, or with no server at all.

import { test, expect } from '@playwright/test';
import { chromium } from 'playwright';
import { build } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE_GLOBAL = '__FTHiddenDisplayFixture';

/** @type {import('@playwright/test').Browser} */
let browser;
/** Bundled component modules (JS) and any CSS they import. */
let fixture = { js: '', css: '' };

async function bundleFixture() {
  const result = await build({
    configFile: false,
    root: ROOT,
    logLevel: 'error',
    define: { 'import.meta.env.VITE_FT_QA_BOOT': JSON.stringify('1') },
    build: {
      write: false,
      minify: false,
      lib: {
        entry: path.join(ROOT, 'e2e/helpers/hidden-display-5173-fixture-entry.js'),
        formats: ['iife'],
        name: FIXTURE_GLOBAL,
        fileName: 'hidden-display-5173-fixture'
      }
    }
  });
  const outputs = Array.isArray(result) ? result : [result];
  const js = [];
  const css = [];
  for (const out of outputs) {
    for (const item of out.output ?? []) {
      if (item.type === 'chunk' && item.isEntry) js.push(item.code);
      else if (item.type === 'asset' && item.fileName.endsWith('.css')) {
        css.push(String(item.source));
      }
    }
  }
  if (js.length !== 1) {
    throw new Error(`hidden-display fixture bundle: expected 1 entry chunk, got ${js.length}`);
  }
  return { js: js[0], css: css.join('\n') };
}

test.beforeAll(async () => {
  fixture = await bundleFixture();
  browser = await chromium.launch();
});

test.afterAll(async () => {
  await browser?.close();
});

async function blankPage() {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 }
  });
  const page = await context.newPage();
  // about:blank needs no HTTP server, so the page does not depend on any port.
  await page.goto('about:blank');
  if (fixture.css) await page.addStyleTag({ content: fixture.css });
  await page.addScriptTag({ content: fixture.js });
  return page;
}

const displayOf = (page, selector) =>
  page.locator(selector).first().evaluate((el) => getComputedStyle(el).display);

test('5173 #7 Guided meditation: hidden list / prestart / player compute display:none', async () => {
  const page = await blankPage();
  await page.evaluate(() => {
    const { GuidedMeditationUI } = window.__FTHiddenDisplayFixture;
    const ui = new GuidedMeditationUI(document.body);
    window.__gm = ui;
    ui.open();
  });
  const list = '[data-testid="guided-meditation-list"]';
  const prestart = '[data-testid="guided-meditation-music-prompt"]';
  const player = '[data-testid="guided-meditation-player"]';

  // List screen: list shown, the other two hidden.
  expect(await displayOf(page, list)).toBe('flex');
  await expect(page.locator(prestart)).toHaveJSProperty('hidden', true);
  expect(await displayOf(page, prestart)).toBe('none');
  expect(await displayOf(page, player)).toBe('none');

  // Pick a lesson -> prestart prompt; list must disappear.
  await page
    .locator('[data-testid="guided-meditation-lesson-breath-anchor-beginner"]')
    .click();
  await expect(page.locator(prestart)).toHaveJSProperty('hidden', false);
  expect(await displayOf(page, prestart)).not.toBe('none');
  await expect(page.locator(list)).toHaveJSProperty('hidden', true);
  expect(await displayOf(page, list)).toBe('none');
  expect(await displayOf(page, player)).toBe('none');

  // Continue without music -> player; list and prompt must disappear.
  await page.locator('[data-testid="guided-meditation-music-no"]').click();
  await expect(page.locator(player)).toHaveJSProperty('hidden', false);
  expect(await displayOf(page, player)).not.toBe('none');
  expect(await displayOf(page, list)).toBe('none');
  expect(await displayOf(page, prestart)).toBe('none');
  await page.context().close();
});

test("5173 #8 Yin's Collections: hidden detail layer computes display:none; reopen restores place and clicks", async () => {
  const page = await blankPage();
  await page.evaluate(() => {
    const { FocusCoinsPanelUI } = window.__FTHiddenDisplayFixture;
    window.__coin = new FocusCoinsPanelUI(document.body);
    window.__coin.open();
  });
  const panel = page.locator('#yin-coin-panel');
  const detail = page.locator('[data-testid="yin-coin-curio-detail"]');
  const title = page.locator('#yin-coin-panel-title');
  await page.waitForTimeout(300);

  await expect(detail).toHaveJSProperty('hidden', true);
  expect(await displayOf(page, '[data-testid="yin-coin-curio-detail"]')).toBe('none');
  await expect(title).toBeVisible();
  const titleHit = await title.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {
      coveredByDetail: Boolean(hit?.closest?.('[data-testid="yin-coin-curio-detail"]')),
      inPanel: Boolean(hit?.closest?.('#yin-coin-panel')),
      text: el.textContent
    };
  });
  expect(titleHit.text?.trim().length).toBeGreaterThan(0);
  expect(titleHit.coveredByDetail).toBe(false);
  expect(titleHit.inPanel).toBe(true);

  const firstRect = await panel.boundingBox();

  // Opening a curio detail must still show the detail layer.
  const opened = await page.evaluate(() => {
    const ui = window.__coin;
    const row = document.querySelector('#yin-coin-panel .yin-coin-panel__memorial-row--openable');
    return { hasRow: Boolean(row) };
  });
  if (opened.hasRow) {
    await page.locator('#yin-coin-panel .yin-coin-panel__memorial-row--openable').first().click();
  } else {
    await page.evaluate(() => {
      window.__coin.detail.hidden = false;
    });
  }
  await expect(detail).toHaveJSProperty('hidden', false);
  expect(await displayOf(page, '[data-testid="yin-coin-curio-detail"]')).toBe('flex');

  // Simulate glass-card drag while open: left/top pinned, right/bottom auto.
  await page.evaluate(() => {
    const root = document.getElementById('yin-coin-panel');
    const r = root.getBoundingClientRect();
    root.style.left = r.left + 'px';
    root.style.top = r.top + 'px';
    root.style.right = 'auto';
    root.style.bottom = 'auto';
    root.style.transform = 'none';
    root.style.margin = '0';
  });
  await page.evaluate(() => window.__coin.close());
  await page.waitForTimeout(400);

  // Simulate home v2 idle suppression while closed.
  await page.evaluate(() => {
    const root = document.getElementById('yin-coin-panel');
    root.hidden = true;
    root.style.setProperty('display', 'none', 'important');
    root.style.setProperty('visibility', 'hidden', 'important');
    root.style.setProperty('opacity', '0', 'important');
    root.style.setProperty('pointer-events', 'none', 'important');
    root.style.setProperty('position', 'absolute', 'important');
    root.style.setProperty('left', '-10000px', 'important');
    root.style.setProperty('top', '-10000px', 'important');
    root.remove();
  });

  await page.evaluate(() => window.__coin.open());
  await page.waitForTimeout(300);
  await expect(panel).toBeVisible();
  const state = await panel.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 20);
    return {
      rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
      vw: window.innerWidth,
      vh: window.innerHeight,
      pointerEvents: cs.pointerEvents,
      hitInside: Boolean(hit?.closest?.('#yin-coin-panel')),
      detailDisplay: getComputedStyle(
        el.querySelector('[data-testid="yin-coin-curio-detail"]')
      ).display
    };
  });
  expect(state.rect.top).toBeGreaterThanOrEqual(0);
  expect(state.rect.left).toBeGreaterThanOrEqual(0);
  expect(state.rect.bottom).toBeLessThanOrEqual(state.vh);
  expect(state.rect.right).toBeLessThanOrEqual(state.vw);
  expect(state.pointerEvents).not.toBe('none');
  expect(state.hitInside).toBe(true);
  expect(state.detailDisplay).toBe('none');
  if (firstRect) {
    expect(Math.abs(state.rect.right - (firstRect.x + firstRect.width))).toBeLessThan(2);
    expect(Math.abs(state.rect.top - firstRect.y)).toBeLessThan(2);
  }
  // Clickable: the close button closes the panel.
  await page.locator('[data-testid="yin-coin-close"]').click({ timeout: 5_000 });
  await expect.poll(() => page.evaluate(() => window.__coin.isOpen())).toBe(false);
  await page.context().close();
});

test('5173 #9 Thought Drop: hidden Keep / Not now row computes display:none', async () => {
  const page = await blankPage();
  await page.evaluate(() => {
    const { ConfideToYinUI } = window.__FTHiddenDisplayFixture;
    const ui = new ConfideToYinUI(document.body);
    window.__confide = ui;
    ui.open();
  });
  const actions = '[data-testid="confide-growth-journal-ask"] .confide-to-yin__memory-consent-actions';
  await page.evaluate(() => {
    const ui = window.__confide;
    ui.journalConsentWrap.hidden = false;
    ui.journalConsentActions.hidden = false;
  });
  expect(await displayOf(page, actions)).toBe('flex');
  await expect(page.locator('[data-testid="confide-growth-journal-keep"]')).toBeVisible();

  // After Keep / Not now the code sets journalConsentActions.hidden = true.
  await page.evaluate(() => {
    window.__confide.journalConsentActions.hidden = true;
  });
  expect(await displayOf(page, actions)).toBe('none');
  await expect(page.locator('[data-testid="confide-growth-journal-keep"]')).toBeHidden();
  await expect(page.locator('[data-testid="confide-growth-journal-skip"]')).toBeHidden();
  await page.context().close();
});
