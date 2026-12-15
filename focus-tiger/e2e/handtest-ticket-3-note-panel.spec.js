/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 11/27 original sentences · ticket 3 (note panel) verbatim lock.
 * Rows 3 · 5 · 8 · 17 — normal wide desktop `?product=1` only.
 * Recipes: docs/issue-entries/fix-handtest-ticket-3-verbatim-lock.md
 */

import { test, expect } from '@playwright/test';
import { dismissColdStartOverlay } from './helpers/cold-start-overlay.js';
import {
  openFreshProductShell,
  pickWideMoreRadialGroup
} from './helpers/product-shell.js';

test.use({ viewport: { width: 1280, height: 900 } });

async function readyIdle(page) {
  await openFreshProductShell(page, { path: '/?product=1' });
  await dismissColdStartOverlay(page);
}

async function openNotePanel(page) {
  const note = page.locator('.ambient-soundscape__mute');
  await expect(note).toBeVisible({ timeout: 15_000 });
  await note.click({ force: true });
  await expect(page.locator('.ambient-soundscape__panel')).toBeVisible({
    timeout: 5_000
  });
}

async function startGuidedMeditationPlayer(page) {
  await page.locator('#ft-wide-more-btn').click();
  await pickWideMoreRadialGroup(page, 'MENU_GROUP_PRACTICE');
  const menu = page.locator('#ft-wide-more-menu');
  await expect(menu).toBeVisible({ timeout: 5_000 });
  await menu.locator('[data-proxy="guided-meditation"]').click();
  await expect(page.locator('[data-testid="guided-meditation"]')).toBeVisible({
    timeout: 3_000
  });
  await page.getByTestId('guided-meditation-lesson-breath-anchor-beginner').click();
  await expect(page.getByTestId('guided-meditation-music-prompt')).toBeVisible({
    timeout: 3_000
  });
  await page.getByTestId('guided-meditation-music-no').click();
  await expect(page.getByTestId('guided-meditation-player')).toBeVisible({
    timeout: 3_000
  });
}

test('row 3: opening the note does not close collections', async ({ page }) => {
  await readyIdle(page);
  const enter = page.locator('[data-testid=ft-home-memorabilia-enter]');
  await expect(enter).toBeVisible({ timeout: 15_000 });
  await enter.click();
  const panel = page.locator('#yin-coin-panel');
  await expect(panel).toBeVisible({ timeout: 3_000 });
  await expect(panel).toHaveClass(/is-visible/);
  await openNotePanel(page);
  await expect(page.locator('.ambient-soundscape__panel')).toBeVisible();
  await expect(panel, '一点音符不得关掉收藏窗').toBeVisible({ timeout: 1_000 });
  await expect(panel).toHaveClass(/is-visible/);
  await expect(panel).not.toHaveAttribute('hidden');
});

test('row 3: opening the note does not stop guided meditation', async ({
  page
}) => {
  await readyIdle(page);
  await startGuidedMeditationPlayer(page);
  const player = page.getByTestId('guided-meditation-player');
  await expect(player).toBeVisible();
  const sentenceBefore = (
    await page.getByTestId('guided-meditation-sentence').innerText().catch(() => '')
  ).trim();
  await openNotePanel(page);
  await page.waitForTimeout(1_000);
  await expect(player).toBeVisible({ timeout: 1_000 });
  await expect(page.locator('[data-testid="guided-meditation"]')).toHaveClass(
    /is-visible/
  );
  const stillPlaying = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="guided-meditation"]');
    const playerEl = document.querySelector(
      '[data-testid="guided-meditation-player"]'
    );
    const st = root ? getComputedStyle(root) : null;
    return {
      cardOpen:
        Boolean(root) &&
        root.classList.contains('is-visible') &&
        st &&
        Number(st.opacity) > 0.2,
      playerShown: Boolean(playerEl) && playerEl.hidden !== true
    };
  });
  expect(stillPlaying.cardOpen, '一点音符不得关掉正念窗').toBe(true);
  expect(stillPlaying.playerShown, '一点音符不得停练习播放器').toBe(true);
  await expect(page.getByTestId('guided-meditation-sentence')).toBeVisible();
  void sentenceBefore;
});

test('row 5: Voice announcements toggle lives in the note panel', async ({
  page
}) => {
  await readyIdle(page);
  await openNotePanel(page);
  const toggle = page.locator('#system-tts-announcements-toggle');
  await expect(toggle).toBeVisible();
  await expect(toggle).not.toBeHidden();
  await expect(page.locator('#ambient-voice-toggle-hint')).not.toBeEmpty();
});

test('row 17: built-in track list is reachable in the note panel', async ({
  page
}) => {
  await readyIdle(page);
  await openNotePanel(page);
  const tracks = page.locator('.ambient-soundscape__track');
  await expect(tracks.first()).toBeVisible({ timeout: 5_000 });
  await page.evaluate(() => {
    window.__ambientSoundscapeUI?.setSessionActive?.(false);
  });
  await expect(tracks.first()).toBeVisible({ timeout: 1_000 });
  const count = await tracks.count();
  expect(count, 'Idle 打开音符后曲目单须仍在，不得被 setSessionActive(false) 收起').toBeGreaterThanOrEqual(3);
  const panelHidden = await page.locator('.ambient-soundscape__panel').evaluate(
    (el) => el.hidden === true
  );
  expect(panelHidden, '非 Focusing 时用户打开的音符面板须保留曲目单').toBe(false);
});

test('row 8: with Voice on, guided meditation dispatches practice speech', async ({
  page
}) => {
  await page.addInitScript(() => {
    window.__ftHandtestSpoken = [];
    if (!window.speechSynthesis) return;
    const native = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (utterance) => {
      const text = utterance?.text || '';
      if (text.trim()) window.__ftHandtestSpoken.push(text.trim());
      native(utterance);
    };
  });
  await readyIdle(page);
  await page.evaluate(() => {
    localStorage.setItem(
      'focus-tiger.system-tts-pref.v1',
      JSON.stringify({ announcementsEnabled: true })
    );
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__FT_APP_READY__ === true, {
    timeout: 30_000
  });
  await dismissColdStartOverlay(page);
  await openNotePanel(page);
  const toggle = page.locator('#system-tts-announcements-toggle');
  await expect(toggle).toBeVisible();
  if (!(await toggle.isChecked())) {
    await toggle.check();
  }
  await expect(toggle).toBeChecked();
  await startGuidedMeditationPlayer(page);
  const sentence = page.getByTestId('guided-meditation-sentence');
  await expect(sentence).toBeVisible({ timeout: 5_000 });
  await page.waitForFunction(
    () =>
      Array.isArray(window.__ftHandtestSpoken) &&
      window.__ftHandtestSpoken.length > 0,
    { timeout: 12_000 }
  );
  const spoken = await page.evaluate(() => window.__ftHandtestSpoken || []);
  const visibleLine = (await sentence.innerText()).replace(/\s+/g, ' ').trim();
  expect(
    spoken.length,
    '辅导声音开着，正念须有朗读（11/27 行 8）'
  ).toBeGreaterThan(0);
  expect(
    spoken.some((line) => visibleLine && line.includes(visibleLine.slice(0, 12))),
    `朗读被触发，且须读出当前正念句（spoken=${JSON.stringify(spoken).slice(0, 180)} visible=${visibleLine.slice(0, 80)}）`
  ).toBe(true);
});