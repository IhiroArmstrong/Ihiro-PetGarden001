---
ledger: Yin Lip Sync · 全仓语音播报统一嘴型同步兜底（主动生命周期 + 无 onRange 节奏兜底）
kind: progress
status: 待推送开 PR
updated: 2026-12-22
---

分支 `fix/yin-lip-sync-universal-fallback`，基线 `origin/develop` `3d3e5e5f4`。未改 `ISSUE_LEDGER.md` 已有行，未动 `src/main.js`。

## 根因
- 全仓语音播报统一经 `src/core/systemTtsBridge.js` 的 `speakSystemTts`，但它不通知嘴型生命周期；`src/character/yinLipSyncController.js` 只被动依赖 Electron bridge 的 `onStatus('speaking')` 与 `onRange`。`speaking` 漏到/晚到时 `onRange` 因 `!speaking` 被丢弃。
- 没有 `onRange`（系统语音不回抛 range、Web `speechSynthesis` 兜底）时，叠层一直停在 `closed` 帧。
- `src/core/yinRequiredLineSpeech.js` 通过命名空间别名 `speakLine` 调用，绕过了台账测试的 `speakSystemTts(` 字面检查，未登记进 `audioConsumerRegistry.js`。

## 修复
- `systemTtsBridge.js`：新增 `subscribeSystemTtsLifecycle(listener)`，派发播报时（Electron bridge 与 Web `speechSynthesis` 两条路径）立即发 `{ type: 'speaking', utteranceId, source }`；播报结算发 `done` / `error`（`superseded` 记为 `stopped`）；`stopSystemTts` 与 newest-wins 抢占时对被替换的一句发 `stopped`。`utteranceId` 单调递增，旧句迟到的结算不会结束新句。Web 路径接 `utterance.onend` / `onerror`。
- `yinLipSyncController.js`：`start()` 订阅主动生命周期，`dispose()` 退订；生命周期 `speaking` 直接进入说话态，因此 bridge `speaking` 漏到时 `onRange` 不再被丢。进入说话后 380ms 内没有 `onRange`（或 `onRange` 中断 900ms）启动 210ms 间隔的 `slight` / `half` 交替节奏；收到真正的 `onRange` 立即让位给词级驱动。结束 / 打断 / 报错 / dispose 清掉全部兜底定时器并卸载叠层。生命周期会话进行中、bridge 尚未确认该句 `speaking` 前到达的 bridge 结束状态视为上一句的尾巴，忽略。`prefers-reduced-motion: reduce` 不启动兜底，保持固定 `closed` 帧。
- `audioConsumerRegistry.js`：登记 `yin-required-line-tts` → `src/core/yinRequiredLineSpeech.js`。
- `audioConsumerRegistry.test.js`：新增 `referencesSpeakSystemTts`，识别别名导入、命名空间访问、解构改名、重导出与多行导入。

## 测试
- 新增 `src/character/yinLipSyncUniversalFallback.test.js` 7 条：漏掉 bridge `speaking` 时主动通知驱动并接受 `onRange`；无 `onRange` 节奏兜底；`onRange` 到达后让位与中断后恢复；结束 / 打断 / 抢占 / 报错清理与旧句迟到结束不误杀新句；Web `speechSynthesis` 路径；reduced-motion 静默；生命周期事件 id 与退订。
- `audioConsumerRegistry.test.js` 新增 2 条（登记核对、别名检测正反例）。
- 未标已验，待 Armstrong 在真 Mac 桌面端复验嘴型。
