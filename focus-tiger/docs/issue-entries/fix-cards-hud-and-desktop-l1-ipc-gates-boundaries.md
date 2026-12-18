---
ledger: Wave 11-R · 卡片图片导出 / 自定义仪式 HUD / 桌面端 L1 IPC·门控·状态边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/cards-hud-and-desktop-l1-ipc-gates-boundaries（Wave 11-R）

状态：**跟进中**（未标已验）。分支基于 `87faf838b6a380f737643134c88e61434076db81`，未 push、未开 PR。

## 范围
仅体检并修复以下 10 个白名单文件；未改 `ISSUE_LEDGER.md`、`package.json`、UI 文件或白名单外已有文件。

## 逐文件结论
| 文件 | 结论 |
|---|---|
| `src/core/saveMustardSeedSealImage.js` | 已修：徽章图加载悬挂无超时、`Image` 构造/`src` 同步抛错导致 reject；`getContext('2d')` 为 null / 无 document 时抛错、下载（污染画布 SecurityError）抛错会 reject 到未捕获的点击处理。加 8s 加载上限与 try/catch，失败回落为 `{ ok: false }`。 |
| `src/core/journeyDailyCard.js` | 已修：`loadDailyCardStill` 悬挂/同步抛错；下载抛错 reject 使 Journey 保存按钮永久 disabled；`opts` 缺失抛错；`Infinity` 分钟画出 `Infinity min`。 |
| `src/core/collectionPieceCard.js` | 已修：图片加载悬挂/同步抛错；下载抛错 reject 使保存按钮永久 disabled；`Infinity` 累计分钟显示 `Infinity`。 |
| `src/core/artChosenPieceCard.js` | 已修：图片加载悬挂/同步抛错；下载抛错 reject 使保存按钮永久 disabled。 |
| `src/core/customRitual/customRitualPlaybackHud.js` | 已修：`show(null/undefined)` 抛错；`dispose()` 非幂等；dispose 后 `show()` 会重新挂载已退订语言监听的 HUD；按钮回调抛错外泄到点击事件。 |
| `desktop/companion/l1Hold.js` | 已修（P1）：`loadModel`/`createContext`/进度回调失败时已创建的 llama/model/context 未释放（原生资源泄漏）；`disposeQuietly` 的 8s 预算定时器在快速释放后仍挂起。保持 `chat.prompt` 位于第 113 行（`check-generation-gate` 行号锚点）。 |
| `desktop/companion/l1Status.js` | 已修：`parseCompanionNdjsonLine` 把数组当事件对象返回；未知 `phase` 写入可见状态；负数 `received` 写入进度。 |
| `desktop/companion/l1Ipc.js` | 无需修改：payload 均有 `typeof === 'object'` 守卫，`main.js` 仅启动时注册一次，未发现明确 P0/P1。 |
| `desktop/companion/l1LlamaWorkGate.js` | 已修：`chatWaitTimeoutMs` 为 NaN/负数/Infinity/超 2^31-1 时 setTimeout 退化为约 1ms，排队 chat 立即超时；非法值回落默认 30s。 |
| `desktop/companion/l1SemanticShadowEmbeddingGate.js` | 已修：`runClassify` 同步抛错或 reject 时整体抛出而非返回 `ok:false`；`classifyTimeoutMs` 为 Infinity/NaN 退化为 1ms 立即超时；分类先完成时超时定时器未清理。`createSemanticShadowEmbeddingGate` 本身未发现明确缺陷。 |

## 新增回归单测
- `src/core/cardsHudExportBoundaries.test.js`（13 条）
- `desktop/companion/l1DesktopBoundaries.test.js`（11 条；l1Hold 通过子进程 + `--experimental-test-module-mocks` 模拟原生模块）
- 修前 RED：卡片/HUD 13 条失败；桌面 11 条失败。修后全部 GREEN。

## 验证
- 显式列出的相关单测 `node --test`：全部通过（见回报）。
- `npm run audit:entry-signal-lint`、`npm run docs:check`、`npm run build`。
- 未做模拟点击浏览器测试；未标已验。
