---
ledger: T154-K2a Small Circle · The Quiet Circle 首页紧凑卡、新成员欢迎层与共同纪念卡
kind: progress
status: 待合入
updated: 2026-12-29
---

# T154-K2a The Quiet Circle UI 组件（2026-12-29，Asia/Shanghai）

分支 `feat/t154-k2a-quiet-circle-ui-cards`，基线 `origin/develop` @ `dbaa3861d0b80110fb3033fae556b3297ebf1288`。纯新增 5 个文件，未修改任何已有文件。正式挂载留给 T154-K2b。未标已验。

## 需求对照

首页左栏 `A quiet reflection` 下方需要紧凑的 The Quiet Circle 卡片；新成员需要无需发言的欢迎层；共坐结束后需要共同纪念卡与完全自愿的私人感悟。本刀交付独立 UI 组件，尚未接入正式首页。

## 新增文件

- `focus-tiger/src/ui/QuietCircleHomeRailCardUI.js`：`createQuietCircleHomeRailCardUI(container, options)`，支持 `update`、`setLocale`、`mount`、`destroy`。同一容器重复创建会复用根节点并清理旧监听。
- `focus-tiger/src/ui/QuietCircleWelcomeAndMemorialUI.js`：`createQuietCircleWelcomeModal(options)`、`createQuietCircleMemorialModal(options)`，默认打开；`autoOpen: false` 可延后打开。
- `focus-tiger/src/ui/quietCircleSharedPracticeUI.test.js`：综合单元测试。
- `focus-tiger/src/locales/slices/quiet-circle-shared-practice.json`：EN / JA / ZH 独立文案，键前缀 `QUIET_CIRCLE_SHARED_`。
- `focus-tiger/docs/issue-entries/feat-t154-k2a-quiet-circle-ui-cards.md`：本记录。

## 组件契约

- 首页卡输入：`visitedToday`、`sittingNow`、`companions`（`displayName` / `nickname` / `name`，以及 `status` / `state` / T154-K1 的 `presenceState`）、`greeting`、`durationMin`、`activeSession`。最多显示 4 个仅展示的公开席位，状态为 sitting、breathing、reflecting、finished。
- 首页回调：`onJoinSitTogether({ durationMin })`（5 / 10 / 20）与 `onOpenCircle()`。
- 欢迎层输入：`circleName`、`groupCustoms`、`nextSessionLabel` / `nextSessionAt`、`mode: 'enter' | 'join'`；回调 `onEnterQuietly`、`onLookAround`、`onClose`。
- 纪念卡输入：`participantCount`、`sharedQuietCount`、`durationMinutes`、可选 `completedAt`。
- `onRecordSharedQuietSummary({ participantCount, sharedQuietCount, durationMinutes, reflectionLine, completedAt })` 在每次用户关闭纪念卡时只调用一次，仅供 T154-K2b 写入个人 Growth 视图。提交时保留用户自愿填写的一行文字（可为空）；Skip、Esc 或直接关闭只保留共同统计，`reflectionLine` 为空。`destroy()` 只清理，不触发回调。
- 两个组件均支持 `locale`、`localeResolver` / `getLocale` 和自定义 `t(key, params)`；默认跟随应用当前语言。

## 视觉、隐私与层级

- 暖米毛玻璃卡片，复用 `buttonStyles.js`；首页卡正常流布局，最大高度 `min(190px, 22vh)`。
- 仅按白名单读取公开字段，隐藏标记为私密的同伴；不展示排名、连续打卡、积分、个人时长对比或私人倾诉。所有动态文本使用 `textContent`。不写存储，不发网络请求。
- 两个层均使用 `overlayEscapeStack` 与 `Z.SUPPORT_MODAL`，遮罩为 `position: absolute; inset: 0`。

## 给 T154-K2b 的挂载建议

1. 在 `#ft-home-v2-left-quiet-reflection` 之后、底部旅程条之前挂载首页卡，并确保左栏能吸收新增高度，避开金色灯与底部旅程条。
2. 两个层默认挂到 `#ui-overlay`；自定义容器需提供有尺寸的定位上下文。
3. `onRecordSharedQuietSummary` 只能接个人 Growth 记录，不得接入公开圈子。

## 验证

- Node v24.24.0 与 v20.20.2：新增单测各 13/13 通过。
- 1440×900 独立浏览器预览（模拟左栏，非完整产品首页）：280px 宽卡片在 EN / JA / ZH 下高约 147px，无文字溢出；时长选择、加入、欢迎层 Esc 与纪念卡 Skip 可操作。
- 结论：独立预览未发现阻断性 bug 或明显排版问题，视觉可接受；正式首页挂载后的实际间距仍需 T154-K2b 验证。
