/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Align with playwright.config.js: use system Chrome only when env is set.
 * @param {NodeJS.ProcessEnv} [env]
 */
export function resolveChromiumLaunchOptions(env = process.env) {
  const launchOpts = { headless: true };
  if (env.PLAYWRIGHT_CHANNEL) {
    launchOpts.channel = env.PLAYWRIGHT_CHANNEL;
  }
  return launchOpts;
}