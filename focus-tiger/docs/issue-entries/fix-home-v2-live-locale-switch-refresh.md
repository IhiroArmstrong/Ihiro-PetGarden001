---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/home-v2-live-locale-switch-refresh · 实时切语后首页 v2 左栏与底条残留旧语言文案

本支修 `/?product=1` 实时切换语言（如 `en → ja`）后首页 v2 四处残留英文未即时刷新的同根因缺陷：左栏 Calm 卡（仍显示 `Calm`）、Today 卡（仍显示 `0 min` / `0 practice days`）、Where You Are 引导句（仍显示 `Come practice once today`）以及底部成长阶段条（仍显示 `Begin · You are here / Notice / Practice / Steady / Integrated`）。不改 `ISSUE_LEDGER.md` 已有行，不标已验，待 Armstrong 人工确认。

基线：`origin/develop` `87faf838`。

## 改动

| 项 | 文件 | 改动 |
|---|---|---|
| 实时切语缓存短路 | `focus-tiger/src/ui/homeLayoutV2Phase2.js` | 根因：`onLocaleChange` 调用 `syncHomeLayoutV2Phase2(lastSyncOpts)`，但 `nextSyncOpts` 未携带当前 `getLocale()`，导致 `isSameHomeV2Phase2SyncOpts(prevSyncOpts, nextSyncOpts)` 恒为 `true` 直接提前返回；同时 `homeV2JourneyDetailDirty`、`isHomeV2LiveTodayOnlyTick` 与 `syncHomeLayoutV2Phase2AfterHeatmap` 的 `frameKey` 也未纳入 `locale`。补入 `getLocale()` 后，切语即触发左栏统计、Where 句、底部阶段条与内嵌详情的完整重绘。 |
| Calm 卡观察目标脱钩 | `focus-tiger/src/ui/homeLayoutV2LeftLive.js` | 根因：`FocusHUD` 切语时通过 `_ensureElements()` 重建 `#focus-hud` 的 `innerHTML`，替换了旧 `#hud-state` / `#hud-time` 节点，而 `watchHomeLayoutV2CalmFace` 仍只监听已脱离 DOM 的旧节点且有 `if (calmObserver) return` 守卫，导致 Calm 卡停在旧语言。改为优先监听 `#focus-hud` 根容器并在节点变化时自动重绑，切语顺序无关且即时同步新文案。 |

## 测试

- 新增 `focus-tiger/src/ui/homeLayoutV2LiveLocaleSwitch.test.js`（3 条单测），连同既有 `homeLayoutV2Phase2.test.js`、`homeLayoutV2LeftLive.test.js` 全绿。
- 跑齐 `check:z-index`、`check:z-index-literals`、`check:z-index-tokens`、`audit:entry-signal-lint`、`docs:check` 与 `npm run build`。
- 在 `/?product=1` 三端（`375×812`、`768×1024`、`1280×800`）实测 `en → ja` 与 `ja → en` 实时切换并 Read 核图确认四处文案全部实时刷新、0 报错。

## 未做 / 待确认

- 未标已验（模拟鼠标点击测试不等于账本人工验收已通过）。
- `zh`（中文）目前在 `localeRegistry.js` 中按 v1.0.0 规划维持 `draft`，未改动其发布开关。
