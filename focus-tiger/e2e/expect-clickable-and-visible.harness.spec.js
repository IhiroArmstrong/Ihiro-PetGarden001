/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Red-green harness for expect-clickable-and-visible helper (no product bundle).
 *
 * TODO: red path — open-shadow inner control with an in-shadow overlay on top.
 */

import { test, expect } from '@playwright/test';
import {
  expectClickTargetReady,
  expectClickableAndVisible
} from './helpers/expect-clickable-and-visible.js';

const FIXTURE = `
<!doctype html>
<html>
  <body style="margin:0;min-height:720px">
    <button id="ft-harness-target" type="button" style="position:fixed;left:40px;top:40px;width:120px;height:40px;z-index:2">
      Target
    </button>
    <div id="ft-harness-panel" hidden style="position:fixed;left:40px;top:120px;padding:8px;border:1px solid #333">Panel open</div>
    <div id="ft-harness-blocker" hidden style="position:fixed;inset:0;background:rgba(0,0,0,.2);z-index:50"></div>
  </body>
</html>
`;

async function loadHarness(page, mutate) {
  await page.setContent(FIXTURE, { waitUntil: 'domcontentloaded' });
  if (mutate) await mutate(page);
  await page.evaluate(() => {
    const btn = document.getElementById('ft-harness-target');
    const panel = document.getElementById('ft-harness-panel');
    btn?.addEventListener('click', () => {
      if (panel) panel.hidden = false;
    });
  });
}

test('harness: center hit fails when a fixed overlay covers the target (red)', async ({
  page
}) => {
  await loadHarness(page, async (p) => {
    await p.evaluate(() => {
      const b = document.getElementById('ft-harness-blocker');
      if (b) b.hidden = false;
    });
  });
  const target = page.locator('#ft-harness-target');
  let message = '';
  try {
    await expectClickTargetReady(page, target, 'harness · blocked target');
    expect(true, 'expected hit-test failure').toBe(false);
  } catch (err) {
    message = err instanceof Error ? err.message : String(err);
  }
  expect(message).toMatch(/hit .* instead of target/i);
  expect(message).toMatch(/harness · blocked target/i);
  expect(message).toMatch(/\(\d+,\d+\)/);
  expect(message).toMatch(/#ft-harness-blocker/);
});

test('harness: fully off-viewport target fails in-viewport check (red)', async ({
  page
}) => {
  await loadHarness(page, async (p) => {
    await p.evaluate(() => {
      const btn = document.getElementById('ft-harness-target');
      if (btn) {
        btn.style.top = 'calc(100vh - 12px)';
        btn.style.left = '40px';
      }
    });
  });
  const target = page.locator('#ft-harness-target');
  let message = '';
  try {
    await expectClickTargetReady(page, target, 'harness · off-screen', {
      skipScroll: true
    });
    expect(true, 'expected viewport failure').toBe(false);
  } catch (err) {
    message = err instanceof Error ? err.message : String(err);
  }
  expect(message).toMatch(/not fully in viewport|outside viewport/i);
  expect(message).toMatch(/harness · off-screen/i);
  expect(message).toMatch(/\(\d+,\d+\)/);
});

test('harness: open shadow inner control passes center hit (green)', async ({
  page
}) => {
  await page.setContent(
    `
    <div id="ft-harness-shadow-host" style="position:fixed;left:40px;top:200px"></div>
  `,
    { waitUntil: 'domcontentloaded' }
  );
  await page.evaluate(() => {
    const host = document.getElementById('ft-harness-shadow-host');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML =
      '<button id="ft-harness-shadow-btn" type="button" style="width:120px;height:40px">Shadow</button>';
  });
  const btn = page.locator('#ft-harness-shadow-btn');
  await expectClickTargetReady(page, btn, 'harness · shadow inner');
});

test('harness: unobstructed click opens panel (green)', async ({ page }) => {
  await loadHarness(page);
  const target = page.locator('#ft-harness-target');
  await expectClickableAndVisible(page, target, 'harness · open panel', {
    kind: 'panelOpen',
    locator: page.locator('#ft-harness-panel:not([hidden])'),
    timeoutMs: 500
  });
  await expect(page.locator('#ft-harness-panel')).toBeVisible();
});