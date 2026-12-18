---
ledger: 桌面端 updater / preload / systemTts / inputRhythm / voiceInput 与本地持久化边界批量修复（Wave 11-N）
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/desktop-updater-ipc-speech-persistence-boundaries

状态：**跟进中**（未标已验）。基线 `87faf838b6a380f737643134c88e61434076db81`。仅体检并修复白名单内 10 个 Electron 桌面端文件里明确的 P0/P1 实锤缺陷（9 个修复，1 个 `confideObservationLog.js` 无缺陷保持未改动）；未碰 `ISSUE_LEDGER.md`、`package.json` 或白名单外文件。

## 根因与修复

1. `desktop/companion/localBackupCompanionFiles.js`：`path.join(userDataDir, ...)` 位于 `try` 外且未校验非空字符串导致无效目录抛未捕获 `TypeError`；`yinPersonalMemory == null` 写入失败被内层 `try/catch` 静默吞错仍返回 `{ ok: true }`；不可序列化值经 `JSON.stringify` 返回 `undefined` 会写出 `"undefined\n"` 污染文件。已补目录校验、统一外层错误返回及序列化结果类型校验。
2. `desktop/companion/yinPersonalMemoryPersistence.js`：`retrieveYinMemorySummariesForL3Generate` / `retrieveYpeMemoriesForL3Generate` 传入 `opts = null` 时解引用崩溃；多路并发 read-modify-write 缺少按文件路径的串行队列导致丢更新竞态；无效 `userDataDir` 未兜底。已补 `safeOpts` 守卫、按路径串行锁 `withFileLock` 与空目录兜底。
3. `desktop/inputRhythm/inputRhythmNative.js`：`spawnInputRhythmHelper` 未监听 `child.on('error')`，子进程启动失败会触发未捕获事件崩溃且永不通知 `onExit`；`stderr` 管道未排空、行缓冲无上限、`swiftc` 编译无超时。已补 `error` 监听与 `onExit` 幂等守卫、`stderr` 排空、64KB 缓冲上限及 `swiftc` 超时兜底。
4. `desktop/inputRhythm/sensorBridge.js`：重启 helper 后旧子进程异步 `onExit`/`onDenied`/`onSample` 缺少代际号校验，会清空新启动子进程引用导致孤儿进程泄漏与状态错乱；`child.kill()` 抛错时未清理引用。已引入递增代际号 `helperGen` 守卫与 `stopHelper` 异常安全清理。
5. `desktop/preload.js`：顶部 5 项 `ipcRenderer.sendSync` 无 `try/catch`，任一同步通道异常会中断整个 preload 导致 `window.desktopShell` 无法暴露；订阅取消函数缺少幂等守卫。已封装 `readSyncFlag` 与幂等 `subscribeChannel`（保持纯 CommonJS 语法）。
6. `desktop/systemTts/systemTtsIpc.js`：`emitStatus` 未对 `win.webContents` 做空值守卫；重复挂载未先 `removeHandler` 导致二次注册抛错；未过滤数组 `payload` 与空白 `locale`。已补空值与类型守卫及注册前清理。
7. `desktop/updater/updaterIpc.js`：`desktop:updater-fake-state` 对 `Object.create(null)` 等 `phase` 执行 `String(payload.phase)` 抛 `TypeError`；重复挂载无清理且缺 `detach` 返回。已改严格字符串校验、注册前 `removeHandler` 并返回 `detach` 函数。
8. `desktop/updater/updaterRuntime.js`：`downloadUpdate` 在 `fakePhase` 下创建的 400ms `setTimeout` 未保存句柄，`dispose()` 或状态切换后仍会触发幽灵回调覆盖状态并广播；`dispose()` 后缺 `disposed` 守卫；`scheduleCheck` 未过滤非有限/负延迟；`broadcast` 未判空 `win.webContents`；`setFeedURL` 缺少异常保护。已全部补齐清理与守卫。
9. `desktop/voiceInput/macosSpeechNative.js`：`startMacosSpeechSpeak` 的 `started` Promise 未监听 `child.on('error')`，子进程启动失败时永久挂死；按单 chunk 解析 JSON 导致跨 chunk 拆分的 `started` 行漏检；`runMacosSpeechHelper` 对 `timeoutMs: Infinity` 未做有限数判断导致 Node 32 位定时器溢出为 1ms 立即误杀子进程；`stopMacosSpeechSpeak` 写入异常未捕获且 `stdin` 缺 `error` 监听；JSON 解析未排除数组。已全部修复。
10. `desktop/companion/confideObservationLog.js`：经体检已有空值守卫与 `try/catch` 吸收，无 P0/P1 缺陷，未改动。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js desktop/systemTts/ttsProvider.test.js desktop/voiceInput/macosSpeechNative.test.js src/core/desktopPackaging.test.js src/core/desktopShell.test.js src/core/inputRhythmSensorBridge.test.js src/core/desktopCompanionL0.test.js src/core/desktopCompanionL1.test.js src/core/desktopCompanionL2Route.test.js` | 9 文件 109/109 通过（含新增 9 条 TDD 回归） |
| `node --test desktop/voiceInput/speechProvider.test.js` | Linux 下 6/11 通过、5 个 macOS 专属用例预期失败（与基线一致） |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功（测完已删 `dist/`） |
