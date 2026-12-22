---
ledger: 核心业务与数据持久化 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 核心业务与数据持久化 6 模块边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `0830bd915`，分支 `test/core-backup-coins-checkout-and-metrics-edge-guard`。零 Chromium、纯离线、不联网。未标已验。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `src/core/practiceBackup/localBackupStorageRegistry.js` | 稳健。导出白名单与排除名单无重复、无交集；列表冻结；同意 / 日记 / 设备 token 等敏感键不在导出名单；`isPracticeBackupExportKey` 对非字符串、原型键、可强转对象一律返回 false。 |
| `src/core/focusCoinsStore.js` | **发现 1 个真实 P2，已最小修复**（见下）。其余边界稳健：损坏 JSON / 非对象回退空钱包；负数 / NaN / 字符串 / 小数余额归一；兑换余额不为负、ownedIds 只增不减；`equipTitle` 只接受已拥有的字符串；QuotaExceededError 后保留内存中的新钱包；跨日只重置日计数、保留余额；快照是副本。 |
| `src/core/yinArtCollectionCheckout.js` | 稳健。未知 artId 不发请求；响应缺 url / 非字符串 url / 断网 / openUrl 抛错统一回 `unavailable`，不外泄底层错误；返回参数非 `cs_` 不消费、不请求；cancel 去掉 art 参数并保留其它参数；缺 postJson、抛错、畸形 paid 记录一律 `failed` 且不写所有权、通知里不含错误文本；重复回跳确认幂等；服务端返回未知 artId 不落所有权。重复提交由 UI `_buy` 的 `_busy` 锁挡住。 |
| `src/core/growthMetricsRegistry.js` | 稳健（静态登记表，不做日期 / 时长计算）。14 条轨道 id 唯一、schema 无违规、formulaModule 文件都存在；schema 检查能逐项报出缺失 / null / 空白 / 空数组；未知 trackId 返回 undefined。 |
| `src/core/practiceAggregateConsumerRegistry.js` | 稳健（静态登记表）。id 唯一、行冻结；每个 moduleRelPath 存在且仍含声明的 codeAnchors；coverage gate 行恰为 ok + P0/P1 且覆盖全部 baseline 来源。 |
| `src/core/overlaySlotContractRegistry.js` | 稳健（静态契约表）。source / contract id 唯一；契约冻结，kind / outsideDismiss / dormantWake 均在枚举内，tier 有限，可外部关闭的契约都有 dismissRoot；首卡延后优先级无重复且都有契约；UI 文件映射只引用已知 source。 |

## 真实 bug：Focus Coins 余额可被非有限值污染并在重载后归零（P2）

- **根因**：`focusCoinsStore.js` 的 `nonNegInt` 没有 `Number.isFinite` 检查（同目录 `focusCoinsLedger.js` 的同名函数早已有这道防护）。持久化 JSON 里的 `1e309` 会被 `JSON.parse` 读成 `Infinity`，于是余额变成 `Infinity`；写回时 `JSON.stringify(Infinity)` 变成 `null`，下次重载余额归零，属于静默丢余额。`commitGrant({ points: Infinity })` 与两个有限大数相加溢出同样会把余额变成 `Infinity`。
- **最小修法**：`nonNegInt` 对非有限值返回 0；`commitGrant` 改用 `addBalance`，相加溢出时保留原余额；`_write` 落内存前再把 `balance` 过一遍 `nonNegInt`，保证任何路径都不会持久化 `null`。
- **修前 / 修后**：
  - 持久化 `{"balance": 1e309}`：修前余额 `Infinity`，再发 3 分仍是 `Infinity`，存储写成 `"balance": null`，重载后为 0；修后读出 0，发 3 分后为 3，重载仍为 3。
  - 余额 5 后 `commitGrant({ points: Infinity })`：修前 `Infinity`；修后保持 5。
  - `1e308 + 1e308`：修前 `Infinity` 并持久化为 `null`；修后保持 `1e308`。
  - `commitRedeem({ balance: '1e309' })`：修前 `Infinity`；修后为有限非负数。
- 新增 4 条回归用例在基线版本 `focusCoinsStore.js` 上全部失败，修复后通过。

## 观察项（非真实 bug，未改代码）

- `parseFocusCoinsWallet` 展开 `day` / `session` 时不归一计数器，损坏值（如 `Infinity`，持久化后变 `null`）会出现在快照里。发放逻辑 `computeFocusCoinsGrant` 已自行归一（Wave 11-Y），所以不影响发点；仅记录。
- `overlaySlotContractRegistry.js`：`soft-update` 与 `seasonal-whisper` 在 `OVERLAY_SOURCES` 中但没有契约行，看起来是有意不参与槽位仲裁。新增测试把这两个锁为已知例外。
- `growthMetricsRegistry.js` 的 `focus-coins-redeem` 轨道 `inputSources` 里 `focus-tiger.focus-coins.v1` 重复列了一次，只是登记数据重复，无运行影响。

## 新增测试

- `src/core/backupCoinsCheckoutEdgeGuard.test.js`：备份注册表、Focus Coins 钱包（含 4 条回归）、艺术藏品结账边界，共 28 条。
- `src/core/growthAggregateOverlayEdgeGuard.test.js`：成长指标、练习聚合消费者、弹层槽位契约登记表完整性，共 16 条。

未使用 `mock.module`，未新增 skip。
