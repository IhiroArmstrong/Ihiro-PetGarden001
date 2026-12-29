---
ledger: T154-K2g The Quiet Circle 同坐纪念卡接入离线社媒分享
kind: progress
status: 待合入
updated: 2026-12-29
---

# T154-K2g 同坐纪念卡离线分享桥接（2026-12-29，Asia/Shanghai）

分支 `feat/t154-k2g-quiet-circle-memorial-share-bridge`，基线 `origin/develop` @ `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。纯新增文件，尚未挂载到界面。未标已验。

## 需求对照

用户原话对应的范围：将一次已完成的 Quiet Circle 同坐摘要组装为 #30 离线分享卡，仅展示共同安静的人数、时段与自愿短语，页脚默认关闭。

- `focus-tiger/src/core/socialShare/quietCircleMemorialShareBridge.js`：读取 #2885 纪念卡结束时产生的摘要，使用 `participantCount` 作为共同安静的人数，从 `completedAt` 得出日期和时段。支持显式时段与日期范围。
- 复用 #2871 的 `composeInstagram4x5Canvas` 生成 1080×1350 暖宣纸卡片；`exportQuietCircleMemorialSharePng` 只生成内存中的 PNG。分享动作仅在调用方主动调用时执行。
- 通过 `createQuietCircleMemorialShareOptions` 返回的参数可交给现有分享弹层，其中 `runAction` 避免 Instagram 重复合成或重复绘制页脚。
- 页脚仅在调用方传入 `includeFooter: true` 时开启。
- #2885 中的 `reflectionLine` 原本只承诺留在个人成长视图，因此默认不分享；只有用户明确选择 `shareReflection: true` 才放入。另一种方式是用户单独提供自愿短语。
- 不复制排名、积分、连续天数、个人时长、他人身份、邀请码或私密日记。自愿短语若重复这些敏感内容，会移除该短语。
- 危机检查复用 `isInnerMirrorCrisis` 与 `isInnerMirrorCrisisRoute`，异常或非布尔结果按危机拦截。未完成、空数据、损坏输入及渲染失败返回温和的结构化结果。
- `focus-tiger/src/locales/slices/quiet-circle-memorial-share.json`：独立 EN / JA / ZH 文案，不登记到全局切片列表。
- 不读写存储，不新增存储键。

## 后续

正式接入分享入口留给后续接线；本次未做浏览器实测。
