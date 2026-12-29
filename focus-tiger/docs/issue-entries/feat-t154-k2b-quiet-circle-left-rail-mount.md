---
ledger: T154-K2b The Quiet Circle 紧凑卡挂载首页左栏
kind: progress
status: 待合入
updated: 2026-12-29
---

# T154-K2b The Quiet Circle 首页左栏挂载（2026-12-29，Asia/Shanghai）

分支 `feat/t154-k2b-quiet-circle-left-rail-mount`，基线 `origin/develop` @ `26e2d94e81bbfccef546d293edd6cc921eba1563`。未 push、未开 PR、未标已验。

## 需求对照

Armstrong 要求把 The Quiet Circle 紧凑卡放在首页左栏 `A quiet reflection` 下方、底部旅程条上方的空位，并保留原菜单 Circle 入口。

## 改动

- 新增 `focus-tiger/src/ui/homeV2LeftQuietCircleMount.js`：独立挂载模块。用 `createQuietCircleHomeRailCardUI` 在 `#ft-home-v2-left-quiet-reflection` 之后插入 `#ft-home-v2-left-quiet-circle`；重复 sync 幂等；v2 关闭时随 reflection 一起卸载。未修改 `homeV2LeftQuietReflectionMount.js`。
- `focus-tiger/src/ui/homeLayoutV2Phase2.js`：在三处 `syncHomeV2LeftQuietReflection(document)` 之后调用 `syncHomeV2LeftQuietCircle(document)`，在 `unmountHomeV2LeftQuietReflection(document)` 之后调用 `unmountHomeV2LeftQuietCircle(document)`。
- 新增 `focus-tiger/src/ui/homeV2LeftQuietCircleMount.test.js`。

## 接线

- Sit Together：先 `peekCircleSit`；已有进行中的共坐则 `joinCircleSit`，否则按所选 5 / 10 / 20 分钟 `startCircleSit`；成功后发送静默 `sendCirclePresenceHeartbeat({ state: 'sitting' })`。无本机圈子成员身份时打开既有 `window.__focusCirclePanel`，不请求云端。
- 卡片状态来自 `peekCircleSit` 与 presence heartbeat 的公开字段（sittingNow、席位昵称与 4 态），不展示排名、连续打卡、积分、个人时长对比或私人倾诉。
- `Open circle`：本次页面会话首次点击显示 `A Gentle Welcome`（挂 `#ui-overlay`），「Enter quietly」再打开既有 Circle 面板；之后直接打开面板。菜单原有 Circle 入口未改。
- 本人加入的共坐到结束时间后，显示 `We Sat Together Today`（挂 `#ui-overlay`）。`onRecordSharedQuietSummary` 只把摘要保存在内存，并单向派发 `focus-tiger:quiet-circle-shared-summary` 事件供个人 Growth 视图后续接入；未改 `GrowthJourneyDetailUI.js`，未新增 localStorage 键。

## 布局

- 左栏在挂有圈子卡时 `overflow-y: auto`（隐藏滚动条）；`Where you are` 允许收缩（min-height 120px）并由自身内容滚动吸收新增高度；`A quiet reflection` 保持原 `flex: 0 0 auto`，不被压扁。
- 1440×900 `/?product=1` 实拍：EN 卡片 top 609 / bottom 757，reflection bottom 585（间距 24px），旅程条 top 839（间距 82px）；JA 卡片 top 600 / bottom 748，reflection bottom 576（间距 24px），距旅程条 91px。左栏 scrollHeight = clientHeight = 756，无溢出。灯笼元素位于 left 348，卡片 right 296，水平不相交（本次空闲态灯笼 opacity 0，未显示文案）。
- 未新增文案，沿用 K2a 的 `quiet-circle-shared-practice.json` 切片；未改冻结主 JSON。

## 验证

- 新增单测 7/7 通过（Node v24 与 Node v20）。
- 云端 Worker 未部署。
