---
ledger: T162-K1 统一意图路由器 + 全局动作注册表 AppCommandRegistry
kind: feature
status: 待合入（绿包，未 push、未开 PR）
updated: 2026-12-31
---

# feat/t162-k1-voice-os-intent-router

基线：`origin/develop` `8d8b0e5d58e9d1d1ce1274ece78c924b5ee769d3`。T162（Samatia Local AI OS · 全局语音指令直达）三刀并行中的 K1。未标已验，待人工确认。

## 改动

- 新增 `src/core/appCommandRegistry.js`：首包 17 条命令，`safe` 12 条、`confirm-guided` 5 条；`createAppCommandRegistry()` 与默认实例 `registerExecutors` / `execute` / `getCommand` / `listCommands`。未知命令、缺执行器、执行器抛错都返回结构化结果，不裸抛。分钟参数收敛到 1–120（超过 120 截到 120 并标 `minutesClamped`，小于 1 拒绝）；语言与环境音参数走白名单。
- 新增 `src/core/voiceOsIntentRouter.js`：`route(utterance, options)` 三层分流。Tier 1 规则快路径覆盖 EN / JA / ZH 与时长（阿拉伯数字、英文数词、中文数字、全角数字、小时）；问句不走命令。Tier 2 可注入 `classifyWithLocalAi`，默认 2500ms 超时，严格校验 JSON、命令白名单、参数与置信度，失败静默进入 Tier 3。Tier 3 复用 `searchHelpCenterAskCards` + `findHelpCenterArticle` 返回温和简答，并可附 `actionCommandId` / `actionLabel`；无匹配也返回兜底文案。不读写 Thought Drop 上下文，也不主动打开 Help Center 弹窗。只引用 `src/core` 与 `src/locales`。
- 新增 `src/core/voiceOsRuntimeInstall.js`：挂载 `window.__SAMATIA_APP_COMMANDS__` 与 `window.__SAMATIA_VOICE_OS_ROUTER__`，在 window 上派发 `samatia:voice-os-event`。默认执行器只点正式入口或调用核心 idle store 的 `proxyMenuItem`；`confirm-guided` 只打开对应面板并返回真实 `targetSelector`，不点导出 / 导入 / 恢复 / 退出 / 会员按钮。缺元素返回 `{ ok: false, reason: 'target-unavailable' }`。
- `src/boot/boot-quiet-moments-and-focus-runtime.js`：`autoBoot()` 内新增 1 行 `try { installVoiceOsRuntime(); } catch { … }`，并补一行 import。`main.js`、`index.html` 未改。
- 新增定向单测 `src/core/appCommandRegistry.test.js`、`src/core/voiceOsIntentRouter.test.js`。

## 命令与选择器

| commandId | safety | 打开方式 | targetSelector |
| --- | --- | --- | --- |
| breathing.start | safe | `window.__microRitualUI.startBreath(minutes*60000)`，无分钟则 `openDurationPicker()`，再退到 `#ft-home-begin-practice` | — |
| sit.start | safe | `#ft-home-v2-skeleton-right-sit-yin`（共享 Simple Sit），有分钟时尝试点 `#simple-sit-overlay [data-seconds]` 预设 | — |
| grounding.open | safe | `#ft-home-v2-skeleton-right-grounding` / proxy `ground-exercise` | — |
| growth-journal.open | safe | `[data-testid="where-you-are-growth-portfolio-open"]`（必要时先展开 Where more），退到 proxy `journey-log` | — |
| weekly-review.open | safe | 可见的 `[data-testid="inner-mirror-weekly-open"]`，否则 Growth Portfolio 入口 | — |
| thought-drop.open | safe | `#ft-home-v2-skeleton-right-thought-drop` | — |
| quiet-circle.open | safe | `#ft-home-v2-left-quiet-circle [data-qc="open-circle"]` / proxy `focus-circle` | — |
| custom-rituals.open | safe | `#ft-home-v2-skeleton-right-question` / proxy `my-practices` | — |
| preferences.open | safe | `[data-testid="ft-home-v2-topbar-settings"]` / `openPreferencesCatalog()` | — |
| help-center.open | safe | `[data-testid="ft-home-v2-topbar-help-center"]` / proxy `help-center` | — |
| ambient-sound.open | safe | `[data-testid="ft-home-v2-topbar-sound"]`，有 trackId 时点对应曲目 | — |
| language.open | safe | 指定语言时点语言选项或 `setLocale`；否则顶栏语言按钮 | — |
| backup.local | confirm-guided | proxy `local-backup` → `#local-practice-data-panel` | `[data-testid="local-practice-data-export"]` |
| backup.icloud | confirm-guided | proxy `local-backup` → `#local-practice-data-panel` | `[data-testid="icloud-auto-backup-now"]` |
| backup.restore | confirm-guided | proxy `local-backup` → `#local-practice-data-panel` | `[data-testid="local-practice-data-import"]` |
| account.sign-out | confirm-guided | `[data-testid="ft-home-v2-topbar-sign-in"]` / proxy `account` → `#email-journey-restore-panel` | `[data-testid="email-journey-restore-sign-out"]` |
| account.membership | confirm-guided | 同上 → Account Hub | `[data-testid="account-hub-membership-manage-btn"]` |

## 已知限制

- 呼吸计时使用请求的分钟数，但微呼吸面板的分钟标签只认 1 / 3 / 5 / 10 / 20，其他分钟会显示默认标签。
- 静坐只在 Simple Sit 已渲染出对应预设 chip（1 / 3 / 5 分钟）时才套用时长；其他分钟只打开设置页并在结果里标 `durationApplied: false`。
- 默认执行器依赖首页正式入口；练习进行中或入口被隐藏时返回 `target-unavailable`，由 K2 决定提示。
- 未做浏览器实拍；DOM 入口以源码核对为准。
