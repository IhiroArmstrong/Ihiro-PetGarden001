/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// @ts-check
import { defineConfig, devices } from '@playwright/test';

const LOCAL_ACCEPTANCE = 'local-acceptance';

/**
 * Does one `--project` value select the `local-acceptance` project?
 * Mirrors Playwright's project filter: case-insensitive, `*` wildcard.
 * @param {string} value
 */
function projectValueSelectsLocalAcceptance(value) {
  const v = String(value).toLocaleLowerCase();
  if (!v.includes('*')) return v === LOCAL_ACCEPTANCE;
  const re = new RegExp(
    '^' +
      v
        .split('*')
        .map((part) => part.replace(/[|\\{}()[\]^$+?.]/g, '\\$&'))
        .join('.*') +
      '$'
  );
  return re.test(LOCAL_ACCEPTANCE);
}

/**
 * Local E2E default single-project gate (Armstrong 2026-12-24).
 * `local-acceptance` (video: on, trace: on) is registered only when the CLI
 * explicitly asks for it (`--project=local-acceptance`, `--project local-acceptance`,
 * `-p local-acceptance`, `-p=local-acceptance`, or a `*` wildcard that matches it)
 * or when `FT_E2E_LOCAL_ACCEPTANCE=1`. Otherwise a bare `playwright test` only
 * has the `chromium` project.
 * @param {string[]} [argv]
 * @param {Record<string, string | undefined>} [env]
 */
export function shouldRegisterLocalAcceptance(
  argv = process.argv,
  env = process.env
) {
  if (env.FT_E2E_LOCAL_ACCEPTANCE === '1') return true;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') break;
    if (typeof a !== 'string') continue;
    if (a.startsWith('--project=') || a.startsWith('-p=')) {
      if (projectValueSelectsLocalAcceptance(a.slice(a.indexOf('=') + 1)))
        return true;
      continue;
    }
    if (a === '--project' || a === '-p') {
      // `--project <project-name...>` is variadic: read until the next flag.
      for (let j = i + 1; j < argv.length && !argv[j].startsWith('-'); j++) {
        if (projectValueSelectsLocalAcceptance(argv[j])) return true;
      }
    }
  }
  return false;
}

/**
 * 浏览器冒烟（DOM / 入口）。不替代序列观感人工测。
 * 跑：npm run test:e2e
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries:
    process.env.CI === 'true' || process.env.CI === '1'
      ? 2
      : process.env.FT_OPEN_SHELL_RELIABLE === '1'
        ? 1
        : 0,
  // PR smoke: 2 workers on ubuntu-latest. Full e2e workflow passes --workers=1.
  workers: process.env.CI ? 2 : 1,
  reporter: 'list',
  timeout: process.env.CI ? 90_000 : 120_000,
  expect: {
    timeout: process.env.CI ? 15_000 : 10_000
  },
  use: {
    // Dedicated port so another worktree's Vite on :5173 is not reused by mistake.
    baseURL: 'http://127.0.0.1:5199',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    navigationTimeout: process.env.CI ? 30_000 : 30_000,
    actionTimeout: process.env.CI ? 20_000 : 15_000
  },
  // Prefer plain Node static server over vite preview — preview has hung
  // mid-suite under Chromium navigation storms (goto timeout cascades).
  // Never reuse a stray :5199.
  webServer: {
    command:
      'FT_QA_BOOT=1 npm run build && FT_E2E_PORT=5199 node scripts/ft-playwright-static-5199.js',
    url: 'http://127.0.0.1:5199/',
    reuseExistingServer: false,
    timeout: 180_000
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // 本地默认：Playwright 自带 Chromium（不唤起系统 Chrome，避免 Cursor 子进程
        // 触发 macOS TransformProcessType abort 弹窗）。
        // 需要真实系统 Chrome 时：PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
        // （CI 兜底可显式设该环境变量。）
        ...(process.env.PLAYWRIGHT_CHANNEL
          ? { channel: process.env.PLAYWRIGHT_CHANNEL }
          : {})
      }
    },
    // 本地留证。CI 不列入：与 chromium 抢同一 :5199，冒烟会打开超时。
    // 默认不注册（本地无参 playwright test 只跑 chromium 单项目）。
    // 本地留证：npm run test:e2e:local-acceptance（--project=local-acceptance）
    // 或 FT_E2E_LOCAL_ACCEPTANCE=1。
    ...(process.env.CI || !shouldRegisterLocalAcceptance()
      ? []
      : [
          {
            name: 'local-acceptance',
            use: {
              ...devices['Desktop Chrome'],
              video: 'on',
              trace: 'on',
              ...(process.env.PLAYWRIGHT_CHANNEL
                ? { channel: process.env.PLAYWRIGHT_CHANNEL }
                : {})
            }
          }
        ])
  ]
});
