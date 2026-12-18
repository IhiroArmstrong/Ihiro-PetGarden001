---
ledger: Wave 11-S 桌面桥接层 / 语音与 TTS Provider / L1 Embedding Hold / 系统通知 / 壁纸与高清画作导出边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 11-S · 桌面桥接 / 语音 TTS / L1 Embedding / 通知 / 壁纸 / 高清画作边界修复

不改 [ISSUE_LEDGER.md](../ISSUE_LEDGER.md) 已有行。本支 \`fix/desktop-bridges-tts-speech-shell-notification-boundaries\` 基于 \`87faf838b6a380f737643134c88e61434076db81\`。

## 碰撞核对

扫描 32 个 \`/workspace/*.tar\` 与 \`/workspace/*.bundle\`，按 SHA-256 去重后 98 个唯一 bundle；另核对 3 个在途 worktree（含未提交改动）。合计 546 个改动文件，与本刀 10 个白名单文件及新增测试 / 本旁路记录交集为 0。

## 修复范围（4 个文件，6 个干净文件未改）

1. \`focus-tiger/desktop/voiceInput/speechProvider.js\`（P1）
   - \`startListening\` 在 \`await gateRunner()\` 之前只检查 \`status === 'listening'\`，并发两次 start 会各起一个 helper 子进程（实测 spawned=2），前一个子进程句柄被覆盖后无法再 stop。
   - 上一轮仍在 \`transcribing\` 时再次 start 也会覆盖 \`activeChild\`。
   - \`stopListening\` 直接 \`activeChild.stdin.write/end\`：stdin 已断（EPIPE）或为 \`null\` 时同步抛错，状态卡在 \`transcribing\`。
   - \`await activeFinished\` 若 reject，同样抛错并卡在 \`transcribing\`；helper 在仍处于 listening 时就 reject，会成为未处理 rejection。
   - 修复：新增 \`startInFlight\` 防止并发 start，\`transcribing\` 期间拒绝新 start；\`signalStop\` 吞掉写管道异常并给 stdin 挂 error 监听；\`settleFinished\` 立即挂 rejection 处理并把 reject 归一为失败结果；gate runner / transcribe starter 抛错时返回可见 error 而不是 reject。正常 speak → stop 行为与返回结构不变。
2. \`focus-tiger/desktop/systemTts/ttsProvider.js\`（P1）
   - 新 speak 打断旧 speak 后，旧 speak 的 \`await session.finished\` 稍后返回时会把 \`activeChild\` / \`activeFinished\` 清空并把状态改成 done/error，导致新一句仍在播但 \`stop()\` 返回「Nothing is speaking.」（实测复现）。
   - \`stopSpeakFn\` 在 EPIPE 时同步抛错，\`stop()\` 与打断路径都会 reject。
   - \`session.started\` reject 时 \`speak()\` reject 且状态停在 \`speaking\`。
   - 修复：引入 \`sessionSeq\`，被取代的 speak/stop 续体只返回 \`{ ok: false, superseded: true }\`，不再改写当前会话状态；\`stopChildQuietly\` 吞掉 stop 写管道异常并挂 stdin error 监听；started / finished 经 \`settle\` 归一；\`startSpeak\` 抛错时落到 error。
3. \`focus-tiger/desktop/companion/l1EmbeddingHold.js\`（P1）
   - \`loadModel\` / \`createEmbeddingContext\` 之后、预计算各语义库向量期间任一步抛错，已分配的 context / model 无人释放（调用方拿不到 hold 对象，无法 dispose），失败重试会累积原生内存。
   - 修复：加载与预计算包在 try/catch 中，失败时经 \`releaseEmbeddingResources\` 释放 context、model、llama 后原样 rethrow。
   - \`dispose()\` 二次调用改为等待首次释放完成；\`embedText\` 在 dispose 后抛 \`embedding_session_disposed\`，不再对 \`null\` context 取属性。
4. \`focus-tiger/src/core/artCollectionHd.js\`（P1）
   - \`indexedDB.open\` 在存储被禁用时同步抛 \`SecurityError\`，\`openArtHdCache\` 直接 reject；默认缓存 promise 一旦 reject 会被永久记忆，后续所有 \`readArtHd\` 都失败。
   - \`response.blob()\` 读流失败、\`store.put\` 配额 / 事务失败、\`resolveUrl\` 抛错都会让 \`cacheIssuedArtHd\` reject，而 \`yinArtCollectionCheckout\` 以 \`void cacheArtHdGrants(...)\` 调用，形成未处理 rejection。
   - open 请求 \`blocked\` 时 promise 永不 settle，读高清图会一直挂起。
   - 修复：open 同步异常与 blocked 均降级为 \`null\`（blocked 后迟到的连接会被 close）；失败的默认缓存不记忆；blob / put / resolveUrl 异常返回 \`{ ok: false, reason: 'unavailable' }\`。成功路径返回结构不变。

未改干净文件：

- \`desktopShell.js\`：\`getDesktopShellBridge\` 已 try/catch；\`openCheckoutUrl\` 在 \`openExternal\` 失败时 reject 是既有约定（测试明确要求 UI 显示错误文案）；\`bindDesktopShellAttention\` 已处理 getShellVisibility rejection。P2：preload 的 \`onShellVisibility\` 若同步抛错会冒泡到启动路径（实际 preload 不会这样）。
- \`systemTtsBridge.js\`：bridge 调用链已 \`.catch\`，Web Speech 路径已 try/catch。P2：\`shell.systemTts\` getter 若抛错会冒泡（preload 为普通属性，不会发生）。
- \`voiceInputBridge.js\`：只读取 bridge 与纯函数，无异步 / 存储。P2：同上，\`shell.voiceInput\` getter 抛错的极端情况。
- \`yinPersonalMemoryBridge.js\`：所有 bridge 方法缺失都会判为无 bridge，所有调用均 try/catch 并归一化。P2：\`shell.yinPersonalMemory\` getter 抛错的极端情况。
- \`sessionEndSystemNotification.js\`：无 Notification、权限请求失败、\`new Notification\` 抛错、桌面 IPC 抛错均已降级为 false。P2：注入的 \`deps.requestPermission\` 若 reject 会冒泡（默认实现不 reject）；\`globalThis.Notification\` getter 抛错的极端情况。
- \`saveDigitalWallpaper.js\`：正常路径 \`click()\` 后立即 \`revokeObjectURL\`，失败路径在创建 URL 之前返回。P2：\`a.click()\` 抛错时 object URL 不会 revoke（由外层 catch 吞掉，不影响返回值）。

范围外备注：\`l1Child.js\` 的 \`unload\` 走 \`chain\`，\`ensure-embedding\` 走 \`shadowChain\`，两者可并发；若 unload 发生在 embedding 加载完成之前，加载完成后写入的 \`embeddingSession\` 不会被释放。该竞态在 \`l1Child.js\`，不在本刀白名单，未改。

## 验证记录

- 相关单测（基线 12 文件 107 条：102 通过 / 5 失败 → 修后 14 文件 128 条：123 通过 / 5 失败）。5 条失败全部是既有 \`desktop/voiceInput/speechProvider.test.js\` 用例未传 \`platform: 'darwin'\`，在本 Linux 共享机上走进 non-darwin 分支；基线与修后完全相同，与本刀改动无关。
- 新增 \`desktop/desktopBridgesTtsSpeechLifecycleBoundaries.wave11s.test.js\` 14 条（附测试专用 loader \`desktop/desktopBridgesTtsSpeechLifecycleBoundaries.wave11s.loader.mjs\`，因共享机未安装 \`node-llama-cpp\`）与 \`src/core/artCollectionHdStorageBoundaries.wave11s.test.js\` 7 条，共 21 条。
- \`npm run audit:entry-signal-lint\`、\`npm run docs:check\`、\`npm run build\` 结果见交付回报（构建产物 \`dist/\` 验证后清理）。
