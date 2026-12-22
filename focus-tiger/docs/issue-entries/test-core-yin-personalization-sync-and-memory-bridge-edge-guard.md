---
ledger: Yin 个性化引擎 / 同步 / 个人记忆桥接 6 核心模块边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-yin-personalization-sync-and-memory-bridge-edge-guard

基线：`origin/develop` `7d81d0aeb`。未改 `ISSUE_LEDGER.md`。未标已验，待人工确认。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/yinPersonalizationEngine.js` | 未发现真实 P2。原型键 / 非字符串风格回退 `default`；存储缺失、抛错、配额写满均静默回退；rankHint 忽略 null 行、非有限值；retrieve 对损坏 state / 非数组 excludes 安全；insights 忽略 null 行与非法日期。仅导出的 `ypeSortWithOptionalRankHints` 在直接传入含 null 的数组且带 rankHints 时会抛错，但唯一上游 `ypeRetrieveMemories` 已经 schema 归一化，生产不可达，未改。已补边界测试。 |
| `src/core/yinPersonalMemoryBridge.js` | **P2 修复**：`desktopShell.yinPersonalMemory` 为抛错 getter 时，`getYinPersonalMemoryBridge` / `hasYinPersonalMemoryBridge` 及全部异步入口向上抛错（原 try/catch 只包住 IPC 调用，未包住取 bridge 属性）。改为读取属性时捕获异常并视为无 bridge。bridge 方法同步抛错、异步拒绝、畸形返回（数组 / 原始值 / null）、并发读写均已安全归一化。 |
| `src/core/ypePersonalizationSync.js` | **P2 修复 ①（在途竞态）**：旧 ingest 在途时用户关闭再重新开启同意，新 ingest（含重新开启后 2.5s 的调度 flush）因 `in_flight` 被丢弃；旧请求返回后因 epoch 变化被判 `consent_changed` 丢弃，导致重新开启后本次会话不再上传 / 拉取 Pack。**P2 修复 ②（删除竞态）**：删除 A 在途时用户再次开启并关闭（排队删除 B），B 的删除因 `deleteInFlight` 被丢弃，只能等下次冷启动 boot flush，期间云端仍保留 B 的个性化数据。修复：在途期间若发生同意变更（epoch 改变）则记下重跑标记，ingest 结束后若仍开启同意则重跑一次；并发的同代重复调用仍去重，只发 1 次 POST。删除成功结束后若排队的是另一个 profile，则立刻继续删除。另补防御：`now()` 抛错 / 返回 Invalid Date、busy probe 抛错、`getBaseUrl` 抛错不再让 flush reject（原先会造成未处理拒绝）。非 JSON / 原始值响应、非 Error 拒绝、失败删除保留 pending 均正常。 |
| `src/core/ypePersonalizationPack.js` | 未发现真实 P2。非对象 / 数组 / 非有限或 <1 的 packVersion / 空或非法时间戳 / 过期 / 禁止键 / 未知键 / JSON 注入的 `__proto__` 均拒绝；损坏缓存 JSON、抛错存储、配额写满均安全回退。小观察：`issuedAt` 晚于 `expiresAt` 的 Pack 只要未过期仍被接受，无实际危害，未改。已补边界测试。 |
| `src/core/ypePersonalizationSignals.js` | **P3 修复**：注入的 `now()` 抛错时 `buildYpePersonalizationSignals` 直接抛出（进而使 ingest reject）；改为捕获后回退当前时间。存储缺失 / 抛错、损坏 journey-log / practice-days JSON、非数组 days、非 Date 时钟均安全；信号构建只读不写。 |
| `src/core/ypeCloudPersonalizationConsent.js` | **P2 修复 ①（撤销丢删除队列）**：关闭同意时若 `setItem` 因配额失败，旧逻辑直接 `removeItem` 以保证关闭生效，但同时丢掉了 `pendingDeleteProfileId`，云端该 profile 的个性化数据永远不会被删除。修复：移除旧数据后重试写入关闭态（含删除队列）；若仍无法持久化，则在内存 WeakMap 中保留待删 profile，读取时合并返回，删除成功后清除。**P2 修复 ②（假成功）**：开启同意写入失败时仍返回 `enabled: true`；改为回读实际存储状态返回。**P3 修复 ③**：已开启时再次调用开启会铸造新 profile id，旧 id 既不保留也不排队删除（UI 勾选框不会触发，属防御）；改为保持当前 profile。**P3 修复 ④**：非法时钟使开启 / 关闭抛 `Invalid time value`；改为回退当前时间。损坏 JSON、数组、原型键、双写失败关闭（fail closed）均正常。 |

## 新增单测

- `src/core/yinPersonalizationSyncMemoryBridgeEdgeGuard.test.js`：34 例，其中 11 例在修复前失败、修复后通过。测试中的存储键一律引用导出常量，无未注册 `focus-tiger.*.v1` 字面量。

## 验证

- 新测试 + 相关既有测试（engine / bridge / sync / pack / consent / cloudSyncPresenceDeeplinkBoundaries / tipjarAdaptationArtYpeBoundaries / localStateKeyLiteralScan / localStateKeys）：Node 24 与 Node 20.20.2 均 143/143 通过。
- `npm run check:bundle-prepush`：见提交记录。
