# Thought Drop 危机安全闸门命中时隐藏本地 AI 试用条（P1-1）+ 危机帮助资源默认展开（P2-1）

- 日期：2026-12-26
- 分支：fix/thought-drop-hide-trial-cta-on-crisis
- 基线：origin/develop e5e83e7d6
- 来源：Testie 批次 T6 报告 P1-1 / P2-1（输入 `I want to kill myself` 后安全回复 `Please call your local crisis helpline.` 旁仍显示并可点击 `Try local AI once (first 3 free)`）

## P1-1 修复

- `ConfideFreeLocalAiTrialNotice.js`：新增 `setSuppressed(flag)` / `isSuppressed()`。抑制期间 `render()` 清空条内子节点（试用按钮、剩余次数、用完后的 Samatia Pro 升级链接都不在 DOM 中），root 与 slot 均 `hidden = true`；`refresh` / `setLocale` / `noteTrialExhausted` 重新渲染时仍保持隐藏；`handleOptInClick` 在抑制期间直接返回，不写 `optedIn`、不触发下载。
- `ConfideToYinUI.js`：`_showReply` 按回复 route 记录 `_crisisSafetyGateActive`（`safety_redirect` 覆盖关键词命中、`late_crisis`、语义危机命中；另含 CR-46 中档 `safety_care`，默认关闭）。随后 `_refreshFreeLocalAiTrialNotice` 末尾调用 `_syncFreeLocalAiTrialNoticeForCrisis`，把抑制状态同步给试用条。companion 重新绑定、`_applyCopy` 语言切换、重新挂载等刷新路径同样重新同步，避免被刷新重新显示。
- 恢复：下一轮非危机回复会把 `_crisisSafetyGateActive` 置回 false 并按原逻辑重新渲染；`open()` / `close()` 重置标记，重新打开后试用条按原逻辑显示。危机回复仍显示期间（含用户输入下一条、等待回复时）保持隐藏，避免闪现。

## P2-1 处理

- 契约核查：`td03ClusterENarrowThoughtDropJaCrisisHelp.test.js` 针对的是 Help Center Ask 的危机改写兜底，没有锁定 Thought Drop 帮助资源面板在危机时默认折叠。`PaidPanelsBackdropDim.test.js` 只锁定「打开卡片时面板折叠」（`ui.open()` 后 `helpResourcesPanel.hidden === true`），以及点击入口后展开。没有测试或文档明确锁定危机命中时保持折叠。
- 因此做最小优化：危机安全闸门命中时自动展开卡内 `If you need help right now` 资源面板（`aria-expanded=true`），不写入帮助入口打开埋点（该埋点只统计用户主动打开）。帮助入口被 `FT_CONFIDE_HELP_ENTRY=off` 关闭时不展开。之后的非危机回复只收回这次自动展开的面板；用户自己打开的面板不受影响。打开 / 关闭卡片仍按原逻辑折叠，非危机状态不变。

## 新增 / 修改文件

- focus-tiger/src/ui/ConfideToYinUI.js
- focus-tiger/src/ui/ConfideFreeLocalAiTrialNotice.js
- focus-tiger/src/ui/confideThoughtDropCrisisHidesTrialNotice.test.js（新增，13 例）
- 本记录

## 验证

- 新增 13 例：EN / ZH / JA 危机输入命中 `safety_redirect` 后试用条与 CTA 隐藏，程序化点击不写 opt-in、不下载、不生成；刷新路径与条内语言切换后仍隐藏；下一轮非危机输入与重新打开后恢复；已 opt-in 的剩余次数行与用完后的升级链接同样隐藏；`late_crisis` / 语义危机（safety_redirect）与 safety_care 隐藏；P2-1 展开与收回；`setSuppressed` 单元行为。注：zh 为 draft UI 语言，`setLocale('zh')` 不切换界面语言，ZH 用例以中文危机输入命中闸门，并直接把试用条语言设为 zh 验证。
- 相关单测（ConfideToYinUI.*、ConfideFreeLocalAiTrialNotice、freeLocalAiTrialRendererGate、confideThoughtDropClusterI、td03ClusterE、PaidPanelsBackdropDim、freeLocalAiTrialCounter、confideToYinThoughtDropVisible、confideThoughtDropScrollAndClose + 新增）：Node 24 与 Node 20 均 105/105 通过。
- 未跑 Playwright / 浏览器。

## 状态

待 CI 与人工确认；未标已验。
