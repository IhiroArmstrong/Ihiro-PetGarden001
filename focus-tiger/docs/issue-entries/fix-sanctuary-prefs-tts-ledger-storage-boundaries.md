---
ledger: Wave 11-K · Sanctuary / 稳定偏好 / 系统播报 / 维护已读 / T54 研究账本 本地存储边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/sanctuary-prefs-tts-ledger-storage-boundaries · Wave 11-K

基线：`87faf838b6a380f737643134c88e61434076db81`。只改白名单内文件；不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。

## 修复的 P1

| 文件 | 问题 | 修复 |
|---|---|---|
| `core/seasonal/seasonalWhisperGate.js` | `markSeasonalWhisperShown` 写失败（抛异常或静默不落盘）被吞，下次读取回到旧值，同一天季节短句可重复出现。 | 写后回读确认；失败时按存储对象用 WeakMap 保留未落盘「已展示」状态，存储被外部改写时丢弃。 |
| `core/systemMaint/systemMaintSeen.js` | `writeLastSeenSystemMaintId` 写失败后已读 id 丢失，同一维护通知在同会话再次入站内通知。 | 同上保留未落盘已读 id。 |
| `core/sanctuaryEntitlementGate.js` | 付款/恢复解锁写入失败后回读为未解锁；`clearSanctuaryEntitlement` 写失败后仍为已解锁。`isSanctuaryUnlocked` / `shouldStartSanctuaryLifetimeCheckout` / `confirmSanctuaryReturnQuery` 默认参数直接读 `globalThis.localStorage`，存储被禁用时抛 `SecurityError`。 | 写后回读 + 未落盘副本；默认存储改为 try/catch 安全读取。 |
| `core/sanctuaryEnsoMark.js` | `shouldShowSanctuaryEnsoMark` 默认参数直接读 `globalThis.localStorage`，禁用存储时抛 `SecurityError`。 | 默认存储安全读取。 |
| `core/sceneAnimationDispatcher.js` | `resolveSceneAnimation` 默认参数直接读 `globalThis.localStorage`（main.js 等调用方不传 storage），禁用存储时抛错打断场景动画；冷却表与每日欢迎配额写失败后回读旧值，同会话重复播放生活感/欢迎动画。 | 默认存储安全读取；冷却表与每日状态写后回读 + 未落盘副本。 |
| `core/systemTtsAnnouncements.js` | `maybeSpeakPracticeAnnouncement` 默认参数 `typeof localStorage` 在禁用存储时抛 `SecurityError`，打断仪式/完成流程。 | 默认存储安全读取。 |
| `core/systemTtsPreference.js` | `setSystemTtsAnnouncementsEnabled` 遇到静默不落盘的写入仍返回 `saved: true`，UI 以为保存成功。 | 写后回读，不一致时返回 `saved: false`。 |
| `core/stablePrefsStore.js` | `writeStablePrefsState` 失败后下次读取回到旧值，待投票标记、「不是这样」抑制、投票丢失；`clearStablePrefsState` 的 `removeItem` 失败后旧稳定偏好复活（breath/companion/practice 维度共用此存储）。 | 写/清除后回读 + 未落盘副本（含已清除态）。 |
| `core/stablePracticeConfigPrefs.js` | `onPracticeConfigSessionBegin` 只看窗口内最高票数是否 ≥3，却把**当前**签名写成稳定配置：窗口为 A,A,A 后再用 B 开始，会把只出现 1 次的 B 提升为稳定配置。 | 仅当胜出签名等于当前签名时才提升。 |
| `core/t54ResearchLedger.js` | `setT54ResearchConsent` 写失败仍返回新值，但回读是旧值：撤回同意写失败后 `hasT54ResearchConsent` 仍为 true，研究上传继续；`appendT54TimedFocusLog` 的 `startedAtMs` 超出 Date 范围时 `toISOString` 抛 `RangeError`。 | 同意写后回读 + 未落盘副本；超出范围的开始时间直接跳过。 |

## 未改（无 P0/P1）

- `core/sanctuaryBadges.js`：纯计算 + 读取有 try/catch，损坏值回落。
- `core/sessionPresenceSummary.js`：默认存储安全；影子环形日志写失败只丢诊断行，不影响产品状态。
- `core/stableBreathCompanionPrefs.js`：经 `stablePrefsStore` 读写，随其修复生效。

## 二期 / 范围外观察

- `sessionPresenceSummary.appendSessionPresenceSummary` 写失败会丢影子日志行（P2）。
- `t54ResearchLedger.appendT54TimedFocusLog` 写失败返回 null，不保留未落盘行（研究日志，P2）。
- `systemTtsPreference` 写失败不保留内存值：UI 在 `saved:false` 时会把开关拨回，保持旧值一致即可（有意不保留）。
- 范围外：`companionChannelCopyDisplay.formatCompanionChannelLine` 默认参数 `typeof localStorage` 在禁用存储时抛 `SecurityError`，会经 `maybeSpeakFocusEndAnnouncement({ elapsedSeconds })` 冒出；`companion*` 不在本刀范围。
- 范围外 UI：`SanctuaryUnlockUI` / `SanctuaryEnsoMarkChrome` 构造函数直接读 `globalThis.localStorage`；`OnboardingHintsUI` 调 `setT54ResearchConsent(globalThis.localStorage, …)`，禁用存储时同样抛错。

## 测试

- 基线相关单测 13 个文件：93/93（`public/ui` 需软链主仓素材，否则 `sanctuaryEnsoMark` 素材存在性用例 ENOENT）。
- 新增 `src/core/sanctuaryPrefsTtsLedgerBoundaries.wave11k.test.js`：19 条。
- 相关 + 调用方回归 33 个测试文件：228/228。
- `npm run docs:check`、`npm run audit:entry-signal-lint`、`npm run build`。
- 不跑全量单测 / 全量 E2E。未做浏览器模拟点击（纯存储边界逻辑，单测覆盖）。
