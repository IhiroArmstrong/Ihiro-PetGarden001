---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/taste-immersive-badges-deeplink-media-boundaries · Wave 11-T 质感层叠 / 沉浸临在 / 练习聚合边界

本支为 Wave 11-T 批量边界修复：只体检白名单 10 个已有功能文件，修复其中明确的 P1 缺陷；无明确缺陷的文件不改。不改 ISSUE_LEDGER.md 已有行。未标已验，待 Armstrong 人工确认。

基线：87faf838b6a380f737643134c88e61434076db81。

## 逐文件结论

| 文件 | 结论 |
|---|---|
| src/core/tasteLayerOverlay.js | 修复 P1：`parseWeightedPool` 权重总和可溢出为 `Infinity`（如三项各 1e308），`total <= 0` 拦不住，`pickWeighted` 中 `roll = random() * Infinity` 恒不小于 0，导致永远选中最后一项。改为总和非有限时拒绝该 overlay，回落本地冻结表。 |
| src/core/immersivePresenceSupport.js | 修复 P1：桌面壳启动（main.js）与进入 Focusing（ImmersivePresenceUI.setFocusing）可能并发调用 `probeDocumentPictureInPicture`，两次 `requestWindow` 中后一次因 PiP 已打开而失败，把已成功的探测覆盖为 `unavailable`，PiP 入口被错误隐藏。并发调用改为共享同一个进行中的探测；`resetDocumentPictureInPictureProbeState` 后，先前启动的探测结果不再回写状态。 |
| src/core/practiceAggregate.js | 修复 P1：`practiceAggregateBadgeSummary` 用 `Number(...) \|\| lifetimeMinutes`，合法的 `scoreEligibleLifetimeMinutes = 0` 被当成缺失，回落到未封顶的 lifetime。实测 lotus 存 `{lifetimeMinutes: 6000, scoreEligibleLifetimeMinutes: 0}` 时圣地徽章目标数从 3 变成 17（全部解锁）。改为仅在缺失 / 非有限时回落，0 保留。 |
| src/core/sanctuaryBadges.js | 无明确缺陷：存储读取有 try/catch，非数组与损坏记录已兜底，目录查表用 Map。未改（上述聚合缺陷的下游受害方，随 practiceAggregate 修复）。 |
| src/core/collectionsBehavioralScarcity.js | 无明确缺陷：存储异常由下游 store 兜底，目录 id 来自内部常量。未改。 |
| src/core/practiceDeepLinkApply.js | 无明确缺陷：非法 / 原型链键 start 归为 invalid，checkout 优先。未改。 |
| src/core/practiceDeepLinkParse.js | 无明确缺陷：min 仅接受纯数字且须在白名单内，NaN / Infinity / 负数 / 超大值均丢弃整条链接。未改。 |
| src/core/guidedMeditationMediaVerify.js | 无明确缺陷：配置校验、非 2xx、字节数与 SHA-256 不匹配均抛出明确错误，支持外部 AbortSignal。未改。 |
| src/core/packSignatureInspect.js | 无明确缺陷：子进程缺失时 spawnSync 不抛错，结果按未签名处理。未改。 |
| src/core/newsletter/mockNewsletterProvider.js | 无明确缺陷：默认参数调用，非法邮箱返回 invalid_email。未改。 |

## 测试

- 新增回归：`node --test src/core/wave11tTasteImmersiveBadgesDeeplink.regression.test.js`（6 条；修复前 4 条失败，修复后 6/6 通过）
- 相关单测（显式列出，含回归）：tasteLayerOverlay、tasteLayerSync、immersivePresenceSupport、sanctuaryBadges、idlePracticeBadges、practiceAggregate、practiceAggregateBatch2、practiceAggregateBatch3、collectionsBehavioralScarcity、milestoneCatalogBatch5、practiceDeepLinkApply、practiceDeepLinkParse、guidedMeditationMediaVerify、packSignatureInspect、newsletter/newsletterCaptureGate、dailyWisdom、dailyZenQuote、sceneAnimationDispatcher、companionChannelCopyDisplay、MILESTONE_CATALOG，另加 mustardSeedSeal、contemplativeArchiveSeal、tipKindnessBadges。
- `npm run audit:entry-signal-lint` · `npm run docs:check` · `npm run build`
- 不跑全量测试 / 全量 E2E。

## 未做 / 待确认

- 未做模拟点击浏览器测试；未标已验。
- 未 push、未开 PR。
