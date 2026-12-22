---
ledger: Local AI 桌面伴侣配置、模型档位、L1 状态与推理门控 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/desktop-companion-config-profiles-status-and-workgate-edge-guard

基线：`origin/develop` `e56d66cca`。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `desktop/companion/l0Config.js` | 未发现真实 P1/P2。活动常量均由 `resolveL0ModelProfile()` 派生；`L0_LEGACY_MODEL_FILENAMES` 已冻结且不与任何档位文件名冲突；`isLowSpecDesktopMemory` 对 undefined / null / NaN / ±Infinity / 0 / -0 / 负数 / 非数字字符串 / 布尔 / 空数组按低配处理，8704 MiB 边界为含端点。小观察：传入 BigInt 不抛错（`Number(1n)` 可转换）；传入 `null` 的 env 不是本模块职责。未改。 |
| `desktop/companion/l0ModelProfiles.js` | 未发现真实 P1/P2。缺失 / 空白 / 未知 / 非字符串 env 回退默认 `gemma4-e4b`；别名大小写不敏感且去空白；`constructor` / `__proto__` / `toString` 等原型键因别名表继承值为真值对象/函数，最终查不到档位而回退默认，不会返回函数或原型对象。表本身 `Object.freeze`，但档位对象与 `urls` 数组未深冻结，`L0_MODEL_URLS` 与档位 `urls` 同引用；`normalizeDownloadUrls` 只做 map 拷贝，生产代码无写入，未构成 P2，未改。小观察：`resolveL0ModelProfile(null)` 会抛 TypeError（默认参数只对 undefined 生效），调用方均不传 null，未改。 |
| `desktop/companion/l0EmbeddingConfig.js` | 未发现真实 P1/P2。常量与活动 embedding 档位一致并重新导出解析函数；context 512 / batch 512 / shadow 超时 15s 均为正数且 batch 不超过 context。未改。 |
| `desktop/companion/l0EmbeddingProfiles.js` | 未发现真实 P1/P2。缺失 / 空白 / 未知 / 非字符串回退 `qwen3-embedding-0.6b`；别名可用；原型键回退默认；清单字段完整（sha256 64 位十六进制、minBytes ≤ expectedBytes、https GGUF URL、文件名为纯 basename）。与主模型档位同样只有浅冻结，生产无写入，未改。 |
| `desktop/companion/l1Status.js` | 未发现真实 P1/P2。重复 progress / status / ready 事件结果幂等；error 后可由 ready / unloaded 恢复；error 事件缺省或空 message 回退 `companion_error`；ready 时忽略 progress；产出快照一律把 `generateEnabled` 置 false；输入对象不被修改；NDJSON 解析拒绝原始值、数组、null 与截断 JSON。小观察：error message 为对象时 `String()` 得到 `"[object Object]"`，但 Confide 状态条只按 phase 取文案、不展示 error 文本，且子进程只发字符串 message，未改。 |
| `desktop/companion/l1LlamaWorkGate.js` | 未发现真实 P1/P2。非法 `chatWaitTimeoutMs`（NaN / 负 / 0 / Infinity / 超 2^31-1 / 字符串）回退 30s；同意图重复 acquire 排队并在 release 后获得；未知意图（含原型键名）在 acquire / run 中拒绝且不占用门；run 在同步抛错、rejected thenable、work 非函数时均释放；chat 等待超时后从队列移除，不阻塞后续 embedding；snapshot 为副本；多实例互不干扰。小观察：`createLlamaWorkGate(null)` 抛 TypeError；同一持有者在 run 内再次 acquire 会自锁（非可重入锁），`l1Child.js` 仅用两个并列的 `run()`，无嵌套，未改。 |

## 新增单测

- `desktop/companion/companionConfigProfilesStatusWorkgateEdgeGuard.test.js`（31 条）

双 Node（20.20.2 / 24）定向运行新测试 + 相关现有测试 + `localStateKeyLiteralScan.test.js`：126/126 通过。

未标已验，待人工确认。
