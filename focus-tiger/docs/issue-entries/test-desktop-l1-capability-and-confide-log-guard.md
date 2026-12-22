---
ledger: 桌面端 L1 硬件能力/状态与倾诉日志裁剪、隐私白名单审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端 L1 能力/状态与倾诉日志裁剪、渲染进程日志白名单审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `b7574853b1dc9acb37c924737d097c83c0712263`，只新增测试与本条目，不改业务代码。零 Chromium、纯离线、不联网。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `desktop/companion/l1Capability.js` | 稳健。缺失 / 非有限 / 非正内存一律按低配隐藏；8704 MiB 阈值含等于；`FORCE_OFF` 优先于 `FORCE_ON`；`FORCE_ON` 只认字符串 `'1'`。本文件只按内存判定，不含 Apple Silicon / 平台判断。 |
| `desktop/companion/l1Status.js` | 稳健。空事件、未知阶段、embedding 影子阶段、ready 后迟到的 downloading/loading、ready 期间 progress 均不改变可见状态；NDJSON 解析只接受纯对象。`unloaded` 不清 `error` 字段，但状态条文案只看 `phase`，用户不可见，不算 bug。 |
| `desktop/companion/confideTurnsJsonlPrune.js` | 稳健。非法目录、缺文件、`turns.jsonl` 为目录均 no-op；损坏行原样保留；CRLF 与缺失末尾换行会被规范化；超过 5 MiB 先删最旧行；目录只读导致写入失败时原文件不变、无临时文件残留。 |
| `desktop/companion/confideRendererTurnLogAllowlist.js` | 基本稳健，有一项待产品确认的加固观察（见下）。嵌套对象 / 数组 / 函数 / Symbol 一律丢弃；`text` / `raw` / `reply` / `prompt` / `contextualText` 五个原文键全部剔除；`__proto__` 为对象时因非原始值被丢弃，为字符串时不改变原型，均不会污染 `Object.prototype`，也不会写进日志行。 |

### 加固观察（未改代码，待 Grokie / Armstrong 决定）

- 渲染进程日志白名单对 **kind** 是白名单，对 **字段** 是黑名单（只剔除上述 5 个原文键）。因此允许的 kind 下，其它原始值字段（例如 `message`、`query`、`email`、`token`）会被原样写入本机 `turns.jsonl`。
- 现有渲染进程调用方（`ConfideToYinUI`）只发送各 builder 生成的哈希 + 元数据行，正常流程不会带原文；只有被篡改或出错的渲染进程才可能塞入额外字段。`turns.jsonl` 仅存本机且不进备份。
- 若要收紧，最小改法是把字段黑名单改为按 kind 的字段白名单（`at`、`locale`、`queryHash`、`textLength`、`reason`、`nearestId`、`nearestScore`、`nearestAskRole`、`catalogSchemaVersion`、`patternId`、`candidateVersion`、`purpose`、`hitKind`、`kbId`、`moodScore`、`moodOutranks`、`wouldRelease`、`replyUnchanged`、`protoId`、`scoreBucket`、`applied`、`wouldApply`、`mode`）。这属于行为变更，本刀不做。
- 附带小现象：`__proto__: null` 会让输出对象原型变为 `null`，但输出只被 `JSON.stringify`，无实际影响。

## 新增测试

- `desktop/companion/l1CapabilityAndStatusEdge.test.js`：内存边界、强制开关、状态聚合边界、NDJSON 解析边界。
- `desktop/companion/confideLogPruneAndAllowlistEdge.test.js`：裁剪 I/O 边界（临时目录在 `afterEach` 清理）、白名单隐私边界。

## 验证记录

- 定向单测：新增 2 文件 + 既有 5 文件，共 87/87 通过（新增 32 条）。
- `npm run check:bundle-prepush`：见交付回报。
