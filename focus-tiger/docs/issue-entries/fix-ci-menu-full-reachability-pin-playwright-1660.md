---
ledger: menu-full-reachability 在 @playwright/test 1.66.1 下加压出现 openMenu / stable 等待失败，回钉 1.66.0
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/ci-menu-full-reachability-pin-playwright-1660

状态：**跟进中**（未标已验）。基线 `origin/develop` `ac62de000`。未 push、未开 PR。未改产品代码、E2E 断言或 `ISSUE_LEDGER.md` 已有行。

## 根因

- `#2585`（`94133bf46`）把 `@playwright/test` / `playwright` / `playwright-core` 从 `1.66.0` 升到 `1.66.1`。
- Chromium 修订随之变化：`1.66.0` 使用 Chromium `1259`（160.0.8195.19），`1.66.1` 使用 Chromium `1260`（161.0.8219.4）。
- 同一份 `origin/develop` `ac62de000` 生产构建、同一端口外静态服务、同一组 8 个 `nice -n 19` CPU spinner 下做 A/B：
  - `1.66.0` 连续两次通过 `e2e/menu-full-reachability.spec.js --project=chromium --grep "12/8 gate" --retries=0`：77.52s、75.91s。
  - `1.66.1` 连续两次失败：第一次卡在 `menu-full-reachability.spec.js:515` 点击 `daily-noticing` 的 `waiting for element to be visible, enabled and stable`（84.56s）；第二次卡在 `openMenu` 第 306 行 15s 轮询（192.81s），与 CI 连红位置一致。
- 因此本刀只把依赖钉回 `1.66.0`，不削弱、不跳过任何断言。

## 改动

- `focus-tiger/package.json` 与 `focus-tiger/package-lock.json`：精确逆转 `#2585`，`@playwright/test` 回到 `^1.66.0`，锁文件中的 `playwright` / `playwright-core` 回到 `1.66.0`。

## 本地验证

- 加压 A/B 见上。构建产物写在 worktree 之外，未在本 worktree 留下 `dist/`。
- 仓库门禁与 `bundle:pack` 结果以打包回执为准。
