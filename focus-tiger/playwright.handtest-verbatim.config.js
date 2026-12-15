/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config.js';

/**
 * 11/27 original-sentence lock (tickets 2–3): Chromium + WebKit, wide desktop.
 * Does not change Required PR smoke (chromium-only default config).
 */
const HANDTEST_BUILD =
  'FT_QA_BOOT=1 VITE_CLOUD_API_BASE_URL=https://focus-tiger-cloud.ihiro.workers.dev npm run build';

export default defineConfig({
  ...base,
  globalTimeout: 45 * 60 * 1000,
  webServer: {
    ...base.webServer,
    command: `${HANDTEST_BUILD} && FT_E2E_PORT=5199 node scripts/ft-playwright-static-5199.js`
  },
  testMatch: [
    /handtest-ticket-2-click-visible\.spec\.js$/,
    /handtest-ticket-3-note-panel\.spec\.js$/
  ],
  fullyParallel: false,
  workers: 1,
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] }
    }
  ]
});
