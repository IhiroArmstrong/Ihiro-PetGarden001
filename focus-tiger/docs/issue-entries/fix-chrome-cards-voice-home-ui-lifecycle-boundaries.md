---
ledger: Wave 12-D 语音交互 Chrome / 首页三区与扇形导航 / 玻璃卡组 / 周练习热力图 / 寅画作面板 / 邮件订阅 / 数字壁纸与禅意影院卡片 运行时生命周期与交互边界
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 12-D · chrome / 首页 / 卡片 UI 生命周期与交互边界

分支 `fix/chrome-cards-voice-home-ui-lifecycle-boundaries`，基线 `87faf838`。状态「跟进中」，**未标已验**，待 Armstrong 人工验收。

## 先红后绿

新增 `src/ui/chromeCardsVoiceHomeUiLifecycleBoundaries.test.js`（9 条）：修复前 8 条失败、1 条（显式注入 storage 保持不变）通过；修复后 9/9 通过。

- 受限存储（`localStorage` / `sessionStorage` getter 抛 `SecurityError`）下构造：`NewsletterCaptureUI`、`HomeSanctuaryNavFanUI`、`HomeThreeZoneUI`、`YinArtCollectionPanelUI` 修复前均抛 `SecurityError`。
- 桌面语音桥 `start()` reject：`VoiceCommandChrome` / `VoiceInputChrome` 修复前产生 unhandled rejection，且停在 `listening`。
- `destroy()` 时桥 `snapshot()` reject：两者修复前产生 unhandled rejection。

## 本支做了什么

- `NewsletterCaptureUI.js`：默认 `globalThis.localStorage` 改为经 `readDefaultLocalStorage()` 安全读取，受限环境回落 `null`；显式传入的 storage 不变。
- `HomeSanctuaryNavFanUI.js`：构造时默认 `localStorage` 同样安全读取（含调用方传 `storage: null` 时 `??` 仍会落到默认读取的情形）。
- `HomeThreeZoneUI.js`：`_syncPreviewRows` 读取 `globalThis.localStorage` 包进 `try/catch`，受限环境按 `null` 处理。
- `YinArtCollectionPanelUI.js`：`_local()` / `_session()` 读取存储加 `try/catch`，受限环境返回 `null`。
- `VoiceCommandChrome.js` / `VoiceInputChrome.js`：`_onSpeak` 捕获 `bridge.start()` reject，转入 `error` 并显示通用错误文案；`_cancelActiveSession` 捕获 `snapshot()` / `stop()` reject，仍回到 `idle`。`VoiceCommandChrome.js:298` 的 `speakBtn.title` 基线锚点行号未漂移（改动均在其后）。

## 体检后无需修改

- `WeeklyPracticeHeatmap.js`、`glassCardDeck.js`、`DigitalWallpapersCardUI.js`、`ZenCinemaCardUI.js`：未发现明确 P0/P1，未改动。
- 白名单外观察：`main.js` 构造 `HomeSanctuaryNavFanUI` 时自行求值 `typeof localStorage !== 'undefined' ? localStorage : null`，受限存储下仍会在调用方抛 `SecurityError`；`main.js` 不在本刀白名单，未改。
- `HomeSanctuaryNavFanUI` 关闭后 180ms 内重开会被旧的隐藏定时器关掉，但该入口当前由 `HOME_SANCTUARY_NAV_ENABLED = false` 关闭，未作为 P1 修改。

## 还剩什么

- 未 push、未开 PR、未标已验。
