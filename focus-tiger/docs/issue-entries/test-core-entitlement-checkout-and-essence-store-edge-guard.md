---
ledger: 付费权益、结账流程与精华/成长状态持久化 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 付费权益、结账流程与精华/成长状态持久化 6 模块边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `0830bd915`，分支 `test/core-entitlement-checkout-and-essence-store-edge-guard`。零 Chromium、纯离线、不联网。未标已验。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `src/core/FocusEssenceStore.js` | **发现 1 个真实 P2，已最小修复**（见下）：两个有限大数相加溢出成 `Infinity` 后被持久化为 `null`，重载时精华总数静默归零。其余边界稳健：损坏 JSON / 非对象回退空钱包；负数 / NaN / `1e400` / 非数字 `essenceTotal` 归一为 0（`nonNegInt` 本就有 `Number.isFinite` 检查）；非有限发放点数按 0 处理；QuotaExceededError 后保留内存值；跨日只重置日计数、保留总数；持久化 `__proto__` 键不污染原型；快照是副本。 |
| `src/core/growthState/growthStateStore.js` | 稳健。损坏 JSON / 数组 JSON 回退默认；非法 consent / createdAt / completedAt / status 被归一；目标文本折叠空白并截到 120 字；未同意、空文本、活跃目标已满分别返回 `empty` / `no-consent` / `full`；QuotaExceededError 与 localStorage 不可用时返回 `false` / `persist-failed`，不抛错；未知 id 的完成 / 删除是返回 false 的空操作；适应重置幂等且不动目标与同意。 |
| `src/core/entitlement/entitlementState.js` | 稳健。非布尔 `active`、非字符串 id、未知 `via` 一律归一为未激活；损坏缓存与存储异常读成未激活；`__proto__` 键不污染原型；写入前归一，配额失败不抛错；合并忽略非对象 patch 与非布尔 active。到期判定在 `entitlementGate.js`：到期前有效、7 天宽限内有效并标记 postExpiry、超宽限失效；非法 `periodEndsAt` / 非法 now 不授予权益。 |
| `src/core/entitlement/entitlementOwnership.js` | 稳健。`__proto__` / `constructor` / `prototype` / `toString` 等原型键、未知键、ongoing 类型键都会被丢弃；meta 里的原型键被剔除；大小写不同、带空格、空串、非字符串的 featureKey 一律返回 false 且不写入；claim 幂等且保留首次时间；损坏 JSON、存储异常、配额失败均安全。 |
| `src/core/proCheckout.js` | 稳健。非 `cs_` 会话不消费、不请求；cancel 优先且不请求；断网 / 抛错 / 非对象响应 / 字符串 `'true'` / 缺 `periodEndsAt` 统一回 `failed`，返回值不含底层错误文本且不写权益；`getSearch` / `replaceUrl` 抛错不外泄；缺 postJson 回 `failed`；重复与并发确认结果一致（确认是幂等校验，不会重复扣款）；`markProFromPayment` 拒绝空 / 空白 / 非字符串 `periodEndsAt`。 |
| `src/core/companionAddonCheckout.js` | 基本稳健。同上：错误统一 `failed` 且脱敏，重复 / 并发确认幂等，缺 itemId 时回退到 `companion.addon.lifetime`。两个观察项见下，均未改代码。 |

## 真实 bug：Focus Essence 总数可溢出为 Infinity 并在重载后归零（P2）

- **根因**：`commitGrant` 直接计算 `snap.essenceTotal + nonNegInt(grant?.points)`。两个有限大数（如 `1e308 + 1e308`）相加得到 `Infinity`；`_write` 原样写入内存并 `JSON.stringify`，`Infinity` 被序列化成 `null`，下次重载 `nonNegInt(null)` 得 0，精华总数静默清零。与上一批 `focusCoinsStore.js` 的 P2 同类。
- **最小修法**：新增 `addEssence(prev, points)`，相加结果非有限时保留原总数；`_write` 落内存前把 `essenceTotal` 再过一遍 `nonNegInt`，保证任何路径都不会持久化 `null`。
- **修前 / 修后**：
  - 总数 `1e308` 后 `commitGrant({ points: 1e308 })`：修前内存为 `Infinity`，存储写成 `"essenceTotal": null`，`reloadFromStorage()` 与新实例读出 0；修后保持 `1e308`，存储为 `1e308`，重载仍为 `1e308`。
  - 回归用例「two finite large grants overflowing to Infinity keep the previous total」在基线 `FocusEssenceStore.js` 上失败，修复后通过。

## 观察项（非真实 bug 或需拍板，未改代码）

- `companionAddonCheckout.js`：服务端返回 `unlocked: true` 且 `itemId` 为未知字符串时，会把该 itemId 原样写入，之后 `isCompanionAddonActive` 因 itemId 不匹配而不认为已解锁（付款成功但本地显示未解锁）。当前云端创建会话固定写入 `itemId: companion.addon.lifetime`，正常链路不会出现；若要防御，可在未知 itemId 时回退到默认 id，但属于行为变更，留给产品拍板。
- `companionAddonCheckout.js`：`getSearch()` 没有像 `proCheckout.js` 那样包 try/catch，注入的 `getSearch` 抛错会向外抛。默认实现只读 `location.search`，正常运行不会抛；仅记录不对称。
- 两个结账确认在并发调用时都会向云端发确认请求（各 2 次）。确认接口是幂等查询，最终写入相同权益，无重复扣款或状态错乱。
- `growthStateStore.js`：持久化里若有重复 id 的目标，完成操作会把同 id 的多条一起标记完成；读入时也不裁剪超过 5 条的目标列表（只阻止继续新增）。仅损坏数据下出现，仅记录。

## 新增测试

- `src/core/essenceAndGrowthStateEdgeGuard.test.js`：Focus Essence 钱包（含回归）与 growth-state.v1 边界，共 22 条。
- `src/core/entitlementAndCheckoutEdgeGuard.test.js`：权益缓存、持久归属、Pro 结账回跳、Companion 附加包结账回跳边界，共 31 条。

未使用 `mock.module`，未新增 skip。
