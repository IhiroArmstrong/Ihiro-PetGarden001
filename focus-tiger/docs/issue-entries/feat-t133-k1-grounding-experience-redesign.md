---
ledger: T133-K1 Grounding 接地练习体验与界面重塑
kind: progress
status: 跟进中
updated: 2026-12-28
---

# T133-K1 Grounding 接地练习体验与界面重塑

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `origin/develop` `26e2f7c8d`，分支 `feat/t133-k1-grounding-experience-redesign`。Armstrong 已拍板 T133 纳入首包；本刀只做练习选择层与练习步骤卡，首页右栏第 5 槽提拔由 T133-K2 另支处理。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/GroundExerciseChoiceUI.js` | 去掉系统 emoji（🪨 / 👀），换成 Quiet Space 风格的极简线条内联 SVG（`aria-hidden`）；两张卡各标出适用场景与「约 1 分钟 · 按自己的节奏」；卡片改用 `buttonStyles.js` 暖米毛玻璃次按钮 token（`SECONDARY_BTN_*`）；关闭按钮补本地化 `aria-label`；卡片按钮带组合 `aria-label`；JA 文案加 `:lang(ja)` 防词中断行；尊重 `prefers-reduced-motion`。保留 `role="dialog"`、`aria-modal="true"`、`overlayEscapeStack`、全部 testid / class（含 `ground-exercise-choice__emoji` 类名与 `ground-exercise-${route}` testid）与回调签名。 |
| `src/ui/RecoverResetPracticeUI.js` | 单步大留白卡片：柔和沉降光环 + 进度点（无倒计时数字）；保留 Next 轻点前进与原有温和自动过渡节奏；Next / Done 改用共享暖赭金主按钮 token（`PRIMARY_BTN_*`）；补 `aria-modal="true"`、对话框 `aria-label`，接入 `overlayEscapeStack`（Esc 结束练习并释放槽位一次）；`prefers-reduced-motion: reduce` 下关闭光环动画；JA 防词中断行。Look Around 最后一步结束后先展示收尾句（原逻辑最后一步直接关闭，收尾句实际到不了），再按原 2.5 秒收起。Ground 收尾仍等用户点 Done（M-32 契约不变）。 |
| `src/ui/RecoverResetPracticeUI.js`（语音） | 阿寅克制在场：只在开场与收尾各读一句，走既有 T127 `createYinSceneLineSpeech` 护栏（受「Yin speaks with you」开关控制、仅桌面语音桥、EN/JA 朗读、ZH 纯文字）；原来逐步朗读练习文案的 `maybeSpeakPracticeAnnouncement` 调用改为只在收尾兜底：收尾时若 T127 陪伴语音没有出声，回落到既有 `maybeSpeakPracticeAnnouncement`（保留 A9 `practiceEndVoiceParallelListContract` 要求的收尾语音标记）；关闭 / 隐藏时 `stop()` 只停自己发起的语音；无语音桥或抛错时静默，不影响练习。 |
| `src/locales/slices/t133-k1-grounding-redesign.json` | 新增独立三语切片：两张卡的适用场景、时长预期、开场 / 收尾语音短句（EN/JA/ZH）。 |
| `src/ui/GroundExerciseChoiceUI.test.js` | 追加 3 条断言（无 emoji + SVG、场景与时长文案、暖米 token 与对话框语义），未删改原有断言。 |
| `src/ui/t133GroundingRedesign.test.js` | 新增回归单测：SVG 卡片渲染、Escape 关闭两层、进度点与无倒计时、Next 前进、开场 / 收尾语音与关闭时停止、语音抛错或无桥时静默、暖赭金 token、reduced-motion 与 JA 断行。 |

## 按钮口径说明

选择层没有单独的「确认进入」按钮，两张选项卡本身就是入口；按任务口径「选项卡使用暖米毛玻璃」，卡片用次按钮 token。暖赭金主按钮 token 用在练习步骤卡的 Next / Done 主操作上。

## 未触碰

- `homeLayoutV2DesignFreezeSkeleton.js`、`homeOrientationSubtleHighlight.test.js`、`e2e/*`（留给 T133-K2）
- `desktop/*`、`yinLipSync*`、`src/main.js`、`en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`（生成文件，不提交）、`ISSUE_LEDGER.md`

## 验证记录

- 双 Node（v24.24.0 与 v20.20.2）定向单测：`GroundExerciseChoiceUI`、`RecoverResetPracticeUI`、`RecoverResetPracticeUI.m32-copy`、`t133GroundingRedesign`、`focusSitCircleCompassGroundPanelsEdgeGuard`、`uiOverlayPanels375Stacking`、`localDataRitualPrefPanelsEdgeGuard`、`ritualFlowAndRecoverResetV2OverlayLift`、`enUiNonReligiousCopyGuard`、`jaCopyGuards` 全部通过；`check-locale-slices` 通过（142 片）。
- 7 项仓库门禁全绿：`docs:check`、`rules:doc-check`、`queue:check`、`tasks:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`copyright:header-check`。
- 未做浏览器模拟点击；模拟通过也不等于账本人工验收通过。
