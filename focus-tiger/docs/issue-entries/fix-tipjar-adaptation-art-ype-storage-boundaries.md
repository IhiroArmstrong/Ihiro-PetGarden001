---
ledger: Wave 11-L 旁路 · 打赏/画集/本地适应与 YPE 存储及解析边界修复
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/tipjar-adaptation-art-ype-storage-boundaries · 打赏、画集、适应与 YPE 存储及解析边界修复

本支基于 `origin/develop` `87faf838`，在 Wave 11-L 白名单（`src/core/` 非 Confide 线最后 10 个核心存储/解析文件）内逐文件体检，定位并修复其中 9 个文件存在的明确 P1 存储访问、JSON 解析、原型链键、非有限数值/日期及云端同意关闭 fail-closed 缺陷；`tipKindnessBadges.js` 体检无 P0/P1 缺陷未改动。不改白名单外文件，不改 `ISSUE_LEDGER.md` 已有行，未 push、未开 PR、未标已验。

## 根因与改动

| 文件 | 修复的 P1 缺陷 |
|---|---|
| `src/core/tipJarGate.js` | `hasTipped` 与 `consumeTipReturnQuery` 默认参数直接读 `globalThis.localStorage` 在受限环境抛 `SecurityError`，改为 `try/catch` 安全读取；`normalizeTipStatus` 补齐数组态守卫 |
| `src/core/workEndPreference.js` | `normalizeWorkEndPreference` 使用 `Number()` 导致 `null`/`""`/`false`/`[]` 被强转为 `00:00` 有效提醒时间，改为严格要求 `typeof === 'number'` 并拒绝数组；`markWorkEndInviteShownForDate` 补齐字符串校验 |
| `src/core/yinAdaptationNotebook.js` | `buildYinAdaptationNotebookLines` 对 `opts = null` 抛错且允许 `now = Infinity` 生成非法 `NaN` 日期键，补齐 `opts` 空值与 `now` 有限正数守卫 |
| `src/core/yinAdaptationStore.js` | `forgetYinAdaptationTuning` 直接读 `localStorage` 抛 `SecurityError`；`countTiredInRecentEndCheckIns` 在 `windowSize <= 0` 或 `NaN` 时 `.slice(-0)` 误返全量记录；`normalizeYinAdaptationState` 及写入函数未阻断 `__proto__`/`constructor`/`prototype` 原型链键、数组态及非有限/负值时间戳与计数，全部补齐守卫 |
| `src/core/yinArtCollection.js` | `visibleYinArtOwnershipFromPage` 直接读 `globalThis.localStorage`/`sessionStorage` 抛 `SecurityError`，改为安全读取；`readYinArtSession`/`readYinArtCache`/`readYinArtNotice` 拒绝数组态 JSON |
| `src/core/yinArtCollectionCheckout.js` | `confirmYinArtReturnQuery` 与 `verifyYinArtSignIn` 默认参数直接读全局存储抛 `SecurityError`，改为安全读取；`saveGrantedArtHd` 补充 `.catch(() => {})` 防未捕获 Promise 拒绝 |
| `src/core/ypeCloudPersonalizationConsent.js` | 关闭云端个性化同意时若 `setItem` 抛 `QuotaExceededError` 或写后回读未生效，旧的 `enabled: true` 记录残留在存储中导致继续上报；改为写后回读校验，关闭失败时主动 `removeItem` 并对只读存储实例做 fail-closed 撤销标记，`normalize` 拒绝数组态 |
| `src/core/ypePersonalizationPack.js` | `validatePersonalizationStatePack` 对无法解析的 `expiresAt`（`Date.parse` 为 `NaN`）绕过过期校验且 `Number(true) === 1` 误放行布尔 `packVersion`，改为严格数字校验及 `issuedAt`/`expiresAt` 有限时间戳校验 |
| `src/core/ypePersonalizationSignals.js` | `buildYpePersonalizationSignals` 中 `JSON.parse(journeyRaw)` 未包裹 `try/catch`，损坏 JSON 直接抛 `SyntaxError`；拆分两键读取容错、守卫无效 `Date`，并在 `windowStartDateKey`/`shiftDateKey` 守卫非有限或 `< 1` 的 `windowDays` |
| `src/core/tipjarAdaptationArtYpeBoundaries.test.js` | 新增 10 条精准 TDD 回归单测（修前 10/10 红，修后 10/10 绿） |

> 体检无缺陷未改动（1 个）：`src/core/tipKindnessBadges.js`。

## 验证

- 相关单测（显式 38 个文件）：`node --test ...` 258/258 通过（0 失败）
- `npm run audit:entry-signal-lint` 通过
- `npm run docs:check` 通过
- `npm run build` 通过（测后已立即删除 `focus-tiger/dist`）

## 未做

- 未 push、未开 PR、未标已验。
