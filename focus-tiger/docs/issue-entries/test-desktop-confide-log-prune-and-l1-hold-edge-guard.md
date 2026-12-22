---
ledger: 桌面端倾诉观察日志 / 渲染端回合日志白名单 / turns.jsonl 裁剪 与 L1 模型持锁、对话序列回收 边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端 Confide 日志 / 裁剪 与 L1 Hold / ChatSequence 边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `0830bd915`，只新增测试与本条目，**零产品运行时代码改动**。零 Chromium、零 Vite、纯离线、不联网、不跑 `npm install`。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `desktop/companion/confideObservationLog.js` | 稳健。缺失 userData / companion-l2 目录会递归创建；非法 userDataDir、非对象 record 直接 no-op；循环引用、BigInt、抛错的 `toJSON`、userDataDir 是普通文件、日志路径被目录占用等异常全部吞掉，不向 Share 流程抛错；并发追加每条各占一整行。 |
| `desktop/companion/confideRendererTurnLogAllowlist.js` | 稳健。null / 原始值 / 数组 / 函数 / Symbol 一律 `invalid_record`；kind 非字符串、大小写或空白变体、不在白名单内一律 `rejected_kind`；只复制自有可枚举字段，原型链字段不带入；嵌套对象、数组、函数、Symbol、BigInt、循环引用全部丢弃；5 个原文键剔除。 |
| `desktop/companion/confideTurnsJsonlPrune.js` | 稳健。空白 / 非字符串目录 no-op；半截 JSON 行原样保留；null / 数字 / 字符串 JSON 行被丢弃并计数；保留期边界（7 天 / 30 天，含等于）正确；缺时间戳或时间戳不可解析的行保留；删除中间过期行后保持原有先后顺序；二次裁剪幂等；省略 nowMs 用 `Date.now()`；并发裁剪后文件有效、无临时文件残留；只读目录写失败时原文件不变。 |
| `desktop/companion/l1Hold.js` | 稳健。重复 / 并发 dispose 只释放一次，顺序为 chat → context → model → llama；dispose 后 generate 抛 `companion_session_disposed`；单次 prompt 抛错不会释放 hold，后续回合仍可用；序列池耗尽时重建 context，旧 context 也会在最终 dispose 时释放；chat / model / llama 的 dispose 抛错不影响其余资源释放；import / getLlama / loadModel / createContext 失败均向上抛出且不泄漏已分配的原生资源；dispose 的 8 秒超时计时器总会清理。 |
| `desktop/companion/l1EmbeddingHold.js` | 稳健。并发二次 dispose 会等待进行中的释放，context / model / llama 各只释放一次；释放后 embedText 与四个评分入口都抛 `embedding_session_disposed`；预计算失败、空向量 / 缺向量、createEmbeddingContext 失败、loadModel 失败都会先释放已分配资源再抛出；import / getLlama 失败时尚未分配模型。 |
| `desktop/companion/l1ChatSequence.js` | 稳健。`isNoSequencesLeftError` 对 null / 空值 / 非 Error 对象安全；dispose 辅助函数忽略缺失对象并吞掉同步抛错与 reject；无 context 或 context 缺 `getSequence` 时新建 context；每回合先 dispose 上一 chat session（含 sequence）再取新 sequence；非序列池错误原样抛出且不重建；重建 context 失败、或新 context 仍报序列池耗尽时抛出而不死循环；旧 context dispose 抛错仍能完成重建；非 gemma 不挂 chatWrapper。 |

## 观察（非阻塞，未改产品代码）

1. `confideObservationLog` 是透传写入器，自身不做字段脱敏。产品侧 `confideObservationTelemetry` 的 builder 只发送 chipId / dataSource / matchedChipId / reason / kbId，不带用户原文；`desktop:confide-observation-append` IPC 本身不校验发送方内容。若未来要做纵深防御，可考虑在主进程按字段白名单过滤，属于行为变更，本刀不做。数组 record 也会被原样写入（`typeof [] === 'object'`），无实际影响。
2. `confideRendererTurnLogAllowlist`：`"__proto__": null` 会让输出对象原型变为 `null`，但输出只被 `JSON.stringify`，序列化结果不变。此前 `test/desktop-l1-capability-and-confide-log-guard` 已记录为无实际影响的小现象，本刀维持现状，仅补测锁定序列化结果。
3. 同一白名单对字段是黑名单而非按 kind 的白名单（例如 `message` 这类额外原始值字段会保留）。前一刀已列为待产品确认项，本刀不改。
4. `confideTurnsJsonlPrune` 的合法 JSON 数组行会被当作未知 kind 的对象行保留；不影响正确性。
5. 裁剪与 `l1Runtime._appendTurnLog` 追加之间理论上存在读-改-写竞态（裁剪读文件后、rename 前若有追加，rename 会覆盖该追加）。两者都只写本机调试日志，且裁剪频率低（每 25 次追加或 6 小时），未复现为用户可见问题；若要彻底消除需在 runtime 侧串行化，超出本刀 6 个模块范围，仅记录。

## 新增测试

- `desktop/companion/confideObservationAndTurnsPruneEdgeGuard.test.js`（22 例；临时目录在 `afterEach` 清理）
- `desktop/companion/confideAllowlistAndChatSequenceEdgeGuard.test.js`（24 例）
- `desktop/companion/l1HoldAndEmbeddingHoldEdgeGuard.test.js`（21 例；子进程内用 `mock.module` + `namedExports` 模拟 `nativeLlamaAvailability.js`，兼容 Node 20）

既有测试文件均未改动。无 `t.skip` / `.skip`。

## 验证

- 新增 3 文件 + 既有 5 文件（`src/core/confide/confideRendererTurnLogAllowlist.test.js`、`src/core/l1ChatSequence.test.js`、`desktop/companion/l1DesktopBoundaries.test.js`、`desktop/companion/l0DesktopLifecycleBoundaries.wave11m.test.js`、`desktop/desktopBridgesTtsSpeechLifecycleBoundaries.wave11s.test.js`）：Node 24 与 Node 20.20.2 均 109/109 通过，0 skipped。
- 6 个模块覆盖率（行 / 分支 / 函数）：confideObservationLog 100/100/100；confideRendererTurnLogAllowlist 100/100/100；confideTurnsJsonlPrune 95.35/92.86/100；l1ChatSequence 98.00/93.33/100（未覆盖为 gemma wrapper 动态 import，本机无 node-llama-cpp）；l1EmbeddingHold 98.92/96.49/100；l1Hold 99.35/100/90.00。
- `npm run check:bundle-prepush`：8/8 通过。

## 状态

待 CI 与人工确认；未标已验。
