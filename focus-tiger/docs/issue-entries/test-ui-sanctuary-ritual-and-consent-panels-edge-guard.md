---
ledger: 宽屏 UI 面板边界审计（Practice Study 同意面板、圣所扇形导航、微仪式、诚实打卡、Quiet Together、季节主题条）+ 淡出期误触 / 重入 / 重开被旧定时器隐藏的最小修复
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Sanctuary / Ritual / Consent Panels Edge Guard（2026-12-22，Asia/Shanghai）

分支 `test/ui-sanctuary-ritual-and-consent-panels-edge-guard`，基线 `origin/develop` @ `1d46bdf3f`。不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/sanctuaryRitualConsentPanelsEdgeGuard.test.js` | 新增 | 6 个面板的执行型边界单测（38 条） |
| `focus-tiger/src/ui/sanctuaryPanelsEdgeGuardDom.helper.mjs` | 新增 | 离线极简 DOM 桩（不引入 jsdom）；文件名不与在途 `edgeGuardDomHarness.helper.mjs` 冲突 |
| `focus-tiger/src/ui/PracticeStudyConsentPanelUI.js` | 修改（最小修复） | 关闭淡出期间 Join 仍可入组；Leave 进行中可再次弹出确认并重复撤回 |
| `focus-tiger/src/ui/HomeSanctuaryNavFanUI.js` | 修改（最小修复） | 关闭后 180ms 内重开，会被上一次关闭的隐藏定时器再次隐藏 |
| `focus-tiger/src/ui/MicroRitualUI.js` | 修改（最小修复） | `hide()` 淡出期间时长 chip 仍可点并开始呼吸；已替换的 chip 再次合成点击会重启呼吸 |
| `focus-tiger/src/ui/HonestyCheckInUI.js` | 修改（最小修复） | `hide()` 淡出期间提示按钮 / 时长选项仍可点并触发回调 |
| `focus-tiger/docs/issue-entries/test-ui-sanctuary-ritual-and-consent-panels-edge-guard.md` | 新增 | 本记录 |

`QuietTogetherPanelUI.js`、`SeasonalThemeChromeUI.js` 只补测试，未改产品代码。以上文件均未出现在 `/workspace/next-batch-bundles/` 任何已有 bundle 及在途 worktree 的改动文件中。

## 审计结论与修复

### 1. PracticeStudyConsentPanelUI — P2
- `closePanel()` 后卡片仍留在 DOM 中 220ms 淡出，且未关闭 pointer-events。淡出期间点 Join（两勾已选）会写入研究同意并派发 `ft:co-practice-research-consent-granted`，即用户点了 Not now / × 之后仍被入组。
- `_onLeave()` 记录了 `_leavePending` 但从未检查：远程删除尚未返回时再点 Leave 会再次弹出确认框并再次调用撤回。
- 修复：`_onJoin()` / `_onLeave()` 在 `!this._open` 时直接返回；`_onLeave()` 在 `_leavePending` 时直接返回。
- 关闭淡出期间重开：旧定时器检查 `!this._open`，不会误隐藏，正常。destroy 释放 Esc 层与语言订阅。

### 2. HomeSanctuaryNavFanUI — P2（当前入口关闭）
- `close()` 用未保存的 `setTimeout(hide, 180)` 隐藏 backdrop / root；若 180ms 内重开，旧定时器仍会把已重开的扇形菜单隐藏。此前 `fix-chrome-cards-voice-home-ui-lifecycle-boundaries.md` 已记录该现象，因 `HOME_SANCTUARY_NAV_ENABLED = false` 未修。
- 修复：保存 `_hideTimer`；隐藏回调在 `this._open` 为 true 时不隐藏；`destroy()` 清除该定时器。
- 当前开关为 false，`open()` 直接返回；测试通过模拟「关闭后处于重开状态」覆盖该回调路径。destroy 会移除 document keydown（捕获）与 window resize 监听。

### 3. MicroRitualUI — P2
- `hide()` 后卡片淡出 260ms，期间点时长 chip 会调用 `onDurationSelected` 并 `startBreath`，即已收起的选择器仍能开始呼吸练习；点「安静离开」也会触发 `onLeave`。
- 修复：chip 与两个阶段的离开按钮在阶段不匹配时直接返回（chip 要求 `phase === 'pick'`）。
- 淡出期间重开选择器：旧定时器检查 `phase === 'hidden'`，不会误拆，正常。leave / dispose 会清计时器并解绑 visibilitychange。非法时长回落到分钟换算值。

### 4. HonestyCheckInUI — P2
- `hide()` 后淡出 280ms，期间点提示按钮或时长选项仍会触发 `onPromptClick` / `onDurationSelect`，控制器据此进入呼吸引导。
- 修复：提示按钮要求 `phase === 'prompt'`，时长选项要求 `phase === 'duration'`。
- 淡出期间重开不会被旧定时器拆掉；呼吸中点外部不关闭；dispose 移除 document pointerdown 监听。重复选时长由控制器 `_busy` 拦截。

### 5. QuietTogetherPanelUI — 未发现需修的真实 P2
- 关闭淡出期间重开不被误隐藏；重复 open / close 回调各一次；存储写入抛错被偏好模块吞掉，界面不出现底层报错；en ↔ ja 切换刷新文案并保持勾选状态；destroy 释放 Esc 层。

### 6. SeasonalThemeChromeUI — 未发现需修的真实 P2
- `active` 为 null / undefined 时清除主题；未知 seasonId 不抛错；未知 copyPoolId 不展示语录；同一天只展示一次；busy 时不展示；重复 sync 不重复挂 wash / whisper；存储抛错不崩；clear / dispose 移除 wash、whisper 并停止 welcome MutationObserver 与 resize 监听。

### 观察（未改）
- `PracticeStudyConsentPanelUI._onLeave()` 中远程删除失败不会向用户显示失败文案（本地撤回仍生效），属产品文案取舍，未改。
- `SeasonalThemeChromeUI` 在未知 seasonId 时仍会把该值写入 `data-seasonal-theme`，仅影响样式选择，不影响功能。

## 结果
- 新增边界单测 38 条，38/38 通过。
- 连同 14 个引用这些模块的现有测试文件：Node 24（v24.24.0）与 Node 20（v20.20.2）均 99/99 通过，0 skipped。
- 覆盖率（两版 Node 一致，行 / 分支 / 函数）：PracticeStudyConsentPanelUI 99.80 / 91.67 / 83.33；HomeSanctuaryNavFanUI 85.71 / 71.88 / 52.00（入口开关关闭，open 路径不可达）；MicroRitualUI 91.60 / 78.21 / 82.05；HonestyCheckInUI 93.54 / 78.33 / 77.42；QuietTogetherPanelUI 100 / 92.00 / 92.86；SeasonalThemeChromeUI 89.72 / 82.35 / 75.00。
- `npm run check:bundle-prepush` 8/8 通过。
