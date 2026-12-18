---
ledger: Wave 11-M 音频提示控制器与 Electron 桌面端 L0 伴侣生命周期边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 11-M · 音频提示控制器与桌面 L0 伴侣生命周期边界修复

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `87faf838b6a380f737643134c88e61434076db81`，仅对 Wave 11-M 白名单 10 个文件做 P0/P1 生命周期、存储与流控边界修复，与全部已合/在途 bundle 及 worktree 零交集。

## 修复范围（6 个文件，4 个干净文件未改）

1. `focus-tiger/src/audio/SessionCueController.js`
   - 默认 `localStorage` 访问改用 `safeDefaultStorage()`，避免受限存储环境下抛 `SecurityError`。
   - 追踪 `_activeCleanup`，在 `cancelPending()` 与新提示音覆盖旧提示音时立即解绑 `ended`/`error` 监听，消除监听泄漏；`finish` 增加 `settled` 幂等保护避免 `error` 与 `play()` rejection 重复触发 `onCueEnded`/`unduck`；`el.currentTime = 0` 与同步 `el.play()` 异常纳入兜底防止背景音永久压低。
2. `focus-tiger/src/audio/ambientEntitlement.js`
   - `canPlayAmbientTrack` 与 `listAmbientBuiltInTracksForPanel` 默认 `globalThis.localStorage` 改为 `safeDefaultStorage()`，避免受限存储环境下抛 `SecurityError`。
3. `focus-tiger/desktop/companion/l0Download.js`
   - 为 `fs.WriteStream` 注册 `error` 监听并在背压 `drain` 时同时监听 `error`/`close`，避免 `ENOSPC` 等写错导致未捕获异常或永久挂起；流失败时 `reader.cancel()` 释放响应连接。
   - 在 `finalizePart` 之前先对 `.part` 校验 `expectedSha256`，校验失败时清理损坏 `.part` 且不覆盖正式 `destPath`，保障镜像容错切换。
   - 忽略非正 `Content-Length`（如 `0`），`isGgufCachedAt` 增加 `statSync` 异常与普通文件检查。
4. `focus-tiger/desktop/companion/l0Main.js`
   - `runL0Child` 改为监听 `close` 并在关闭前刷新尾部未换行 NDJSON，修复 `exit` 早于 `stdout` 刷完导致丢 `done`/`error` 报告；为 `child.stdin` 增加 `error` 监听与写前守卫防 `EPIPE`；`parseNdjsonLine` 仅接受纯对象。
   - `runL0BenchInMain` 提前挂接 `session.finished.catch(() => {})` 避免 rAF 采样期间子进程异常引发 `UnhandledPromiseRejection`，并在 `finally` 中终止残留子进程防止僵尸进程占用大模型内存。
5. `focus-tiger/desktop/companion/l0Probe.js`
   - `disposeQuietly` 依次释放 `context` → `model` → `llama`，无对象时直接返回，并在 `finally` 中 `clearTimeout`（且 `timer.unref?.()`），消除每次释放遗留 8 秒定时器句柄。
6. `focus-tiger/desktop/companion/confideTurnsJsonlPrune.js`
   - 校验非法/空 `userDataDir`；改用同目录临时文件写入后原子 `rename` 替换 `turns.jsonl`，失败时清理临时文件，防止 `ENOSPC` 或中断截断日志。

未改干净文件：`ambientAudition.js`、`sessionIntervalScheduler.js`、`l0Child.js`（P2：`waitForGo` 超时清理 stdin 监听与非有限 `FT_COMPANION_L0_HOLD_MS` 留待二期）、`l0GgufSha256.js`。

## 验证记录

- 相关单测（基线 7 文件 53/53 → 修后 9 文件 66/66，含新增 13 条 TDD 回归测试）。
- 消费方音频回归（4 文件 50/50）：`AmbientSoundscapeController.test.js`、`UserAmbientLibrary.test.js`、`m35-music-master.test.js`、`sittingAudioWiring.test.js`。
- `npm run docs:check`、`npm run audit:entry-signal-lint`、`npm run build` 全绿（构建产物 `dist/` 已于验证后清理）。
