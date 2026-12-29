---
ledger: "T151-K1a Apple Widgets：原子化桌面快照写入模块"
kind: progress
status: 待合入
updated: 2026-12-29
---

# T151-K1a Apple Widgets 原子化桌面快照写入模块（2026-12-29，Asia/Shanghai）

分支 `feat/t151-k1a-apple-widget-snapshot-core`，基线 `origin/develop` @ `dbaa3861d0b80110fb3033fae556b3297ebf1288`。纯新增；未接入主进程，未推送，未开 PR，未标已验。

## 内容

- `focus-tiger/desktop/widgetSnapshot/widgetSnapshot.js`：ESM，仅使用 Node 内置模块。快照严格只含 `lastPracticeTitle`、`lastPracticeAt`、`quote`、`dayPhase` 四个字段。
- 本地时间：05–11 morning，12–16 afternoon，17–20 evening，21–04 night。
- 同目录临时文件写入后原子 rename；失败时清理临时文件并保留旧快照。文件权限为 0600。
- 仅练习完成或时段变化且内容有变化时写入；重启后读取已有快照继续去重。`minIntervalMs` 不会丢弃真实变化。
- 零网络请求。日记、倾诉、内在镜像、危机及私密内容不进入快照；剩余分钟、目标、连续天数、成长点数、每日必做等额外字段一律丢弃。
- 控制字符清洗；标题最多 60 个字符，句子最多 140 个字符。

## 给 T151-K1b 的接口

- `createWidgetSnapshotWriter({ snapshotDir, fileName, filePath, homeDir, appGroupId, fs, clock, minIntervalMs })`
- `writeOnPracticeComplete(payload, now)`、`writeOnDayPhaseCheck(payload, now)`、`maybeWrite(reason, payload, now)`、`getLastSnapshot()`。
- 首次时段检查会创建初始快照；之后时段检查保留上次练习，仅在传入 `quote` 时更新句子。
- 默认路径 `~/Library/Group Containers/group.com.twinsology.samatia/widget-snapshot.json`，App Group 由 `desktop/package.json` 的 `build.appId` 推导。
- T151-K1b 需把 `widgetSnapshot/*.js` 加入 `build.files`，接入主进程，并配置一致的 `com.apple.security.application-groups` 签名权限。若实际签名使用带 Team ID 的 App Group，通过 `appGroupId` 传入。

## 原始需求对照

需求原文：「T151-K1a（Apple Widgets · 原子化桌面快照写入模块，纯新增不碰 `desktop/main.js` 与 `desktop/package.json`）」。本刀仅完成写入模块与单测；打包白名单、主进程接线与 macOS 真机 WidgetKit 验证尚待 T151-K1b，合入后仍需反向核对。
