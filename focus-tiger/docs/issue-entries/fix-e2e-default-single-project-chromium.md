# 本地 E2E 默认单项目 chromium 硬门禁

- 日期：2026-12-24
- 分支：`fix/e2e-default-single-project-chromium`
- 基线：`origin/develop` `ac8afe6c8219da739fc85ee576f0b9857875db26`
- 依据：Armstrong 2026-12-24 01:49 拍板第 5 条
- 范围：仅 Playwright 配置与本地 e2e 运行脚本 + 单测；零产品运行时代码改动。不改 `focus-tiger/package.json`、`scripts/check-bundle-prepush.mjs` 及任何 bundle 脚本。

## 背景
本地无参 `playwright test`（或 `npm run test:e2e`）会同时注册 `chromium` 与 `local-acceptance` 两个 project。`local-acceptance` 开 `video: 'on'` / `trace: 'on'`，且两个 project 串行共用同一 :5199 webServer，等于重复跑一遍并多一次全量 build，曾导致本地 E2E 拖慢（见 `docs/qa/d5-journey-menu-sim-test-2026-12-20.md`）。

## 改动
- `playwright.config.js`：新增导出 `shouldRegisterLocalAcceptance(argv, env)`。`local-acceptance` 仅在命令行显式指定它（`--project=local-acceptance`、`--project local-acceptance`、`-p local-acceptance`、`-p=local-acceptance`，或能匹配它的 `*` 通配，大小写不敏感，与 Playwright project 过滤一致）或 `FT_E2E_LOCAL_ACCEPTANCE=1` 时注册。CI 下仍一律不注册（保持原行为）。`webServer` 为顶层共用配置，不随 project 增减变化。
- `scripts/run-e2e-changed.js`：新增 `hasExplicitProjectArg` / `withDefaultChromiumProject`；调用方未显式传 `--project` / `-p` 时，自动在传给 Playwright 的参数末尾追加 `--project=chromium`。本地硬顶（单 spec）判定仍基于原始 argv，不受影响。
- `scripts/run-e2e-changed.test.js`：补默认注入与显式 `--project` / `-p` 各写法不重复注入的用例。
- `scripts/playwright-default-project.test.js`（新增）：每个用例在独立 node 子进程中真实加载 `playwright.config.js`，验证默认只有 `chromium`，显式指定或环境变量时才含 `local-acceptance`，CI 下即使显式指定也不含。无 `t.skip`。

## 验证
- `node --test scripts/run-e2e-changed.test.js scripts/playwright-default-project.test.js scripts/pr-smoke-e2e-subset.test.js`
- `playwright test --list`（只列用例，不起浏览器）：无参只列 `[chromium]`；`--project=local-acceptance` / `--project local-acceptance` 列出 `[local-acceptance]`。
- `npm run check:bundle-prepush -- --base ac8afe6c8`

## 注意
- Playwright 1.65 CLI 本身没有 `-p` 选项（`-p` 会报 unknown option）；配置与脚本识别 `-p` 只是防御性兼容。
- `FT_E2E_LOCAL_ACCEPTANCE=1` 且未带 `--project` 时，`chromium` 与 `local-acceptance` 都会跑（环境变量只负责注册）。
- 继承 `playwright.config.js` 的派生配置（ci-full / ci-handtest / ci-visibility）在本地非 CI 环境下无参运行时，同样只剩 `chromium`。

## 状态
待 CI 与人工确认；未标已验。
