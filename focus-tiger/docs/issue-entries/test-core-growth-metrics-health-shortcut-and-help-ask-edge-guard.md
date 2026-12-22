---
ledger: 成长指标配置同步 / 注册表、健康快捷指令偏好 / URL 与帮助中心搜索 / 播报 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-growth-metrics-health-shortcut-and-help-ask-edge-guard

基线：`origin/develop` `7d81d0aeb`。修复 1 处真实 P2，并新增离线护栏单测与本条目。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/growthMetricsConfigSync.js` | **真实 P2（已修）**：旧一次预取在场景忙时把云端配置放进 `pendingConfig` 延后应用；随后更新的一次预取在场景空闲时直接应用了新配置，但没有清掉旧的 `pendingConfig`。约 500ms 后旧的 flush 定时器触发，把旧配置覆盖到新配置上。复现：忙时 A=200 延后 → 空闲时 B=240 应用 → 1.2s 后实际变为 200。B 与本地冻结表一致（确认但不写 overlay）时同样会被旧的延后配置覆盖。最小修法：新一代预取成功应用 overlay、或确认与冻结表一致时，调用 `clearPendingConfig()` 清掉旧延后配置及其 flush 定时器；新预取失败或 schema 非法时保留旧延后配置，reset 复用同一清理函数。修后同样流程 1.2s 后仍为 240 / 180。其余边界稳健：网络拒绝、非对象、未知 schema、非法 cap 静默回退本地冻结表；超时后迟到的旧响应因 generation 不匹配被丢弃；非有限 `timeoutMs` 回退默认 2500ms；reset 丢弃延后配置。 |
| `src/core/growthMetricsRegistry.js` | 未发现真实 P1/P2。`__proto__` / `constructor` 等原型键与未知 id 返回 undefined；行表与各行、数组字段均 frozen；14 行 schema 全通过、id 唯一。小观察：`listGrowthMetricSchemaViolations(null)` 会抛 TypeError，但它是 CI 校验辅助函数，生产无调用，未改。 |
| `src/core/healthShortcutLogPreference.js` | 未发现真实 P1/P2。只有精确 `'1'` 视为开启，其余脏值读为关闭；存储缺失或读写抛错时安全降级；配额失败返回 false 且保留原值，UI 据此回滚开关并提示保存失败，不报假成功。 |
| `src/core/healthShortcutUrl.js` | 未发现真实 P1/P2。非整数、越界（<1 或 >120）、NaN / Infinity 返回 null；名称与载荷均 `encodeURIComponent`，恶意 kind 字符串无法注入额外查询参数。小观察：未知 kind（如对象）会被拼进载荷文本，但唯一生产调用方固定传 `'sit'`，未改。 |
| `src/core/helpCenterAskSearch.js` | 未发现真实 P1/P2。空串 / 空白 / 非字符串返回空结果不抛；正则元字符与原型键按纯文本处理；约 2 万字符长输入在 1 秒内完成，结果 ≤3 且去重；中 / 日 / 英查询结果稳定；危机改写优先于命令与搜索。 |
| `src/core/helpCenterAskSpeak.js` | 未发现真实 P1/P2。该模块是纯文本构建，不持有播报 bridge、定时器或并发状态（实际播报与停止由 `HelpCenterUI` 负责）；原型键 / 畸形 article id 不会命中目录；safety 文案优先；translate 抛错会向上抛出，不会静默播错内容。 |

## 新增单测

- `src/core/growthMetricsHealthShortcutHelpAskEdgeGuard.test.js`（30 条，含 2 条 P2 回归）

未标已验，待人工确认。
