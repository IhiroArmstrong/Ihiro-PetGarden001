---
ledger: 藏品高清 / 茶礼 / 善意徽章 / 寅藏品与结账 / 可见性契约 6 个 core 模块边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-art-tea-tips-and-surface-contracts-edge-guard

基线：`origin/develop` `7d81d0aeb`。新增离线单测与本条目，并对 2 个模块做最小 P2 修复。未改 `ISSUE_LEDGER.md`，未改任何已有测试文件。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/artCollectionHd.js` | **P2 修复**：缓存行损坏（`blob` 不是 Blob，例如被写成普通对象 / 字符串 / TypedArray）时，`readArtHd` 原样返回该行，调用方 `URL.createObjectURL(saved.blob)` 抛 TypeError（茶礼图、藏品架高清预览）。`cacheIssuedArtHd` 也会把非 Blob 的 `response.blob()` 结果写进缓存。修复：新增 `isBlobLike`，`readArtHd` 把非 Blob 行当作缓存未命中返回 null；`cacheIssuedArtHd` 对非 Blob 返回 `{ ok: false, reason: 'empty' }`，不再写入。其余稳健：缺 grant 字段返回 `missing_grant`；fetch / resolveUrl / blob() / 配额写入失败均返回 `unavailable` 而不 reject；IndexedDB 同步抛错、blocked、open 失败不缓存失败结果；原型键 id 走 Map，读到 null。 |
| `src/core/teaGiftHd.js` | 借助 `readArtHd` 修复后不再因损坏缓存行 reject；损坏行会继续尝试有效 grant。无图元素时空操作；缺 grant 保留预览；重复应用会回收上一个 object URL。观察：并发调用之间由微任务顺序串行，实测 3 路并发最终只剩 1 个未回收 URL，无泄漏。 |
| `src/core/tipKindnessBadges.js` | 未发现真实 P2。原型键查询返回 null；normalize 丢弃非数组、未知 id、重复与原型键并保持目录顺序；NaN / 负数 / Infinity / 超大摘要被夹在 [min, max]；损坏或被阻止的练习日存储读为空；合并只增不减。观察 1：`computeTipBadgeTargetCount(null)` 抛 TypeError（默认参数只对 undefined 生效），唯一生产调用方 `planTipBadgeAward` 总是传入聚合对象，未改，单测锁定现状。观察 2：合并按「前缀 + 数量」只增，若旧记录只含目录后段 id（非前缀），合并后会被同数量的前缀替换；正常授予路径只写前缀，未改。 |
| `src/core/yinArtCollection.js` | 未发现真实 P2。损坏 JSON / 非对象 / 数组缓存读为空；缓存归一化丢弃 `__proto__` / `constructor` / `toString`、未知 id 与缺字段行，不污染原型；未登录或邮箱不匹配时不显示拥有；合并保留首次 ownedAt，换邮箱时重置；配额 / 被阻止存储的写入全部静默；监听器抛错被隔离，取消订阅幂等。观察：`formatYinArtPrice(-1)` 输出 `$-0.01`，目录价格均为正数，未改。 |
| `src/core/yinArtCollectionCheckout.js` | **P2 修复**：`ensureArtSheetHd` 在确认接口请求失败（离线 / 网络错误 / 服务端错误）时直接 reject；藏品架保存按钮 `ArtCollectionPanelUI._onSheetClick` 没有 try/catch，会停在「保存中」提示并产生未处理 rejection。修复：包 try/catch，失败时返回 false，UI 走既有 `ART_HD_FAILED` 提示。其余稳健：未知 / 原型键 artId 不开结账；畸形响应、postJson 抛错、打开链接失败均返回 `failed/unavailable`；回跳确认对 cancel / pending / 畸形 body / 请求失败均不授予拥有，并先剥离 URL 参数，重复调用第二次不再消费；登录校验对畸形响应与网络错误返回 rejected。观察：`beginYinArtCheckout` 自身无并发锁，并发调用会创建两个结账会话；唯一调用方 `YinArtCollectionPanelUI._buy` 已有 `_busy` 锁并禁用按钮，未改。 |
| `src/core/visibilityContractRegistry.js` | 未发现真实 P2。契约数组与触发路径数组均 `Object.freeze`；id 唯一；派生列表每次返回新数组，外部改动不影响注册表；按 id 查找用 `find`，原型键无命中。观察：单条契约对象本身未冻结，可被外部改字段；当前无任何生产代码写入，未改。 |

## 最小修复

- `src/core/artCollectionHd.js`：`isBlobLike` 守卫（`readArtHd` 损坏行视为未命中；`cacheIssuedArtHd` 非 Blob 视为 empty）。
- `src/core/yinArtCollectionCheckout.js`：`ensureArtSheetHd` 请求失败返回 false。

## 新增单测

- `src/core/artTeaTipsSurfaceContractsEdgeGuard.test.js`（45 条）

定向单测（新测试 + 6 模块已有相关测试 + `localStateKeyLiteralScan.test.js`）在 Node 20 与 Node 24 均全绿、0 skip。

未标已验，待人工确认。
