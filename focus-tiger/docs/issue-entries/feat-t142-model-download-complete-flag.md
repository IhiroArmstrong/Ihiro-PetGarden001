---
ledger: T142 本地模型下载完成独立标记
kind: progress
status: 待合入
updated: 2026-12-29
---

# T142 本地模型下载完成独立标记（2026-12-29，Asia/Shanghai）

分支 `feat/t142-model-download-complete-flag`，基线 `origin/develop` @ `26e2d94e8`。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 问题

脱敏导出的 `modelDownloadCompletion` 原先只有本地 AI 试用次数可作代理指标。模型下载完成但用户还没试用时，无法看出下载已经完成。

## 改动

- 在已有 `focus-tiger.retention-funnel.v1` 内新增独立布尔字段 `modelDownloadCompleted`，不新增 localStorage 键。
- 设置页与倾诉页共用的 `LocalModelDownloadStatusBanner.js` 在收到本地模型快照 `state: 'ready'` 时调用 `RetentionFunnelStore.noteModelDownloadCompleted()` 写入。覆盖初始快照、桥接初始读取、状态推送和操作返回结果。重复收到 `ready` 不重复写入；其他留存事件写入时保留该标记。存储失败不影响横幅。升级前已下载模型的用户，横幅下次读到 `ready` 时也会补记。
- 脱敏导出新增 `dimensions.modelDownloadCompletion.completed`：存储中的独立标记为布尔值时，以该标记为准。原有试用统计字段保持不变。
- 旧数据兼容回落：旧数据没有该标记（或标记不是布尔值）时，`completed` 继续沿用本地 AI 试用次数推断，即试用记录大于 0 或存在本地 AI 试用事件时为已完成。其他留存事件写入不会给旧数据凭空补上该标记。
- 导出的各维度仍只含白名单数字和布尔值（聚合比例在无数据时沿用原有的 null），以及顶层原有的固定元数据；不导出文本、模型路径或时间戳明细。
- 新增定向单测 `src/ui/t142ModelDownloadCompletion.test.js`。

## 范围

未改 `ConfideToYinUI.js`、桌面主进程、存储键登记与备份登记。
