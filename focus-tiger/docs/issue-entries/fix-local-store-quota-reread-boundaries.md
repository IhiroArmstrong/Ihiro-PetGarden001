---
ledger: Wave 10-Q · 其余本地持久化 Store 配额失败回读覆写与损坏值边界
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/local-store-quota-reread-boundaries
---

# fix/local-store-quota-reread-boundaries · Wave 10-Q

## 范围

体检 \`focus-tiger/src/core/\` 下 12 个本地持久化模块：\`HonestyBridgeStore\`、\`focusCoinsStore\`、\`menuFavoritesStore\`、\`stablePrefsStore\`、\`yinAdaptationStore\`、\`inAppNotificationStore\`、\`inviteOutcomeStore\`、\`coPracticeGiftArtStore\`、\`coPracticeSessionJoinLedger\`、\`adaptiveNextPractice\`、\`lastHomePractice\`、\`RetentionTelemetry\`。与 49 包合集（\`pr2159-waves3B-10O-49bundles.tar\`）相对 \`87faf838\` 的 291 个改动文件交集为 0。

## 问题与修复

1. **\`inAppNotificationStore.js\`（P1）**：写入因 \`QuotaExceededError\` / \`SecurityError\` 失败后，下一次 \`_read()\` 仍从旧存储回读并覆盖内存。存储为空时新追加的通知直接消失；已有旧值时静音等改动被还原。加 \`_persistDirty\`：写失败后读取保留内存，写成功后清除。
2. **\`focusCoinsStore.js\`（P1）**：同一天内有内存缓存保护，但写失败后跨过本地午夜，\`_read()\` 因 \`dateKey\` 不同回读旧存储，未保存的寅币余额丢失（实测 15 → 10；存储原本为空时 7 → 0）。写失败后即使跨日也从内存结转，并按新日期重置当日计数，保留余额；\`reloadFromStorage()\` 仍强制回读存储（备份导入路径不变）。
3. **\`adaptiveNextPractice.js\`（P1）**：\`consumeAdaptiveNextSitMinutes()\` 取出一次性建议时长后要把 \`pendingSitMinutes\` 清空，但 \`setStorage\` 吞掉写失败，清空没有落盘，之后每次 \`FocusSession.start\` 都会再次拿到同一建议时长（实测连续两次都返回 15）。在本模块内记录「已消费但未能清盘」的 key，本会话内保持一次性；重新排队时清除该标记。
4. **\`menuFavoritesStore.js\`（P1）**：\`writeMenuFavoritesState\` 的 \`setItem\` 没有 \`try/catch\`，配额满时 \`QuotaExceededError\` 直接抛到菜单爱心点击处理函数；\`getDefaultStorage()\` 直接访问 \`localStorage\`，被禁用时 \`SecurityError\` 也会抛出。两处补 \`try/catch\`。

## 未改（记录）

- \`HonestyBridgeStore.js\`：旧存储存在且写失败时 \`shown\` 会被回读还原，但 \`hasShownToday()\` 在产品代码中已无调用方（控制器注释写明不再据此拦截同日再次出现），定级 P2，未改。
- \`RetentionTelemetry.js\`（\`RetentionFunnelStore\`）：写失败且旧存储存在时，\`first_session_complete\` 与 dayN 回访事件会重复上报；仅遥测，定级 P2，未改。存储中若是数组会被当作对象解析并重置漏斗状态，属损坏值边界，P2。
- \`coPracticeGiftArtStore.js\`、\`yinAdaptationStore.js\`：经 \`utils/Storage.js\` 的 \`setStorage\` 写入，该函数吞掉写失败，因此写函数在配额满时仍返回 \`true\`。\`Storage.js\` 属 10-O 禁改范围，定级 P2，记入二期。
- \`focusCoinsStore.js\`：\`balance\` 或 \`commitGrant\` 传入 \`Infinity\` 时余额变为 \`Infinity\`，序列化为 \`null\`；需要非正常输入才能触发，定级 P2。
- \`inviteOutcomeStore.js\`、\`coPracticeSessionJoinLedger.js\`、\`stablePrefsStore.js\`、\`lastHomePractice.js\`：写失败有兜底或会回读校验返回 \`false\`，损坏 JSON / 数组均安全回退，无 P0/P1。

## 本地验证

- 基线：14 个相关单测文件 138/138 通过（\`coPracticeGiftArtGrant.test.js\` 需读取 \`public/ui\`，轻量 worktree 临时软链主仓素材后通过；软链已删除）。
- 新增 \`src/core/localStoreQuotaBoundaries.wave10q.test.js\` 5 条。
- 未标已验。
