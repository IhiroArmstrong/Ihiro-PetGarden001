---
ledger: 桌面端 Local AI 伴侣基础设施（主进程权益门控 / 渲染端回合日志白名单 / turns.jsonl 裁剪 / GGUF SHA-256 / 模型目录 / L1 能力判定）边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端 Local AI 伴侣基础设施边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `cf91ba8b1`，修复 1 处真实边界问题，其余模块只补测试。不改 `l1Runtime.js`、`l2Persona.js`、`l2Sanitize.js`。零 Chromium、零 Vite、纯离线、不联网、不跑 `npm install`。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `desktop/companion/companionMainEntitlementGate.js` | 稳健。`ok` 只认严格 `true`（`"true"` / `1` / 装箱布尔均拒绝）；存储里加购 `active` 为 `"false"` / `"true"` / `1` 等非布尔真值不解锁；快照为 null / 原始值 / 数组拒绝；存储 JSON 里的 `__proto__` / `constructor` 键不授予权益；时钟返回 Invalid Date 时拒绝；sender 缺失、无 `executeJavaScript`、已销毁、读取 reject、`isDestroyed` 抛错一律 fail closed；并发读取结果一致。 |
| `desktop/companion/confideRendererTurnLogAllowlist.js` | 稳健。null / 原始值 / 数组 → `invalid_record`；`__proto__` / `constructor` / `toString` 等原型键作为 kind → `rejected_kind`；5 个原文键与嵌套对象 / 数组丢弃；携带对象的 `__proto__` 被当作非原始值丢弃，不污染 `Object.prototype`；不修改冻结输入，每次返回新对象。 |
| `desktop/companion/confideTurnsJsonlPrune.js` | **修复 1 处 P2**：显式传入非有限 / 非数字 `nowMs`（`NaN`、`±Infinity`、`"abc"`、`null`、对象、Invalid Date）时，所有带时间戳的已知 kind 行都会被判为过期，连刚写入的行也一起删除并重写文件（实测：`NaN` 下新写入的 `l3_generate` 行被删）。现改为：`nowMs` 是有限数字或有效 `Date` 时照用，否则回落到 `Date.now()`。其余稳健：非法目录、缺文件、日志路径是目录均 no-op；损坏行保留；超过 5 MiB 先删最旧行；二次裁剪幂等、无临时文件残留；`turns.jsonl` 是符号链接时 rename 替换链接本身，不写穿到链接目标。 |
| `desktop/companion/l0GgufSha256.js` | 稳健。空文件与跨 8 MiB 缓冲边界哈希正确；期望摘要大小写与首尾空白不敏感；缺失 / 畸形 / 非字符串期望摘要先报 `model_sha256_expected_missing`，不访问文件；缺文件报 `model_sha256_file_missing`；目录报 `EISDIR`；不匹配报 `model_sha256_mismatch`；经符号链接读取目标内容。 |
| `desktop/companion/l0ModelDir.js` | 稳健。L1 环境变量优先于 L0，均去首尾空白；空白值回落平台默认；darwin 只在平台精确为 `darwin` 且 homedir 非空时生效；依次回落 userData、desktopRoot、`./.l0-cache`；相对 userData 会被规范化拼接；只解析路径，不创建目录。 |
| `desktop/companion/l1Capability.js` | 稳健。缺失参数、0 / 负 / NaN / ±Infinity / 非数字内存一律按低配隐藏；阈值含等于；`FORCE_OFF` 优先于 `FORCE_ON`，两者只认字符串 `'1'`；`env: null` 不抛错。本文件只按内存判定，不做平台 / 架构判断。 |

## 观察（非阻塞，未改产品代码）

1. `companionMainEntitlementGate`：存储里 `periodEndsAt` 为 `2027-02-31...` 这类不存在的日期时，`Date.parse` 会滚到 `2027-03-03`，从而被视为有效 Pro。门控刻意与渲染层 `isCompanionEntitled()` 保持同一规则，若要严格校验日期应改共享的权益解析，不在本刀 6 个模块内。本地存储本就不是防篡改存储。
2. `companionMainEntitlementGate`：注入的时钟函数若返回字符串 `'2026'` 或数字，底层按 `Number()` 解析成 1970 年附近的时间，会让过期订阅看起来未过期。生产调用方 `l1Ipc.js` 不传时钟，用默认 `() => new Date()`，不可达。
3. `companionMainEntitlementGate` 快照字段若是会抛错的 getter / Proxy 会向上抛出；`executeJavaScript` 结果是结构化克隆的普通对象，不可达。
4. `confideTurnsJsonlPrune` 的生产调用方（`l1Runtime.js`）只传 `Date.now()` 或不传，所以上述 P2 目前不会在正常路径触发；修复属于防御性加固。裁剪与追加之间的读-改-写竞态此前已记录为观察项，需在 runtime 侧串行化，本刀不改。
5. `l0ModelDir`：空白的 `FT_COMPANION_L1_MODEL_DIR` 会遮蔽 `FT_COMPANION_L0_MODEL_DIR`；整个 opts 传 `null` 会抛错。此前条目已记录为非 bug，调用方都传对象。
6. `l1Capability`：整个 opts 传 `null` 会抛错；调用方都传对象。

## 新增 / 修改文件

- 修改 `desktop/companion/confideTurnsJsonlPrune.js`（非有限时钟回落 `Date.now()`）
- 新增 `desktop/companion/companionEntitlementGgufPruneCapabilityEdgeGuard.test.js`（48 例；临时目录用 `mkdtempSync` 创建并在 `finally` 删除）
- 新增本条目

既有测试文件均未改动。无 `t.skip` / `.skip`，未使用 `mock.module`。

## 验证

- 新测试 48 例；加既有相关测试与 `src/core/localStateKeyLiteralScan.test.js` 共 370 例：Node 24 与 Node 20.20.2 均 370/370 通过，0 skipped。
- 6 个模块覆盖率（行 / 分支 / 函数，Node 24）：companionMainEntitlementGate 100/100/71.43（未覆盖为存储替身空实现 `setItem` / `removeItem`）；confideRendererTurnLogAllowlist 100/100/100；confideTurnsJsonlPrune 100/100/100；l0GgufSha256 100/100/100；l0ModelDir 100/100/100；l1Capability 100/100/100。
- `npm run check:bundle-prepush`：8/8 通过。

## 状态

待 CI 与人工确认；未标已验。
