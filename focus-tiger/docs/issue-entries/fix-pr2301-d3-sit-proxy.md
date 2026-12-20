---
ledger: PR #2301 方向卡 D3 Arrival practice (sit) 代理入口空操作修复
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/pr2301-orientation-proxy-wiring

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/feat/cold-start-goal-d1-d4-and-d5-orientation`（`0e9299733`）。增量小刀：仅改 `WideIdleMoreMenu.js`、新增定向单测 `pr2301D3SitProxy.test.js` 与本过程片；未碰 `main.js`（保持 7654 行）及 `ISSUE_LEDGER.md`。

## 根因
`coldStartGoalOrientationWiring.js:100` 将 D3「Arrival practice」（`d3-arrival`）经 `proxyMenu('sit')` 转给 `wide.proxyMenuItem('sit')`。`WideIdleMoreMenu.proxyMenuItem` 直接调用 `_proxy('sit')`，但 `'sit'` 属于首页主按钮键（在 `_proxyHome('sit')` 处理并点击 `#btn-focus`），不在 `SECONDARY_PROXY_DISPATCH` 二级菜单分发表中，因此 `dispatchSecondaryChromeProxy` 返回 `'unknown'` 并静默返回，导致 1440×900 宽屏实测点击 D3「Arrival practice」方向卡收起后无任何动作。

## 改动
- `focus-tiger/src/ui/WideIdleMoreMenu.js`：在 `proxyMenuItem(key)` 中对 `key === 'sit'` 转调 `this._proxyHome('sit')`，与首页坐球使用同一非 DEV 正式入口（`#btn-focus` → Arrival practice）；其余代理键行为不变。
- `focus-tiger/src/ui/pr2301D3SitProxy.test.js`：补齐非 DEV 正式路径契约单测，锁住 `proxyMenuItem('sit')` 走 `_proxyHome('sit')`、其余 4 个代理键继续走 `_proxy`。

## 验证
- 定向单测（`pr2301D3SitProxy.test.js` + `WideIdleMoreMenu.test.js` + `ColdStartGoalCardUI.test.js` + `coldStartGoalSecondaryActions.test.js`）：45/45 通过。
- `npm run docs:check`、`npm run audit:entry-signal-lint` 全绿。
- 1440×900 `/?product=1`（`desktopShell.isDesktop = true`）宽屏模拟点击：
  - 修复前：D2 `ritual-work-transition`（未开通会员正常落 Membership 门控）、D2 `my-practices`（正常开 My Practices 面板）、D4 `co-practice-contract`（正常开 How Yin may speak 面板）；D3 `sit` 实测为空操作。
  - 修复后复测 D3 `sit`：方向卡收起后正常进入 Arrival practice（「A soft arriving.」+「What is present right now?」6 状态格），无报错。模拟测试 ≠ 人工已验。
