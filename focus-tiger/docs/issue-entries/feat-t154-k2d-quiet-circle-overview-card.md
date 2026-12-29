ledger: T154-K2d Small Circle · The Quiet Circle 总览卡（纯新增组件）
kind: progress
status: 待合入
updated: 2026-12-29
---

# T154-K2d The Quiet Circle 总览卡（2026-12-29，Asia/Shanghai）

分支 `feat/t154-k2d-quiet-circle-overview-card`，基线 `origin/develop` @ `26e2d94e81bbfccef546d293edd6cc921eba1563`。纯新增 4 个文件，未修改任何已有文件。总览卡尚未挂载到任何页面；正式替换现有 My circle 总览，等 T154-K2b 等待推包合入后再接。未标已验。

## 需求对照

Armstrong 拍板的 T154-K2 包括用暖宣纸重做 The Quiet Circle 总览。左栏挂载已由 T154-K2b 单独成包，本刀只交付独立的总览卡组件与定向单测。

## 新增文件

- `focus-tiger/src/ui/QuietCircleOverviewCardUI.js`：`createQuietCircleOverviewCardUI(container, options)`，支持 `update`、`setLocale`、`mount`、`getSnapshot`、`destroy`。同一容器重复创建会复用根节点并清理旧监听。
- `focus-tiger/src/ui/quietCircleOverviewCardUI.test.js`：定向单元测试。
- `focus-tiger/src/locales/slices/quiet-circle-overview-card.json`：EN / JA / ZH 独立文案，键前缀 `QUIET_CIRCLE_OVERVIEW_`。
- `focus-tiger/docs/issue-entries/feat-t154-k2d-quiet-circle-overview-card.md`：本记录。

## 组件契约

- 输入：`visitedToday`（别名 `todayVisitors` / `visitorsToday`）、`sittingNow`（别名 `sittingTogetherNow` / `practicingNow` / `activeCount`）、`seats`（别名 `companions` / `participants` / `presenceStates`；每项 `displayName` / `nickname` / `name`，状态 `presenceState` / `status` / `state`）、可选 `publicSeats` / `publicSeatCount`、`durationMin`、`activeSession` / `hasActiveSession`。
- 展示：标题与一句温和说明；三项汇总（今天来过、正在共坐、公开席位）；公开席位列表（最多 12 个，超出部分显示「还有 N 位」）；四种静默状态 sitting / breathing / reflecting / finished 的图例与计数；5 / 10 / 20 分钟时长选择与 Sit Together 主按钮。有进行中的共坐时，主按钮变为 Join now，并锁定该场时长。
- 回调交给调用方：`onSitTogether({ durationMin, mode: 'start' })`；进行中时优先调用 `onJoinSitTogether({ durationMin, mode: 'join' })`，未提供时回落到 `onSitTogether` 且 `mode: 'join'`。组件本身不发起共坐、不请求云端。
- 语言：`locale`、`localeResolver` / `getLocale`、自定义 `t(key, params)`；默认跟随应用当前语言。

## 视觉、隐私与边界

- 暖宣纸 / 暖米毛玻璃卡片（`rgba(255, 252, 245, 0.90)` → `rgba(250, 243, 228, 0.86)`，`backdrop-filter: blur(16px)`），按钮复用 `buttonStyles.js`：主按钮暖赭金渐变，次按钮暖米毛玻璃；选中时长为暖金浅底。
- 仅按白名单读取公开字段；标记为私密的同伴不显示；公开名字若包含私人倾诉等文字则隐去名字。不展示排名、连续打卡、积分或个人时长对比。所有动态文本使用 `textContent`。
- 不写存储，不登记新键，不请求云端，不部署 Worker。
- 未改 `FocusCirclePanelUI.js`、`homeLayoutV2Phase2.js`、`homeV2LeftQuietCircleMount.js`、`GrowthJourneyDetailUI.js`、冻结主语言 JSON 与 `localeSliceModules.js`。

## 验证

- Node v24.24.0 与 v20.20.2：新增总览单测、`quietCircleSharedPracticeUI`、`focusCircleSitTogether`、`enUiNonReligiousCopyGuard`、`jaCopyGuards` 合计各 40/40 通过；`check-locale-slices` 通过。
- 1440×900 独立浏览器预览（非产品页面）：EN / JA 各渲染有席位与空席位 + 进行中共坐两种状态，无文字溢出、无页面错误；点击 5 分钟后 Sit Together 回调 `{ durationMin: 5, mode: 'start' }`，进行中卡片 Join now 回调 `{ durationMin: 20, mode: 'join' }`。
- 结论：独立预览未发现阻断性 bug 或明显排版问题，视觉可接受；接入现有 My circle 面板后的实际效果需在后续接线刀验证。
