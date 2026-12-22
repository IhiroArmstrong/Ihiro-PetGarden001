---
ledger: UI 纯辅助逻辑补测 Wave 9（src/ui 冷启动取向卡二级分流接线、开桌先坐邀请、Transition Moment 轻语、宽屏倾诉耳朵入口、觉照邀请、Practice Imprint 纪念卡）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 9（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave9`，基线 `origin/develop` @ `0830bd915`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。

## 新增文件

| 测试文件 | 被测模块 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|
| `focus-tiger/src/ui/coldStartGoalOrientationWiring.test.js` | `src/ui/coldStartGoalOrientationWiring.js` | N1 · UJ-02 冷启动取向卡 D1 二级菜单四项分流（P0 缺口）；N6 · UJ-34 第一次打开 → 取向卡；N5 · UJ-33 D5 条件取向项 |
| `focus-tiger/src/ui/deskStartInviteExecutable.test.js` | `src/ui/DeskStartInviteUI.js` | N2 · UJ-15 应用内轻提醒与开桌先坐（开桌先坐锚点 #2380 的到点邀请卡） |
| `focus-tiger/src/ui/transitionMomentExecutable.test.js` | `src/ui/TransitionMomentUI.js` | N2 · UJ-11 清晨 / 收工 / 情绪复位仪式与收工时刻（Work transition 的 Transition Moment 轻语） |
| `focus-tiger/src/ui/confideEarChromeExecutable.test.js` | `src/ui/ConfideEarChromeUI.js` | N4 · UJ-22 私密倾诉 Thought Drop（宽屏 Focus HUD 下方耳朵第二入口） |
| `focus-tiger/src/ui/awakenInviteExecutable.test.js` | `src/ui/AwakenInviteUI.js` | N3 · UJ-20 觉照邀请与微打卡（「要不要停一下」暂停 / 延长邀请） |
| `focus-tiger/src/ui/practiceImprintCardExecutable.test.js` | `src/ui/PracticeImprintCardUI.js` | N5 · UJ-32 里程碑纪念：终身分钟跨门槛出现勋章卡；N6 · UJ-40 珍藏与称号纪念 |

以上模块在 `origin/develop` 上没有执行型单测：`coldStartGoalOrientationWiring` 只被 `pr2301D3SitProxy.test.js` 间接关联；其余 5 个只被同名 `*.test.js` 以源码文本（`readFileSync`）检查，故新文件用 `*Executable.test.js` 命名，原有测试文件一律未改动。避开：UI Wave 1–8 的 42 个模块、`/workspace/next-batch-bundles/` 现有全部 26 个 bundle 触碰的文件、备份导入面板 `LocalPracticeDataPanelUI` / `preferenceBackupPanels`、自定义练习库相关模块、窄屏专属逻辑（`NarrowIdleShell`）与已暂停的 `MindflowNebulaChromeUI`；`RewardToast` / `Screenshot` 为 TODO 骨架、`onboardingHintAnchors` 为再导出、`resetPracticeRoutes` / `sanctuaryNavCompassIcon` 为纯常量，价值低未选；`daily-wisdom` / `ft-onboarding-hint-bubble` 为 Lit 组件，依赖真实 DOM，未选。

## 覆盖点

- `coldStartGoalOrientationWiring`：未知项返回 false；非 browse 方向写入 options 版本已见并同步今日方向横幅，browse / 空方向不写；横幅与关闭成长卡抛错被吞掉；D1 直接开坐转发给会话运行时（acrossTools / 25）、陪伴方式、时长选择（有/无活动 picker）、桌面快捷方式（仅 Electron，优先 openFullMoreMenu，回退 openMenu）；D2 一分钟微练习、过渡仪式与我的练习（宽屏 proxy）、五时刻指南针；D3 Arrival 代理 sit、引导冥想 / 带着问题静坐 / 每日觉察保留自身卡片；D4 仅 Electron：倾诉、安静共在（openPanel 优先、open 回退）、内在镜子（无桌面记忆桥不开、有桥则关闭其它并打开）、共修约定；proxy 缺失时安全返回；D5 四项激活底部旅程条；无 localStorage 时不抛错。
- `DeskStartInviteUI`：样式只注入一次；无偏好 / 损坏 JSON / 非法时间不显示；slot 拒绝；en 文案填入目标与当前时刻且不残留占位符；非 v2 写内联 top，v2 不写；Yes 立即隐藏并 onAccept；Not now 淡出后移除并报 dismiss；10 秒超时；显示中再次显示替换旧卡；未显示时 hide 不释放 slot；en → ja 重绘；偏好被清空时保留原文案；缺子节点；默认 now 与可选回调缺省；destroy。
- `TransitionMomentUI`：样式只注入一次；默认 handlers；非 v2 挂在 mountRoot 并写 clearance top；v2 挂到 body、important top 与 body-mounted 标记；已打开时再打开返回 false；slot 拒绝；无引言文本时释放 slot；recipe 引言优先于 store；8 秒后自动关闭并淡出移除；点击关闭并阻止事件；en → ja 按当前引言 id 重新取文案；未知 recipe id 保持原文；淡出期间重开、淡出期间 destroy 的行为记录；destroy。
- `ConfideEarChromeUI`：构建隐藏按钮、图标与 tooltip 及 aria 属性；构造时不调用 canShow；mountRoot 为空回退 body；样式只注入一次；sync 只认严格 true，无 canShow 时保持隐藏；点击打开并阻止默认与冒泡，门禁不通过时改为重新 sync 隐藏；无 handlers 不抛错；en / ja 标签与语言切换时重新 sync；destroy 取消订阅并移除。
- `AwakenInviteUI`：样式只注入一次；非法 kind 在请求 slot 前拒绝；slot 拒绝；pause / extend 各自文案；非 v2 挂容器，v2 挂 body 并写 important top；Yes 回报当前 kind；Not now 淡出报 dismiss；超时；显示中替换；hide 边界；en → ja；缺子节点；可选回调缺省；destroy。
- `PracticeImprintCardUI`：构建隐藏 backdrop 与 dialog；无获得 / 损坏存储 / 无 storage 时 open 不做事；未指定 catalogId 时打开下一枚未揭示纪念印并标记已揭示，全部已揭示时回退第一枚已获得；指定已获得 id 打开，未获得或未知 id 拒绝；mode auto / 其它；缺 awardedAt 用当天；Continue / backdrop / Escape 关闭与淡出后隐藏并移除 body class；淡出中重开保持显示；en → ja 标题与季节短语；默认 handlers。
- DOM 依赖全部用文件内极简桩（不引入 jsdom），计时用 `mock.timers`。未使用 `mock.module` 与 `.skip`。

## 结果

- 新增定向单测：79/79 通过（15 + 15 + 16 + 8 + 14 + 11）。
- 行 / 分支 / 函数覆盖率：
  - `coldStartGoalOrientationWiring` 95.77% / 96.00% / 89.29%：未覆盖的是 `win()` 在无 window 环境返回 null、`idleStores()` 的 catch（`getHomeLayoutV2Phase2IdleStores` 只返回变量，不会抛错），以及 `openGrowthJourneyDetail` / `openJourneyLog` / `openPracticeMarks` 三个回调——当前 `COLD_START_GOAL_SECONDARY_MENUS` 没有任何条目解析为这三种 action，属于预留的不可达回调。
  - `DeskStartInviteUI` 100% / 95.35% / 100%；`AwakenInviteUI` 100% / 96.23% / 100%：未覆盖分支是 `_refreshCopy` 在 `this.root` 为空时返回（语言监听只在可见时调用）和 `document` 不存在的防御分支。
  - `TransitionMomentUI` 100% / 98.21% / 100%：未覆盖分支是 `close()` 中 `!root` 返回（此时 `_open` 也为 false，入口已提前返回）。
  - `ConfideEarChromeUI` 100% / 100% / 100%。
  - `PracticeImprintCardUI` 100% / 95.74% / 100%：未覆盖分支是 nameKey 缺失时回退 catalogId（所有纪念印 id 都有 nameKey）和 `_refreshTexts` 在无 catalogId 时返回。

## 边界观察（不改业务代码，仅记录）

1. `TransitionMomentUI`：轻语正在淡出时（`close()` 已把 `this.root` 置空）再次 `tryOpen()`，开头的 `close({ immediate: true })` 因 `!this._open && !this.root` 直接返回，旧的淡出节点留在页面上，与新轻语并存，直到旧节点自己的淡出计时器将其移除（约 420ms 内可见两条轻语）。
2. `TransitionMomentUI.destroy()` 在淡出期间调用时，先 `_clearTimers()` 清掉淡出计时器，随后 `close({ immediate: true })` 因 root 为空而无法移除节点，淡出中的轻语会一直留在 DOM 中。正常销毁发生在页面卸载，影响很小。
3. `coldStartGoalOrientationWiring` 的 `proxyMenu` 读取 `idleStores()?.wide` 时，只有获取 stores 本身被 try/catch 包住；若 stores 的 `wide` getter 抛错会向外传播。正常 stores 不会这样，仅记录。
4. `coldStartGoalOrientationWiring` 预留的 `openGrowthJourneyDetail` / `openJourneyLog` / `openPracticeMarks` 当前没有取向卡条目会触发，D5 走的是 `activateD5JourneyItem`。
