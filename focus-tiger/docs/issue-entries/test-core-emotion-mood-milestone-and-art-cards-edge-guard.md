---
ledger: 情绪控制器、心境控制器、里程碑骨架、徽章授予瞬间、成长浮层卡片构建与精选藏品卡片边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-emotion-mood-milestone-and-art-cards-edge-guard

状态：**跟进中**（6 个模块未发现真实 P1/P2，只补离线护栏单测，未改业务代码；未标已验；只跑定向单测与 `check:bundle-prepush`）。基线 `origin/develop` `7d81d0aeb`。

## 审计范围

- `focus-tiger/src/core/EmotionController.js`
- `focus-tiger/src/core/MoodController.js`
- `focus-tiger/src/core/Milestone.js`
- `focus-tiger/src/core/badgeAwardMoment.js`
- `focus-tiger/src/core/buildGlassGrowthOverlayCards.js`
- `focus-tiger/src/core/artChosenPieceCard.js`

## 审计结论

6 个模块均未发现真实 P1/P2 bug，业务代码零改动。新增 `focus-tiger/src/core/emotionMoodMilestoneArtCardsEdgeGuard.test.js`（27 条）。

- `EmotionController.js`：未知、空、非字符串情绪键返回 false，不抛错，也不改当前情绪键；大写首字母键会规范化；重复 idle 不会重启 idle 编排器；无 sprite 时 celebrating / dormantWake 的兜底定时器会被 `dispose()` 或下一个基底情绪取消，销毁后不会再回调；milestoneGlow 末帧停留定时器会被下一个情绪和 `dispose()` 取消；breathing 这类叠加键不会覆盖当前基底情绪。未发现定时器泄漏或销毁后复活。
- `MoodController.js`：未知、null、原型样式的状态不触发任何播放；非函数的 `onCelebrateComplete` 会被丢弃；FOCUSING 回 idle，DORMANT 播披毯入场。
- `Milestone.js`：仍是 Task 3 之前的空骨架，`recordSession` 不读写存储，两个 getter 恒返回 0；传入 NaN / Infinity / 负数也不会触碰存储。没有持久化逻辑，因此不存在损坏存储或非有限计数问题。
- `badgeAwardMoment.js`：空输入返回 silent；新徽章都不在目录顺序里时回退到最后一个新增 id；目录顺序不是数组时也能容错；重复解析结果一致；可见性门槛要求严格的布尔 true。
- `buildGlassGrowthOverlayCards.js`：依赖缺失时抛错，不会悄悄生成空卡组；既有测试已覆盖卡组顺序、close 接线和通知中心回退。
- `artChosenPieceCard.js`：购买日只接受 YYYY-MM-DD 前缀；缺名称时为空串；未拥有、sheetId 空白或非字符串、没有 2d 上下文时拒绝保存；下载抛错或返回 false 时返回 false，不会 reject；图片缺失、构造器抛错、加载出错或卡住（8 秒超时）时导出不带图的卡片，超时定时器会被清掉。

## 观察（未达 P2，不改）

- `EmotionController.playEmotion` 对 `__proto__` / `hasOwnProperty` 这类原型链键会抛 TypeError，`constructor` 会被当成实现调用。所有生产调用方传的都是目录里的字面量，产品输入到不了这里，所以只记录。
- `MoodController` 的 `onCelebrateComplete` 抛错会向上传，导致 `_finishOneShot` 跳过回 idle。`finishCompletedSession` 里的存储写入都有 try/catch 兜底，没有找到现实中会抛错的路径，所以只记录。
- `pickNewestAwardedId` 收到不可迭代的对象时会抛错；调用方传的都是数组。
- `artChosenPieceDay` 只校验格式，`2026-13-45` 这类不存在的日期会被 Date 滚动到下个月显示；购买日来自内部购买记录。

## 验证

- Node 24 与 Node 20 定向单测：新增 27 + `localStateKeyLiteralScan` 11 + 既有相关 104 = 142/142 全绿（两边一致）。
- `npm run check:bundle-prepush`：8/8 通过。
