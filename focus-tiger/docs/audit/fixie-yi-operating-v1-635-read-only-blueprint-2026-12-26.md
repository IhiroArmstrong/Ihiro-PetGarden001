# 排队表 #18 · #635 Local AI Operating V1 只读代码盘点与零冲突分刀蓝图

- 盘点人：Fixie-修复乙
- 日期：2026-12-26（UTC+8）
- 代码基准：`/workspace/samatia-develop` 的 `origin/develop` = `9b1f8e4e3989e50544123b3e977bc6b2cc6797f9`（开工与收尾各核对一次，一致）
- 性质：**严格只读规划**。未改仓库、未建 worktree、未写产品代码、未出包、未 push、未开 PR。
- 前置：排队表 #18 实施须等 **#08 真机验收** 与 **Armstrong 开工令**。本文不是开工令。

---

## 1. 设计稿与治理口径

| 文档 | 与 #635 的关系 |
|---|---|
| `focus-tiger/docs/audit/ype-and-local-ai-os-audit-2026-12-25.md` §3、§6.2 | 结论：Mac 本地推理栈与安全闸门成熟，但 **#635 独立命令面与统一 Tool Registry 尚未实现**。阶段二（首包后 R1.x）才启动：统一 Tool Registry（READ / WRITE / DESTRUCTIVE + 结构化预览确认卡 + Undo Toast）+ Mac `⌘K` 克制命令面板（文字 + 语音双模态，内置 3–5 个可点选示例动作）+ 本机私密/云端增强微标 + en/zh/ja 受控槽位提取。Armstrong 2026-12-25 18:12 批准该顺序；方案 B（首包前开干 #635）被明确不推荐。 |
| `focus-tiger/docs/LOCAL_AI_OPERATING_LAYER.md` | 方向锁：Yin = 陪伴，Local AI = 理解，Auto-Operating = 执行。§4 按**入口**分域；§5 生命周期对象（Mode / Tool / Risk / Permission / Confirmation / Execution / Result / Audit / Failure）；§6 Read 可自动、可还原建议确认、外发/系统变更必须确认、Destructive 禁止自动且强确认；§9 Confide 陪伴回复永不执行 Operating Tools，禁止在 Confide 里预埋空 handler。文件自述“禁止被解读成开工令”。 |
| `focus-tiger/docs/task-briefs/task-local-ai-operating-layer-spec.md` | B0 只文档旁支；A 轨 Confide 冻结。 |
| `focus-tiger/docs/task-briefs/task-yin-voice-command-entry.md`（T10） | 已拍板**并存**：Confide 内称呼词捷径（第一刀，已实现）+ 独立入口（第二刀，未实现）。独立入口“每一句都当指令”，未命中封闭集时请用户再说，不回 Confide 存记忆；**仍是 Yin 在听，不是无脸 CLI**。第二刀若新开叠层，须先登记 `Z_INDEX`。 |
| `focus-tiger/docs/task-briefs/task-help-center-operating-commands.md`（T34） | Help Center 问卡与 T10 共用同一封闭集与安全优先顺序。 |
| `focus-tiger/docs/audit/ledgie-unified-architecture-task-queue-2026-12-26.md` 第 69–70 行 | #18 依赖 **#08 真机验收与 PO 开工令**，状态“完全未实现”。#19（zh 放量 + 三语槽位）依赖 #08、#18。 |
| `focus-tiger/docs/audit/ledgie-system-layers-epics-audit-and-plan-2026-12-26.md` 第 47 行 | 仓库没有 #635 对应实现文件，规格仍在 `LOCAL_AI_OPERATING_LAYER.md`。 |

**已锁定的护栏**

1. 实施前置：#08 真机验收通过 + Armstrong 明确开工令。
2. 产品只发 macOS Electron 宽屏桌面端；Web `/?product=1` 仅开发模拟，方案不必考虑 Web 发布；窄屏延后。
3. 无老用户，不做迁移兼容。
4. 用户体验高于人为红线；不把帮助中心当主路径，命令面板要开箱即懂、给可点选示例。
5. 模型只产出**候选** tool call；执行只能经 Registry 查找 + 权限 + 风险 + 确认之后的确定性 handler。
6. V1 不做 MCP、不做开放式 Agent、不把 Backup / Update 接进 Confide 陪伴回复。
7. 三语自然语言槽位提取属于 #19，依赖 #18，不在 V1 首刀。

**需要 Armstrong 在开工令里一并定的口径冲突（只记录，不替他拍板）**

- T10 第二刀写“独立入口仍是 Yin 倾听、不摘脸”；2026-12-25 审计写“`⌘K` 克制命令面板”。面板是否露阿寅形象，两处措辞不完全一致。
- T10 已拍板“称呼词捷径与独立入口并存”。#18 的“与 Confide 硬隔离”应理解为：**`⌘K` 面板不嵌进 Confide 卡、陪伴回复不执行 Operating、命令原文不进倾诉记忆**；不应顺手拆掉现网 T10 称呼词通道或 T34 Help Center 办理，除非 PO 另行决定。

---

## 2. Electron 快捷键与桌面运行时

| 位置 | 现状 |
|---|---|
| `focus-tiger/desktop/main.js:496` | Mac 应用菜单唯一自定义 accelerator：`Cmd+,`（Preferences）。其余为 `editMenu` / `viewMenu` / `window` 角色菜单。 |
| `focus-tiger/desktop/main.js:1030` | `globalShortcut.register('Control+Shift+Y')`：T10 按键说话（darwin）。 |
| `focus-tiger/desktop/main.js:1039` → `desktop/globalSitHotkey/` | 全局开始静坐快捷键，默认 `Command+Control+Shift+S`（`src/core/globalSitHotkeyPolicy.js:11`），**用户可改**。 |
| `src/core/globalSitHotkeyPolicy.js:95-118` `validateGlobalSitAccelerator` | 只拒绝 Control+Option（VoiceOver）与 `Control+Shift+Y`（T10 保留）。**`Command+K` 目前是合法的自定义静坐快捷键**。测试 `desktop/windowAndHotkeyEdgeGuard.test.js:220-263` 也把 `Command+K` 当普通可用组合。 |
| `src/core/productKeyboardShortcuts.js:11-16, 157` | 渲染进程捕获阶段 keydown：Space 开始/暂停；Confide 快捷键 `⌘E` / `Ctrl+E`（`CONFIDE_KEYBOARD_SHORTCUT.key = 'e'`）。在 `src/main.js:6441` 绑定。 |
| 其余渲染进程 keydown | 大量面板只处理 `Escape`；`src/core/overlayEscapeStack.js:24-49` 是 Esc 关闭栈。未发现任何处理 `k` 的监听。 |
| `desktop/companion/` L1/L2 | `l1Runtime.js` 等是本地推理运行时；`l2Persona.js` / `l2Sanitize.js` 是陪伴生成的提示与清洗。**没有命令面板、没有 Operating 意图解析器。** |

**`⌘K` 冲突结论**

- 菜单 accelerator、`globalShortcut`、渲染进程 keydown：**当前都没有占用 `⌘K` / `Ctrl+K`**。
- **潜在冲突**：用户可以把全局静坐快捷键改成 `Command+K`。若以后 `⌘K` 用 `globalShortcut` 注册，会和该用户设置抢注册；若只用窗口内 keydown，全局静坐仍会在按下 `⌘K` 时触发静坐深链。
- 建议（实施时）：`⌘K` 走**窗口内** keydown（与 `productKeyboardShortcuts.js` 同一捕获层），不新增全局 `globalShortcut`；并在 `validateGlobalSitAccelerator` 增加 `Command+K` 保留拒绝。后者要改 `globalSitHotkeyPolicy.js`，须在开工时重扫冲突。
- macOS 文本框里 `Ctrl+K` 是系统“删到行尾”。因此面板快捷键在 Mac 上只认 `metaKey && !ctrlKey`，不要把 `Ctrl+K` 一并占用。

---

## 3. Confide 与 Local AI 硬隔离边界

现网事实：

- Confide 自己的注册表 `src/core/confide/confideExecutableTools.js:51` `CONFIDE_EXECUTABLE_TOOLS`：3 个只读（`query_practice_duration` CI-00、`query_presence_trend` CI-02、`query_memory_list` CI-03）+ 1 个 `forget_memory_entry`（CI-01，`local_reversible`，`autoExecute: false`）。`isConfideHybridExecutableReadTool`（:136）限定模型混合路径只能执行 readOnly + autoExecute。
- T10 称呼词通道**在 Confide 发送链里**：`src/ui/ConfideToYinUI.js:3091-3098` 先 `classifyYinVoiceEntry`，命中 `channel === 'command'` 才进 `_runOperatingCommand`（:2873），备份落到 `downloadPracticeExport`（:2880-2882）。Help Center 同样经 `helpCenterAskSearch.js:148` `classifyHelpCenterOperatingCommand`。
- 安全优先：`yinVoiceCommandEntry.js:157` `classifyYinVoiceEntry` 与 :131 `classifyHelpCenterOperatingCommand` 都先查 `matchesSafetyRedirect`（`confideSafetyKeywords.js:402`，EN/ZH/JA 词表 :14/:35/:106）与边界意图，命中则不进指令通道。
- 安全锁：`confideSafetyGenerateLatch.js:40` `armConfideSafetyGenerateLatch` 在出现 `SAFETY_REDIRECT` 后锁到进程退出（`ConfideToYinUI.js:1828`、:2798）；`isConfideSafetyGenerateLatchActive`（:55）。另有卡片内 `_crisisSafetyGateActive`（`ConfideToYinUI.js:1830`，路由 `SAFETY_REDIRECT` / `SAFETY_CARE`，:1497-1500）。
- `forget_all` 现网**不删除**：`yinVoiceOperatingSession.js:36` `planForgetAfterListen` 固定 `wipe: false`。
- `l2Sanitize.js:775` `sanitizeCompanionL2Reply` 会把结构化/技术性倾倒（`isStructuredOrTechnicalDumpReply` :206）和控制符清掉；`l2Persona.js:63` 规定生成只做陪伴。陪伴生成输出本来就不该被当成可执行 JSON。

**Operating V1 必须守住的不变式**

1. **入口隔离**：`⌘K` 面板是独立表面，不挂进 Confide 卡，不复用 Confide 输入框。Confide 打开、或 `_crisisSafetyGateActive` 为真时，`⌘K` 不打开面板、不执行任何工具。
2. **安全优先**：面板输入先过 `matchesSafetyRedirect` / 边界意图；命中则关闭面板并把用户交给现有 Confide 安全路径，不显示“不能做”。`isConfideSafetyGenerateLatchActive(getConfideSafetyGenerateLatchState())` 为真（本进程出现过安全转介）期间，面板拒绝打开或只给安全资源指引，不执行工具。
3. **陪伴回复永不执行**：不向 `CONFIDE_EXECUTABLE_TOOLS` 增加 Operating 项，不改 Confide send 链，不在 Confide 预埋空 handler。
4. **模型输出不直接改状态**：任何模型/解析器输出只是 `{ toolId, args }` 候选；必须经 Registry 查到已登记工具、参数 schema 校验、权限判定，WRITE 经预览确认卡，DESTRUCTIVE 经高摩擦确认，才调用确定性 handler。未知 toolId、多余字段、校验失败一律拒绝并给温和提示。
5. **不进倾诉记忆**：面板里的命令原文与执行结果不写入 Confide 回合记录或 Yin 个人记忆。
6. **现网 T10 / T34 不回退**：V1 不改 `yinVoiceCommandRunner.js` 的 4 条封闭指令语义；`forget_all` 继续不删除。
7. **结果诚实**：失败、取消、超时不重试破坏性步骤，不显示“已完成”除非 handler 返回成功。

---

## 4. 可复用入口清单（均在 `9b1f8e4e3` 核对过导出名与行号）

说明：Focus 开始/暂停的完整产品路径在 `src/main.js` 的 `init()` 内部函数里，**没有导出**。Registry 不能直接 `import`，应由挂载方注入回调，复用同一条 UI 路径，避免只调 `FocusSession` 而漏掉界面状态。

### READ（只读，可自动执行，仍须在 Operating 入口内）— 26 个

| # | 入口 | 位置 | 用途 |
|---|---|---|---|
| 1 | `readGrowthStatePersisted` | `src/core/growthState/growthStateStore.js:86` | 读成长状态与目标 |
| 2 | `readGrowthStateV1` | `src/core/growthState/growthStateV1.js:139` | 统一 growth-state.v1 读模型（含 `authorizedGoals`） |
| 3 | `hasGrowthGoalsConsent` | `src/core/growthState/growthStateStore.js:124` | 目标是否已同意 |
| 4 | `growthJourneyDetailModel` | `src/core/growthJourneyDetail.js:137` | 成长旅程详情模型 |
| 5 | `PracticeDaysStore.getRecentStreakDays` | `src/core/PracticeDaysStore.js:212` | 近期连续练习天数 |
| 6 | `PracticeDaysStore.getPracticedDateKeys` | `src/core/PracticeDaysStore.js:218` | 练习日期 |
| 7 | `PracticeDaysStore.getPracticeDayEntries` | `src/core/PracticeDaysStore.js:223` | 练习日明细 |
| 8 | `readCustomRitualLibrary` | `src/core/customRitual/customRitualStore.js:49` | 自定义仪式列表 |
| 9 | `getCustomRitualById` | `src/core/customRitual/customRitualStore.js:110` | 单个仪式 |
| 10 | `getReminderPreference` | `src/core/reminderPreference.js:189` | 提醒偏好 |
| 11 | `readFocusCircleMembership` | `src/core/focusCircleMembership.js:108` | 小圈成员状态（本地） |
| 12 | `getLocale` | `src/locales/i18n.js:210` | 当前语言 |
| 13 | `readLocalePreference` | `src/locales/localePreference.js:48` | 已保存语言偏好 |
| 14 | `readYpeCompanionStyle` | `src/core/yinPersonalizationEngine.js:70` | 陪伴风格 quiet/default/warm |
| 15 | `isYinAdaptationEnabled` | `src/core/yinAdaptationStore.js:165` | 适应层开关 |
| 16 | `loadPreferredFocusDurationMinutes` | `src/core/focusDuration.js:141` | 偏好专注时长 |
| 17 | `loadPreferredFocusDurationMode` | `src/core/focusDuration.js:172` | 定时 / 开放模式 |
| 18 | `FocusSession.isPaused` | `src/core/FocusSession.js:345` | 是否暂停 |
| 19 | `FocusSession.getElapsedSeconds` | `src/core/FocusSession.js:443` | 本次已专注秒数 |
| 20 | `AmbientSoundscapeController.getPreferredTrackId` | `src/audio/AmbientSoundscapeController.js:363` | 偏好环境声 |
| 21 | `AmbientSoundscapeController.getTrackId` | `src/audio/AmbientSoundscapeController.js:646` | 当前曲目 |
| 22 | `AmbientSoundscapeController.getVolume` | `src/audio/AmbientSoundscapeController.js:650` | 音量 |
| 23 | `AmbientSoundscapeController.isAudiblePlaying` | `src/audio/AmbientSoundscapeController.js:655` | 是否在播放 |
| 24 | `getWorkEndPreference` | `src/core/workEndPreference.js:66` | 收工时间偏好 |
| 25 | `readAlwaysOnTopEnabled` | `src/core/alwaysOnTopBridge.js:22` | 窗口置顶状态 |
| 26 | `summarizeLocalPracticeSnapshot` | `src/core/practiceBackup/practiceBackupLocalIo.js:709` | 本地练习数据摘要（备份状态类只读）。该文件在待推包 `fix-practice-backup-overwrite-guard-and-malformed-store-validation` 中被改，只调用、不编辑 |

### WRITE（预览确认卡；可还原的附撤销条）— 23 个

| # | 入口 | 位置 | 备注 |
|---|---|---|---|
| 1 | `addAuthorizedGrowthGoal` | `src/core/growthState/growthStateStore.js:152` | 返回 `empty / no-consent / full / persist-failed`，提示须走温和文案 |
| 2 | `completeAuthorizedGrowthGoal` | `src/core/growthState/growthStateStore.js:191` | 可还原（撤销需恢复 active） |
| 3 | `createCustomRitual` | `src/core/customRitual/customRitualStore.js:120` | |
| 4 | `updateCustomRitual` | `src/core/customRitual/customRitualStore.js:151` | |
| 5 | `setCustomRitualSteps` | `src/core/customRitual/customRitualStore.js:201` | |
| 6 | `setReminderPreference` | `src/core/reminderPreference.js:211` | 传 null 关闭 |
| 7 | `setLocale` | `src/locales/i18n.js:172` | 与 T10 `switch_language` 同类，可撤销 |
| 8 | `writeYpeCompanionStyle` | `src/core/yinPersonalizationEngine.js:84` | 架构文档举例的可还原设置 |
| 9 | `setYinAdaptationEnabled` | `src/core/yinAdaptationStore.js:169` | |
| 10 | `savePreferredFocusDurationMinutes` | `src/core/focusDuration.js:189` | |
| 11 | `savePreferredOpenEndedFocus` | `src/core/focusDuration.js:203` | |
| 12 | `applyFocusSitAdjust` | `src/core/focusSitAdjust.js:74` | 暂停/继续的确定性调整；键盘路径 `toggleFocusSitPauseFromKeyboard`（`src/main.js:6398`）调用它并同步环境声 hold/release |
| 13 | `FocusSession.start` | `src/core/FocusSession.js:326` | 仅计时核心；完整开始路径是未导出的 `beginFocusWithMode`（`src/main.js:5900`），须注入 |
| 14 | `FocusSession.pause` | `src/core/FocusSession.js:349` | 同上，优先走注入的暂停路径 |
| 15 | `FocusSession.resume` | `src/core/FocusSession.js:383` | 同上 |
| 16 | `FocusSession.setTargetMinutes` | `src/core/FocusSession.js:255` | 会话中改时长 |
| 17 | `AmbientSoundscapeController.setTrack` | `src/audio/AmbientSoundscapeController.js:937` | 注意付费曲目权益 |
| 18 | `AmbientSoundscapeController.mute` | `src/audio/AmbientSoundscapeController.js:724` | |
| 19 | `AmbientSoundscapeController.unmute` | `src/audio/AmbientSoundscapeController.js:784` | |
| 20 | `AmbientSoundscapeController.setVolume` | `src/audio/AmbientSoundscapeController.js:1252` | |
| 21 | `writeAlwaysOnTopEnabled` | `src/core/alwaysOnTopBridge.js:37` | |
| 22 | `setWorkEndPreference` | `src/core/workEndPreference.js:85` | |
| 23 | `downloadPracticeExport` | `src/core/practiceBackup/practiceBackupLocalIo.js:887` | 外发写盘，**必须确认**；T10 备份已走这里。文件在待推备份包中被改，只调用、不编辑 |

### DESTRUCTIVE（高摩擦确认，禁止自动执行）— 5 个

| # | 入口 | 位置 | 备注 |
|---|---|---|---|
| 1 | `removeAuthorizedGrowthGoal` | `src/core/growthState/growthStateStore.js:178` | 删除目标 |
| 2 | `deleteCustomRitual` | `src/core/customRitual/customRitualStore.js:183` | 删除自定义仪式 |
| 3 | `leaveFocusCircle` | `src/core/focusCircleMembership.js:430` | 退出小圈（网络写） |
| 4 | `forgetYinAdaptationTuning` | `src/core/yinAdaptationStore.js:372` | 清除适应微调 |
| 5 | `clearAllFocusTigerUserData` | `src/core/focusTigerUserDataClear.js:37` | 清空本机数据，最高摩擦；V1 可不登记，只列为候选 |

**合计：54 个已核对入口 = READ 26 + WRITE 23 + DESTRUCTIVE 5。**

另有可复用的界面件：`src/ui/VoiceCommandUndoToast.js:52` `VoiceCommandUndoToast`（`show` :104、`hide` :123），层级用 `Z.VOICE_UNDO`（`src/ui/zIndexLayers.js:47`）。撤销条可在它之上包一层，不必新造样式。

不建议放进 Operating V1：Yin 个人记忆的 `forgetYinPersonalMemory`（`yinPersonalMemoryForget.js:75`）与 `listActiveYinMemories`（:19）属于 Companion 域，口头 Forget 留在 Confide。

---

## 5. 零冲突分刀方案

当前 `/workspace/next-batch-bundles/*.gate.json` 共 6 个待推包，涉及文件：

- `docs-align-first-pack-pricing-ssot-9999`：`docs/INFRA_SNAPSHOT.md`、`docs/REMOTE_PARAM_CANDIDATES.md`、`docs/TEST_TRACKER.md`
- `feat-ugc-focus-circle-bridge-ui`：`customRitualPlaybackController.js`、`slices/custom-ritual-circle-bridge.json`、`CustomRitualsLibraryPanelUI.js`、`customRitualCircleBridgeUi.test.js`、`customRitualCircleWitnessOffer.js`、`customRitualsLibraryIdleSurface.js`
- `fix-cold-start-late-overlay-interrupt`：`ColdStartOpeningStageUI.js`、`coldStartOpeningStageBootstrap.js`
- `fix-desktop-find-release-dmg-reject-ambiguous`：`desktop/scripts/findReleaseDmg.js`、`notarizePrepDmg.js`、`staplePrepArtifacts.js`
- `fix-growth-goal-add-limit-and-save-gentle-notice`：`GrowthJourneyDetailUI.js`、`slices/growth-goal-add-feedback.json`
- `fix-practice-backup-overwrite-guard-and-malformed-store-validation`：`practiceBackupLocalIo.js`、`practiceBackupSnapshot.js`、`practiceBackupSync.js`、`LocalPracticeDataUI.js`

下面各刀的计划文件与这 6 包 **0 重叠**。`localeSliceModules.js` 由 `npm run locale:slices` 生成且注明不提交，新增切片不会因此撞文件。开工时仍须按当时 develop 与待推包重扫一次。

### 刀 1 · 纯核心 Tool Registry + 三级权限/审计契约 + 撤销快照 schema

- 新增：`focus-tiger/src/core/operating/operatingToolRegistry.js`、`operatingPermissionGate.js`、`operatingUndoSnapshot.js`、`operatingAuditLog.js`，及各自 `*.test.js`；`docs/issue-entries/feat-operating-v1-tool-registry-core.md`。
- 不改任何现有文件。handler 以依赖注入方式接收上表入口，核心层不直接 import UI。
- 契约：每个工具声明 `id / tier(READ|WRITE|DESTRUCTIVE) / argsSchema / preview / execute / undo`；默认拒绝；模型候选只能是数据。
- 前置：#08 真机验收 + Armstrong 开工令。可与其他不碰这些新文件的线并行。
- 测试：Node 24 与 Node 20.20.2（`/tmp/node20/node-v20.20.2-linux-x64/bin/node`）定向跑新单测：未知工具拒绝、参数非法拒绝、WRITE 未确认不执行、DESTRUCTIVE 永不自动、撤销快照可还原、审计只留本机。
- 真机：无界面，不需要 Mac。

### 刀 2 · 预览确认卡 + 撤销条 + locale slice

- 新增：`focus-tiger/src/ui/OperatingPreviewCardUI.js`、`focus-tiger/src/ui/OperatingUndoBarUI.js`（可包装 `VoiceCommandUndoToast`）、`focus-tiger/src/locales/slices/operating-command-palette.json`（en/zh/ja）、对应单测、issue entry。
- 可能新增层级：若确认卡需要独立 z 层，须同时改 `src/ui/zIndexLayers.js` 与 `docs/Z_INDEX.md`（T10 Brief 要求新层先登记）。优先复用 `Z.VOICE_UNDO` / 现有面板层，避免新层。
- 文案不改基础 `en/ja/zh.json`；错误只用温和切片文案，不露 `err.message`。
- 前置：刀 1 合入。
- 测试：双 Node 定向单测，确认前不调用 execute、取消不执行、撤销只执行一次、三语键齐全。
- 真机：宽屏视觉可先在 `/?product=1` 模拟；最终 Mac 宽屏观感随刀 3 一起验。

### 刀 3 · Mac `⌘K` 命令面板挂载 + 快捷键冲突检查 + Confide 硬隔离回归

- 新增：`focus-tiger/src/ui/OperatingCommandPaletteUI.js`、`focus-tiger/src/core/operating/operatingPaletteShortcut.js`、`operatingConfideIsolation.js`、回归单测、issue entry。
- 编辑（挂载点，开工时重扫）：`focus-tiger/src/main.js`（绑定窗口内 `⌘K`，注入 `beginFocusWithMode` / `toggleFocusSitPauseFromKeyboard` 等等价回调）；如需保留键，`focus-tiger/src/core/globalSitHotkeyPolicy.js` 增加 `Command+K` 保留。
- 不改 `ConfideToYinUI.js`、`confideExecutableTools.js`、`yinVoiceCommandRunner.js`，除非隔离判定必须读取 Confide 打开状态；若必须读，优先由 `main.js` 注入只读探针，避免改 Confide 文件。
- 隔离回归：Confide 打开时 `⌘K` 不打开；安全词输入不执行并转安全路径；安全锁激活期间不执行；陪伴回复路径不调用 Operating handler；命令文本不进 Confide 记录。
- 前置：刀 1、刀 2 合入。
- 测试：双 Node 定向单测；最多一条相关 Playwright spec，`--project=chromium`，宽屏。
- **必须真机 Mac 验**：`⌘K` 与系统/菜单行为、用户自定义静坐快捷键冲突、`Control+Shift+Y` 按键说话并存、Esc 关闭栈、语音模态麦克风权限、付费本地 AI 门禁。

### 刀 4（可选，建议放到 #19）· 本地 AI 意图 → 工具候选解析

- 新增：`focus-tiger/desktop/companion/operatingIntentProposal.js` + 单测。只输出候选 `{ toolId, args }`，经刀 1 校验；不直接执行。
- 与刀 1 文件不重叠，但依赖刀 1 的 schema。三语槽位提取属排队表 #19，依赖 #18。
- 真机：本地模型推理质量必须在 Mac 上验。

**顺序**：刀 1 → 刀 2 → 刀 3；刀 4 在刀 3 之后或并入 #19。刀 1 是纯新增，和其他线并行风险最低。

---

## 6. 收尾核对

- `git rev-parse HEAD` 与 `origin/develop` 均为 `9b1f8e4e3`。
- `git status --short` 为空，主仓未被修改。
- 未创建 worktree，未出包，未 push，未开 PR。
