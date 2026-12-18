---
ledger: 桌面首包 · Guided Meditation 缓存 lessonId/objectHash 拼路径未过滤导致路径穿越
kind: progress
status: 跟进中
updated: 2026-12-18
---

Wave 10-H 体检 `focus-tiger/desktop/companion/` 与 `focus-tiger/desktop/guidedMeditation/`。

- 缺陷：`guidedMeditationDownload.js` 的 `guidedMeditationCacheDestPath` 直接把渲染进程经 IPC（`desktop:guided-meditation-fetch` / `desktop:guided-meditation-cache-remove`）传入的 `lessonId` / `objectHash` 拼进路径，未过滤 `..`、`/`、`\`、NUL。实测 `lessonId='../..'`、`objectHash='..'` 会把下载文件写到 `/tmp/delivery.m4a`；`lessonId='..'`、`objectHash='..'` 的 remove 会删掉 `userData` 上两级目录里的 `delivery.m4a`。缓存目录内预置的符号链接同样可越界。
- 修复：只接受单个安全路径段（`^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$` 且不含 `..`），再做缓存根目录包含校验与已存在祖先的 realpath 符号链接越界校验；非法值抛 `guided_meditation_cache_path_invalid`。`guidedMeditationIpc.js` 的 remove 处理器捕获该错误并返回 `{ ok: false, detail }`（fetch 原本已捕获）。课程目录 id 与十六进制/文件名主干哈希均符合白名单，正常路径行为不变。
- 回归单测：新增 `desktop/guidedMeditation/guidedMeditationCachePathSafety.test.js`（7 条；修复前 6 条失败，修复后 7/7 通过）。
- 未改、仅记录的观察项：`yinPersonalMemoryPersistence.js` / `localBackupCompanionFiles.js` / `confideTurnsJsonlPrune.js` 为直接 `writeFile` 非原子写；`yin-personal-memory.json` 损坏时静默回落为空状态，下一次写入会覆盖损坏文件且不留备份（数据丢失风险，偏 P2）；`pruneLocalConfideTurnsJsonl` 与追加 `turns.jsonl` 之间存在读改写竞态（仅调试日志）。均未在本支修改。
- 人测关单仍待；未标已验。
