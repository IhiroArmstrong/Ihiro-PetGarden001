---
ledger: D5 方向卡（#2301）与底部旅程条（#2304）4 项菜单及解锁门槛统一
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/d5-menu-and-threshold-unify

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop`（`5bbb49192`）。未改 `main.js`（保持 7654 行），未改 `ISSUE_LEDGER.md` / `TEST_TRACKER.md` 已有行，未改 locale 文件。

## 产品口径（Armstrong 2026-12-20 拍板）
1. 方向卡 D5 二级菜单统一为底部旅程条 D5 的 4 项：About these marks / Lotus and practice marks / Log a sit from elsewhere / Seven-day look and Practice Paper（顺序与 EN/ZH/JA 文案 key 相同）。
2. 两处解锁门槛统一为「完成练习 ≥3 次 或 练习日 ≥3 天」。

## 改动
- 新增 `src/core/d5JourneyMenuSsot.js`：D5 SSOT，导出 `D5_JOURNEY_MENU_ITEMS`（4 项 id + `JOURNEY_MENU_ITEM_*` 文案 key）、`isD5JourneyUnlocked()` 与方向卡 secondary id 映射。
- `src/core/coldStartGoalGate.js`：D5 二级菜单改为由 SSOT 生成（id `d5-journey-explain|lotus|honesty|paper`，action `d5-journey-item`）；`isColdStartGoalD5Unlocked` 委托 SSOT。Why Samatia P5 复用同一菜单 SSOT，随之统一。
- `src/core/coldStartGoalSecondaryActions.js`：新增 `d5-journey-item` 分发到 `activateD5JourneyItem`。
- `src/ui/coldStartGoalOrientationWiring.js`：`activateD5JourneyItem` 调用旅程条模块的 `activateHomeLayoutV2JourneyMenuItem`，方向卡点击走与旅程条菜单点击相同的正式路径。
- `src/ui/homeLayoutV2JourneyMenu.js`：菜单项改读 SSOT；解锁改为 SSOT OR 规则，完成次数取与方向卡相同的 JourneyLog 来源（`readColdStartGoalD5PracticeCounts`）；新增导出 `activateHomeLayoutV2JourneyMenuItem`。
- 单测：新增 `src/core/d5JourneyMenuSsot.test.js`；更新 `coldStartGoalSecondaryActions.test.js`、`homeLayoutV2JourneyMenu.test.js`。

## 备注
- 旧方向卡 D5 文案 key `COLD_START_ORIENT_D5_ITEM_1..4` 已不再被引用，保留在 locale 切片中未删。
- 两处 D5 在未解锁时均为「不显示入口」，没有锁态提示文案需要对齐。
- JA 首页左栏 `Your Focus` 与 5 个阶段名未触碰（后续第 2 项）。
