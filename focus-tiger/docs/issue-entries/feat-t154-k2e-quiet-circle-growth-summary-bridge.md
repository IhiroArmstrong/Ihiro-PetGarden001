---
ledger: T154-K2e The Quiet Circle 共坐摘要到个人 Growth 的只读桥
kind: progress
status: 待合入
updated: 2026-12-29
---

# T154-K2e The Quiet Circle 个人 Growth 共坐摘要只读桥（2026-12-29，Asia/Shanghai）

分支 `feat/t154-k2e-quiet-circle-growth-summary-bridge`，基线 `origin/develop` @ `26e2d94e81bbfccef546d293edd6cc921eba1563`。纯新增 3 个文件。未 push、未开 PR、未标已验。

## 需求对照

T154-K2b 在本人加入的共坐结束后，只把摘要留在内存，并派发 `focus-tiger:quiet-circle-shared-summary`；个人 Growth 侧尚无接收模块。本刀新增独立只读桥，尚未挂载到 Where you are。

## 事件契约

只读核对 T154-K2b 提交 `2458bbf02865990d359659569658481d101280ea` 的 `homeV2LeftQuietCircleMount.js`。事件派发到 `window`，`detail` 实际字段为：

- `participantCount`：共同参与人数。
- `sharedQuietCount`：共同安静次数。
- `durationMinutes`：本次共同静坐时长。
- `reflectionLine`：用户在纪念卡上自愿提交、只留给个人 Growth 的一句话；跳过时为空字符串。
- `completedAt`：完成时间 ISO 字符串，发送端也允许 `null`。

上述五个字段来自 `recordSummary()`，上游由 `QuietCircleWelcomeAndMemorialUI.js` 生成。

## 新增文件与行为

- `focus-tiger/src/core/quietCircleGrowthSummaryBridge.js`：`createQuietCircleGrowthSummaryBridge()` 默认监听 `window`，提供 `read()`、`receive()`、`receiveMany()`、`start()`、`stop()`、`clear()`、`destroy()`。数据仅保存在当前实例内存中。
- `focus-tiger/src/core/quietCircleGrowthSummaryBridge.test.js`：定向单测。
- 本过程记录。

白名单仅包含上述实际存在的字段。四个共同摘要字段为 `participantCount`、`sharedQuietCount`、`durationMinutes`、`completedAt`。另外保留用户自己自愿写下的 `reflectionLine`，因为现有纪念卡明确告知用户「你写下的文字只会保存在你的个人成长记录中，不会分享到小圈」。该字段不是公开内容，桥接结果只能用于本人 Growth，不得分享到圈子。若这句话包含危机内容、复制了附加的私人倾诉内容，或检查出错，则将该句置空，仅保留共同摘要。

其余字段一律丢弃，包括排名、连续打卡、积分、个人时长对比、私人倾诉和同伴信息。没有事件、输入缺失或损坏时返回空列表，不编造人数、时长或时间。无效事件不会删除此前已收到的有效摘要。同一来源对象重复回放时只记录一次。

不写 localStorage，不登记新键，不请求网络，不新增文案。未导入尚未合入的 `homeV2LeftQuietCircleMount.js`，未改 `GrowthJourneyDetailUI.js`。

## 后续接线

T154-K2b 合入后，需在正式入口尽早创建监听。监听开始前的事件可由调用方读取 `getQuietCircleSharedQuietSummaries()` 后传给 `receiveMany()`。
