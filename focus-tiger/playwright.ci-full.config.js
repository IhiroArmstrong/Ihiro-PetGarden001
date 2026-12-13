/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// @ts-check
/**
 * CI-only config for focus-tiger-e2e-full.yml (sharded nightly / dispatch).
 * Extends playwright.config.js — do not use for local `npm run test:e2e`
 * or PR smoke (those keep the default config).
 *
 * Goals vs default CI reporters:
 * - JUnit file per shard (workflow uploads with if: always())
 * - No HTML report (flaky storms previously produced multi-GB artifacts)
 * - Traces only on final failure (not every first-retry flaky)
 */
import base from './playwright.config.js';
import { defineConfig } from '@playwright/test';

const shard = process.env.FT_SHARD || '1';

export default defineConfig({
  ...base,
  // Draft step-3 specs are opt-in only (see e2e/draft-step3/README.md).
  testIgnore: [...(base.testIgnore ?? []), '**/draft-step3/**'],
  // Workflow passes --workers=1; keep 1 here so accidental bare runs stay safe.
  workers: 1,
  // Exit before the 120m Actions kill so the JUnit reporter can flush.
  // A hard cancel on 2026-09-28..30 left zero XML and no job log.
  globalTimeout: 100 * 60 * 1000,
  reporter: [
    ['list'],
    ['github'],
    ['junit', { outputFile: `test-results/junit-shard-${shard}.xml` }],
    ['./e2e/helpers/open-shell-retry-reporter.js']
  ],
  use: {
    ...base.use,
    // on-first-retry traces. Video off: retain-on-failure recording is not
    // uploaded (workflow only keeps trace.zip) and stalls the next :5199 goto.
    // Same as playwright.ci-visibility.config.js.
    trace: 'on-first-retry',
    video: 'off',
    screenshot: 'only-on-failure'
  }
});
