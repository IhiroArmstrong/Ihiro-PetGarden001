---
ledger: 清单 #14 首包后 R1.x 第二刀：「阿寅眼中的我」透明微调卡独立模块（暂不挂载）
kind: progress
status: 待合入
updated: 2026-12-26
---

# 「阿寅眼中的我」透明微调卡独立模块（#14 R1.x 第二刀，2026-12-26，Asia/Shanghai）

分支 `feat/yin-transparency-card-module`，基线 `origin/develop` @ `b4436cb47fc6140dc0a3d65d119399b3074b06be`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 目标

把首包后 R1.x 的「阿寅眼中的我」透明微调卡做成高内聚、零冲突、随时可挂载的独立本机模块。本刀不挂载到首页、设置页或 `main.js`，首包用户可见 UI 不变。

## 改动

- 新增 `src/core/yinTransparencyModel.js`
  - `readYinTransparencyModel({ storage, sessionStorage })`：纯只读汇聚，读取过程不写任何存储。
    - `readGrowthStateV1`：授权目标是否同意及计数（只输出计数，不输出目标原文）、成长阶段、练习天数；`eligibleMinutes` 只读取自 `focus-tiger.lotus-pond.v1` 的 `scoreEligibleLifetimeMinutes`，阶段下限只读 `focus-tiger.growth-journey-stage.v1`。
    - Your Focus：直接只读 `focus-tiger.growth-journey-focus-stage.v1`，不调用会触发旧数据迁移写入的 `readGrowthJourneyFocusStage`，不读取其中的反思文本。
    - 取向：只读 `focus-tiger.cold-start-goal-choice.v1`（先本机持久值，再会话值），不调用会迁移写入的 `getColdStartGoalSessionChoice`；旧值 `focus` / `calm` 与未知值视为未选择。
    - 稳定偏好：`readStablePrefsState`（不调用会在过期时写回的 `readStableFocusMinutesDim`）。
    - 陪伴风格：`readYpeCompanionStyle`（`quiet` / `default` / `warm`）。
    - 适应偏好：只读 `focus-tiger.yin-adaptation.v1` 与 `focus-tiger.adaptive-next-practice.v1` 的结构化摘要。
  - 存储约定：参数省略时读全局存储；显式传 `null` 时视为不存在，不回退全局 `localStorage`。缺失、损坏、抛错时返回安全默认，不抛错。
  - 本机可逆微调（只写传入的本机存储，不碰云端、不上传）：
    - `setYinTransparencyCompanionStyle(storage, style)`：只接受三种风格，非法值不写入；返回之前的原始值，`restoreYinTransparencyCompanionStyle` 可精确回滚。
    - `resetYinTransparencyOrientation({ storage, sessionStorage })`：清除本机与会话中的取向，返回含原值的 token；`restoreYinTransparencyOrientation` 可恢复。
    - `resetYinTransparencyAdaptation(storage)`：清除 `yin-adaptation` / `adaptive-next-practice` / `stable-prefs` 三个键，返回快照 token；`restoreYinTransparencyAdaptation` 可恢复。
- 新增 `src/ui/YinTransparencyCardUI.js`
  - `createYinTransparencyCardUI({ container, storage, sessionStorage, locale, onChange })`，提供 `render()` / `refresh()` / `setLocale()` / `destroy()`。
  - 内嵌式卡片，暖纸毛玻璃（`rgba(255, 252, 245, 0.72)`、轻微模糊、暖色细边、深墨文字）；不用 `position: fixed`，不写 z-index。
  - 口吻遵循 C-11：温和、克制地描述这台设备记住的练习节奏与偏好，无夸张表述、无绝对隐私承诺、无旧产品名。
  - 交互：陪伴语气三档选择（`aria-pressed` 标示当前档）、清除取向、重置本机适应，并提供「撤销」恢复；无记录时显示友好空状态；EN / JA / ZH 可实时切换；`destroy()` 解绑监听并移除 DOM。
- `src/locales/slices/growth-state.json`：新增 `YIN_TRANSPARENCY_*` 三语 key，未改已有 key；未改基础三语字典与 `localeSliceModules.js`。
- 新增单测 `src/core/yinTransparencyModel.test.js`、`src/ui/YinTransparencyCardUI.test.js`。

## 避让

未触碰 `OnboardingHintsUI.js`、`main.js`、`localeSliceModules.js`、`SupportYinModalUI.js`、`companionEntitlement.js`、`ConfideToYinUI.js`、`TigerReflectionMoment.js`、`monetizationIntentFunnel.js`、`ypePersonalizationSignals.js`、`en.json` / `ja.json` / `zh.json`、`Z_INDEX.md`、`index.html`、`ISSUE_LEDGER.md`。

## 验证

定向单测、`test:smoke`、`docs:check`、`rules:doc-check`、`queue:check` 与打包门禁结果见打包回执。待 CI 与人工确认；未标已验。
