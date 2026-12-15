/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// @ts-check
/**
 * CI config for focus-tiger-handtest-original-sentence.yml.
 * Only the 11/27 original-sentence specs. Do not use for PR smoke.
 */
import base from './playwright.config.js';
import { defineConfig } from '@playwright/test';

const HANDTEST_BUILD =
  'FT_QA_BOOT=1 VITE_CLOUD_API_BASE_URL=https://focus-tiger-cloud.ihiro.workers.dev npm run build';

export default defineConfig({
  ...base,
  workers: 1,
  globalTimeout: 45 * 60 * 1000,
  webServer: {
    ...base.webServer,
    command: `${HANDTEST_BUILD} && FT_E2E_PORT=5199 node scripts/ft-playwright-static-5199.js`
  },
  reporter: [
    ['list'],
    ['github'],
    ['junit', { outputFile: 'test-results/junit-handtest.xml' }],
    ['./e2e/helpers/open-shell-retry-reporter.js']
  ],
  use: {
    ...base.use,
    trace: 'on-first-retry',
    video: 'off',
    screenshot: 'only-on-failure'
  }
});
