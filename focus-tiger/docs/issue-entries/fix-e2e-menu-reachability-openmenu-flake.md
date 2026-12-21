---
ledger: e2e/menu-full-reachability.spec.js openMenu() 宽屏 ⋯ 点击成功即退出轮询，高负载下点击被吞导致菜单壳未出现而偶发失败
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/e2e-menu-reachability-openmenu-flake

状态：**跟进中**（仅测试加固；未标已验）。基线 `origin/develop` `592c9302f`。未 push、未开 PR。未改产品代码、`src/main.js`、`ISSUE_LEDGER.md`。

## 根因

- `openMenu(page, 'wide-more')` 的轮询在 `btn.click()` 成功后立刻 `return true`，把「点击动作完成」当成「菜单已打开」。
- 高负载下点击可能被吞或菜单渲染延迟，轮询提前结束，随后 `expectWideMoreMenuShellVisible(page)`（5s）失败，造成 CI 偶发红灯。

## 改动（仅 `e2e/menu-full-reachability.spec.js`）

- 抽出 `wideMoreShell` 定位器（`#ft-wide-more-radial:not([hidden]), #ft-wide-more-menu:not([hidden])`）。
- 点击后短等（≤1.5s）菜单壳实际可见，才返回 `true` 退出轮询；否则继续下一轮。
- 每轮开头先看菜单壳是否已可见；若 `#ft-wide-more-btn` 的 `aria-expanded="true"`（菜单已打开但壳尚未渲染），不再重点击——`WideIdleMoreMenu` 的 ⋯ 是开关，重点击会把菜单关掉。
- 原有 backdrop 处理、`expectWideMoreMenuShellVisible` 及所有产品语义断言不变。

## 本地验证

- `node --test src/core/menuReachabilityContract.test.js`：8/8 通过。
- `npm run docs:check`：OK。
- `npx playwright test e2e/menu-full-reachability.spec.js --project=chromium`：wide 通过，narrow 按 12/8 门禁跳过。
