---
ledger: 最后 6 个 src/core Store（SessionIntention / awakenCheckIn / inviteOutcome / menuFavorites / stablePrefs / yinAdaptation）边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
branch: test/core-session-awaken-invite-prefs-and-adaptation-stores-edge-guard
---

# test/core-session-awaken-invite-prefs-and-adaptation-stores-edge-guard

基线：`origin/develop` `1d46bdf3f`。发现 2 个真实 P2，已在本分支最小修复并补回归单测；其余 4 个模块只补护栏单测。未改 `ISSUE_LEDGER.md`，未标已验。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/SessionIntentionStore.js` | 未发现真实 P1/P2。损坏 JSON / 非数组载荷回退为空并从新记录开始；空 / 空白意图不写存储；非有限或超范围时钟值回退 `Date.now()`；最多保留最近 5 条；配额失败不抛错，已存意图保留。小观察：非字符串意图会被 `String()` 成 `"[object Object]"`，意图文本无长度上限；生产调用方只传用户输入字符串，未改。配额失败时本次意图不保留在运行态（返回值仍是 entry），历史列表非关键路径，记观察未改。 |
| `src/core/awakenCheckInStore.js` | **真实 P2（已修）**：`recordAwakenCheckIn` 用 `Number(meta.ts) \|\| Date.now()`，`Infinity` / `-Infinity` 为真值被保留；`appendAwakenCheckIn` 也原样写入 `NaN` / `Infinity`。`JSON.stringify` 把它们写成 `null`，下次读取时 `normalizeCheckInRows` 因 `typeof ts !== 'number'` 丢弃该行，而写入返回 `true`（静默丢一条打卡）。修法：新增 `sanitizeCheckInEntryTs`，写入前把非有限或超出 Date 范围的数字 `ts` 回退为 `Date.now()`（与 `recordIntention` 同策略）；`recordAwakenCheckIn` 同步加有限性判断。损坏 JSON / 畸形行安全过滤；上限 240 条；配额失败返回 `false`。生产 UI 不传 `ts`，需异常入参才触发，定级 P2。 |
| `src/core/inviteOutcomeStore.js` | 未发现真实 P1/P2。`__proto__` / `constructor` 等 kind 被白名单拒绝，存量原型键行被过滤，不污染原型；非有限 `ts` 写入后回读校验返回 `false`，后续正常写入会覆盖掉 `ts: null` 的脏行；配额失败返回 `false` 并在会话内保留未落盘记录，之后写入成功时一并落盘；清空在配额下返回 `false`；损坏 JSON 读为空。 |
| `src/core/menuFavoritesStore.js` | 未发现真实 P1/P2。去重、trim、丢弃非字符串、上限 8 且满员不挤掉已有收藏；损坏 JSON 读为空；配额失败不抛错且已存收藏不变。小观察：配额失败时 `toggleMenuFavorite` 仍返回 `{ favorited: true, added: true }`，但唯一调用方 `secondaryMenuFavoriteHeart.js` 忽略返回值并在点击后从存储重新同步爱心状态，用户看到的是未收藏，不构成可见假成功，未改。`__proto__` 作为收藏 id 只是普通字符串，存于数组中，无原型风险。 |
| `src/core/stablePrefsStore.js` | 未发现真实 P1/P2。损坏 JSON / 非对象回退默认；非有限投票时间与 suppress 值被丢弃 / 归零；原型键被忽略；配额失败返回 `false` 并在内存保留未落盘状态（已有 pending 机制），后续写成功后落盘。 |
| `src/core/yinAdaptationStore.js` | **真实 P2（已修，Wave 10-Q 曾记入二期）**：`writeYinAdaptationState` 经 `setStorage` 写入，而 `setStorage` 吞掉配额 / 权限错误并返回 `false`，写函数却始终返回 `true`（假成功）；且没有内存兜底，下一次读取回读旧存储，配额满期间的 dismiss / ignore 连击、暂停、关闭自适应、「忘掉」等改动在本会话内立即丢失。修法：`writeYinAdaptationState` 返回 `setStorage` 的真实结果；失败时按 key 记住未落盘状态及失败时的原始存储串，`readYinAdaptationState` 在存储未被外部改动时返回该副本，写成功或外部改动（备份恢复等）时丢弃副本。返回值语义变化：内部调用方均忽略返回值。损坏 JSON / 数组回退默认；`kindState` / `suspendedRules` / `hiddenLines` 的原型键被过滤；非有限计数归零。 |

## 修前 / 修后复现对比

- `awakenCheckInStore`：修前先记一条 `ts: 1000`，再 `recordAwakenCheckIn('tired', { sessionId: 'b', phase: 'end', ts: Infinity })` 返回 `true`，存储为 `[..., {"sessionId":"b","ts":null,...}]`，规范化后只剩 1 行；修后存储中 `ts` 为当前时间，规范化后 2 行。`appendAwakenCheckIn` 传 `NaN` 同理。
- `yinAdaptationStore`：修前 `away` 已累计 2 次 dismiss，配额失败下 `writeYinAdaptationState({...})` 仍返回 `true`，第 3 次 dismiss 后读取 `consecutiveDismissed` 仍为 2、未进入暂停；修后写函数返回 `false`，第 3 次 dismiss 后本会话内 `isInviteKindAdaptationPaused('away')` 为 `true`，配额恢复后的下一次写入把保留状态落盘。

## 新增单测

- `src/core/sessionAwakenInvitePrefsAdaptationEdgeGuard.test.js`（28 条，内联 localStorage stub）
- 回归验证：同一新测试文件对基线源码运行为 22/28，通过上述 6 条回归用例失败；修复后 28/28。

## 本地验证

- Node 24 与 Node 20（`/tmp/node20`）：新增单测 + 既有相关单测（`yinAdaptationStore`、`awakenCheckInStore`、`menuFavoritesStore`、`SessionIntentionStore`、`inviteOutcomeStore`、`stablePrefsStore`、`yinAdaptationNotebook`、`intentionPresenceBridge`）共 82/82 通过。
- `npm run check:bundle-prepush`：8/8 通过。

未标已验，待人工确认。
