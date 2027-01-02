# SHARED_RESOURCES.md — 共享资源对照表

> **地位**：与 `DEV_WORKFLOW_QUALITY.md` §2.3 **高风险面**互补，不是替代。  
> - §2.3 = 已知踩过坑的具体点（事故清单）  
> - 本表 = 当前共享资源分别被谁用（开工查波及面）  
> **维护**：新增 emotion key / localStorage key / Idle 编排入口时顺手补一行（R3）。触及 overlayBusy 例外 / HUD 呼吸驱动时补 §4.1–4.2。  
> **§4 机器块**：由 `sessionUiGateContractRegistry.js` 生成；`npm run gate:doc-sync`；详见 `DOC_CODE_CONTRACT.md`。  
> **工作流**：`DEV_WORKFLOW_QUALITY.md` §8（N19 / **N25**）；布局细则：`RESPONSIVE_LAYOUT.md`。  
> **可见性 SSOT**：下列机器块 = `visibilityContractRegistry.js`（状态 × 视口 × 用户可见宿主）。人工叙事摘要见机器块下方「非显隐类」补充。

---

## 1. localStorage keys

**Electron 步骤 A（2026-08-17）**：渲染层仍用本表同一套 keys；生产 origin 是 `focus-tiger://app`，与 Safari `http://127.0.0.1:5173` **不共享**存储（换壳等于空库，属预期）。壳内不另开 native keychain。步骤 A **无托盘**，不新增壳专用存储键。

**Electron L1 companion（2026-08-20）**：`window.desktopShell.companion` 仅非低配 Electron preload 注入（`desktop:companion-allowed`）。渲染层只经 `desktopCompanionGate`（**禁止** `import` `desktop/companion`）。**无** localStorage key。Idle 宽屏同一 Confide 行；Focusing → `setFocusing(true)` 卸载。**不**进 `FEATURE_CATALOG`。L1 **无** generate IPC。

**companion child `getLlama`（2026-09-22 · #919）**：子进程内原生 `getLlama` / `loadModel` 由 `l1LlamaWorkGate` 独占。消费者只有 `l1Hold`（聊天）与 `l1EmbeddingHold`（向量），经 `l1Child` 的 `run('chat'|'embedding')` 进入。**禁止**第三条产品路径再裸调。≠ `l1SemanticShadowEmbeddingGate`（影子分类超时）。实验室 `l0Probe` / `l0Spike17Probe` 不进本闸。

**Yin Personal Memory（2026-08-25 · Slice 1a–1e）**：架构 SSOT `YIN_PERSONAL_MEMORY.md`。**无** localStorage key。Electron **userData** 见下表 `companion-l2/yin-personal-memory.json`（consent + `memories[]` + `rememberOptOuts[]`；1b Remember；1c Forget；1e CI-01；**1f** `memory_suppress` / Don't save；**不进**云端练习备份 6 key；**本地** Preferences → Backup & restore **v2** 经 `companionFiles.yinPersonalMemory` 导出/导入；**禁止** 与 `turns.jsonl` / Journey Log 混桶）。

**Yin Personalization Engine（2026-08-26 · L0/L1 · L2 Pack · V2 签发）**：编排 SSOT `YIN_PERSONALIZATION_ENGINE.md`。运行时 `src/core/yinPersonalizationEngine.js`。L1 key：`focus-tiger.ype-companion-style.v1`（quiet/default/warm；`default`＝关掉个人化）。L2 缓存 key：`focus-tiger.ype-personalization-pack.v1`。L2 逻辑身份 `ype_profile_id`（本机随机 opaque；**禁止**硬件指纹 / 备份 OTP；**禁止**写入练习备份 6 key）。Pack `companionStyle` 仍回声用户选档；V2 允许白名单 `patternInsights` 字符串（`returns_often` / `reflects_often`）；未知 Pack 键整包丢；`algorithmVersion` 只在 KV 行。关同意须丢弃本机 Pack 缓存并排队删云端该 profile 行。用户本机选档优先于过期 Pack。本刀 **不**把 insight 打进 Confide L3。

| Key | 模块 | 谁读写 / 影响场景 |
|---|---|---|

| `userData/always-on-top.json` | `alwaysOnTopPolicy` / IPC `desktop:always-on-top-*` / `AlwaysOnTopPreferenceUI` | Electron 主窗始终在最前（**默认关**）；托盘勾选与 Preferences 玻璃卡同一状态；**不进**云端 / 练习备份；Web 无此文件 |
| `userData/global-sit-hotkey.json` | `globalSitHotkeyPrefs` / IPC `desktop:global-sit-hotkey-*` / `GlobalSitHotkeyPreferenceUI` | Electron Mac 全局开坐快捷键（**默认 Command+Control+Shift+S**；禁 Control+Option / Control+Shift+Y）；**不进**云端 / 练习备份；网页无此文件；**首包发出前不得合 develop** |
| `userData/input-rhythm.json` | `inputRhythmPolicy` / IPC `desktop:input-rhythm-*` / `InputRhythmPreferenceUI` | Electron Mac 专注节奏开关（**默认关**）；无权限即 L0（**SB-21**）；**不进**云端 / 练习备份；Web 无此文件 |
| `userData/input-rhythm-features.json` | `inputRhythmPolicy` 聚合统计 | 仅切换次数 / 退格率等；**禁止**键值 / 窗口标题；可一键清；**不进**云端 |
| `userData/window-layout.json` | `windowLayoutPolicy` / IPC `desktop:window-layout-*` / `WindowLayoutPreferenceUI` | Electron 主窗适中陪伴窗上次布局（**默认普通窗**；不把全屏写成下次启动）；托盘 / Window 菜单 / Preferences 玻璃卡同一动作；**不进**云端 / 练习备份；Web 无此文件 |
| `userData/window-layout.json` | `windowLayoutPolicy` / IPC `desktop:window-layout-*` / `WindowLayoutPreferenceUI` | Electron 主窗适中陪伴窗上次布局（**默认普通窗**；不把全屏写成下次启动）；托盘 / Window 菜单 / Preferences 玻璃卡同一动作；**不进**云端 / 练习备份；Web 无此文件 |
| `userData/companion-l2/yin-personal-memory.json` | `yinPersonalMemoryPersistence` / IPC `desktop:yin-personal-memory-*` | Electron 专属 Personal Memory store（1a consent；1b Remember；1c Forget；1f `rememberOptOuts[]` + suppress）；**不进**云端 6 key；**本地** Backup & restore v2 `companionFiles`；Web 无此文件 |
| `userData/companion-l2/turns.jsonl` | `CompanionL1Runtime._appendTurnLog` · renderer `appendTurnLog` → `appendTurnLogFromRenderer`（仅 `kb_retrieval_miss` / `crisis_paraphrase_shadow`，剥原文） | Confide 调试 jsonl（**非** Personal Memory）；**不进**本地 Backup & restore v2（2026-09-19 · 见 `confide-turns-jsonl-backup-exclude.md`）；本机滚动清理（影子 7d / 生成 30d）；**不进**云端 6 key |
| `userData/companion-l2/confide-observation.jsonl` | `confideObservationTelemetry` / IPC `desktop:confide-observation-append` | Batch 0 观察本地打点（chip tap / Share `data-source` + chip 匹配；**不含**用户自由文本）；Electron jsonl + 渲染层 `focus-tiger.confide-observation.v1` localStorage 环缓；汇总 `node scripts/dump-confide-observation.js`；**不进**云端 6 key / 练习备份 |
| `focus-tiger.daily-completions.v1` | `DailyCompletionStore` | **仅保留当日**（换本地日后惰性整表重置）；Honesty / 计时 / **微仪式**共用 `sessions[]`（无 source）；`celebrated` 戳（Celebrating vs SessionComplete；Honesty / 微仪式 **不**置戳）。字段见下 §1.1。**不足以**直接画「本周 7 格」热力图。**「今日已同坐」语义 SSOT**：`hasCompletedToday()` — 全表见 `TODAY_PRACTICE_SEMANTICS_AUDIT.md` |
| `focus-tiger.focus-session-end.v1` | `FocusSessionEndStore` | 最近一次专注结束 epoch ms；DORMANT 滚动窗口起点（达标 / Rise 写入；Honesty **不**写） |
| `focus-tiger.practice-days.v1` | `PracticeDaysStore` | 近日同坐（最多 **90** 条）；条目 `{ date, totalMinutes }`（见 §1.2）；HUD `streak-meter` + Idle `#weekly-practice-heatmap`（`getLastNDays`）；计时 / Honesty / **微仪式**经 `markToday(minutes)`；无断签惩罚文案。与 DailyCompletion **分 key**。**不足以**作为莲花池终身累计（窗口会滚掉）。**QA（仅 dev 或 `FT_QA_BOOT=1` 构建）**：`?qaSeedStreak=N` 启动时覆盖为本日前 N 日（不含今天；默认每天 25 分，可用 `qaSeedMinutes`）；见 `qaPracticeSeed.js`。**生产构建剔除**（`build:verify-no-qa-boot`）。**只读消费者**：Support Modal 请茶优先（与莲花分钟并上；有练习日则不再 Tea 打头） |
| `focus-tiger.lotus-pond.v1` | `LotusPondStore` | **独立只增**终身练习分钟 `{ lifetimeMinutes }`；可见朵数 `min(earned, 15)`。计时 / Honesty / 微仪式与 `markToday` **同一钩**写入，**不**走付费 RitualFlow、**不**走未达标 Rise。**QA（仅 dev 或 `FT_QA_BOOT=1` 构建）**：`?qaLotusBlooms=N`。**生产构建剔除**。**本地** Backup & restore 文件（schema v6）含整份莲花 JSON，计入分钟一起走。**云端**练习备份 v2 含莲花（不含本机导出文件里的 `growthJourneyStageFloor` 嵌入字段）。贴图：一炷香 `/textures/lotus.png`。**可见花（2026-10-11）**：画在 Where you are `#growth-journey-lotus-row`（最多 15 朵，5+5+5 三行）；Idle `#sprite-overlay` **不再**种植。**只读消费者**：Support Modal 请茶优先（`lifetimeMinutes > 0` 则 Sanctuary 打头） |
| `focus-tiger.growth-journey-stage.v1` | `growthJourneyStage` | 共修节律**最远里程碑**兼容存储 `{ highestStage }`（V1 阶段 id ↔ `first_steps`…`long_companion`）。只升不降。本机导出时挂在莲花对象上，导入取较大值后写回此键。**不再**托住 Your Focus。**云端**练习备份 v2+ 含此键（独立字段，不嵌在莲花 JSON 里）。不进分数。 |
| `focus-tiger.growth-journey-focus-stage.v1` | `growthJourneyStage` | Your Focus `{ focusStage }`：`null` 或五阶段之一，用户可随时改。老用户一次性从 V1 显示阶段迁入；键一旦存在不再覆盖。本机导出 schema v12 与云端快照 v4 同一条数据线带走。不进分数。 |
| `focus-tiger.growth-state.v1` | `growthStateStore` / `readGrowthStateV1` | T108：**授权成长目标**（须先勾选本机保存同意）+ `derivedSuppress` 标记；**禁止**写入倾诉/日记原文。只读聚合字段见 `growthStateV1.js` 白名单。**本地**练习备份 schema v9 导出；**不上云**。 |
| `focus-tiger.milestone-glow.v1` | `MilestoneGlowStore` | 已播里程碑节点记录 `{ records: [{ id, origin?, journey_id?, rarity_basis? }] }`（legacy `played[]` 仍可读）；只增不减；占位字段暂不接 UI / 判定。**QA（仅 dev 或 `FT_QA_BOOT=1` 构建）**：带 `qaSeedStreak` 时默认清本 key（`qaKeepMilestones=1` 可保留）；亦可单独 `qaResetMilestones=1` |
| `focus-tiger.ritual-completions.v1` | `RitualCompletionStore` | 进阶 RitualFlow（Morning / Emotional Reset / Work Transition）完成记录；**不**走 MicroRitual / Focus / Journey Log / Reflection |)
| `focus-tiger.honesty-bridge.v1` | `HonestyBridgeStore` | 桥接 CTA 诊断标记（不限次出现）；场景 D·N |
| `focus-tiger.retention-funnel.v1` | `RetentionFunnelStore` | 留存漏斗占位戳：`firstOpenAt` / dayN 已打标记 / `firstSessionCompleteAt`；仅 `console.log` sink，无第三方。见 `RETENTION_FUNNEL.md` |
| `focus-tiger.confide-observation.v1` | `confideObservationTelemetry` | Confide Batch 0 观察环缓（最多 500 条）：`confide_chip_tapped` / `confide_share`（`dataSource` + `matchedChipId`；**无**用户原文）；Web/Electron 渲染层；Electron 另追加 `userData/companion-l2/confide-observation.jsonl` |
| `focus-tiger.co-practice-research-week-ledger.v1` | `coPracticeResearchWeekLedger` / `buildWeeklyPayload` | **T81** 研究共修周整数账本（按 ISO 周桶）：`confideOpened`、功能类 `route.*`；**无**倾诉原文；`confideSent` / 允许 chip 由 observation 环缓周聚合；`sitWithYin` 尚无现网键时恒 0；**不进** T54 / 练习云备份 / **本地 Backup 导出** |
| `focus-tiger.co-practice-research-consent.v1` | `coPracticeResearchConsent` | **T81** 研究共修同意（独立于 T54）：`{ granted, consentedAt, studyId (UUIDv4), consentVersion, tier2 }`；默认关；T82 用户可见入口写入。**不进**练习云备份 / **本地 Backup 导出** |
| `focus-tiger.co-practice-research-last-post.v1` | `coPracticeResearchUpload` | **T81** 上次周包序列化指纹；相同则跳过 POST。**不进**练习云备份 / **本地 Backup 导出** |
| `focus-tiger.co-practice-research-weekly-schedule.v1` | `coPracticeResearchWeeklySchedule` | **T81 S5** 本周是否已触发周上送：`{ lastPostedWeek }`；撤回同意时清除。**不进**练习云备份 / **本地 Backup 导出** |
| `focus-tiger.co-practice-research-first-sit-prompt.v1` | `coPracticeResearchFirstSitPrompt` | **T83** 首次练习后研究定位轻提示门闩：`{ showCount, lastDismissedAt, finished }`；最多 2 次、暂不 30 天。**不进** T54 / 练习云备份 / **本地 Backup 导出**。DEV 重置须清 |
| `focus-tiger.email-journey-sit-complete-prompt.v1` | `emailJourneySitCompletePrompt` | **T93 D4** 坐完一次邮箱找回轻提示：`{ dismissed }`；「先不用」永久关。**不进**练习云备份 / **本地 Backup 导出**。DEV 重置须清 |
| `focus-tiger.companion-rhythm.v1` | `CompanionRhythmStore` | **T167-K1** 人机共修纯本地节律记录（常练习时段与偏爱时长 + 当时段已关闭键）；零评分零连胜；**不进**本地 Backup 导出，DEV 重置须清 |
| `focus-tiger.dev-co-practice-research-consent-fixture.v1` | （仅测试 / DEV 夹具） | **禁止**生产默认读取；单测与实验室显式授予同意用。**豁免**：永不进 Backup 导出；仍须进 reset 白名单 |
| `focus-tiger.session-presence-ring.v1` | `sessionPresenceSummary` | **T50 Phase 0** 会话存在摘要环缓（最多 40 条）：一场计时同坐结束压 `{ companionMode, plannedMinutes, actualSeconds, leaveCount, leaveTotalSeconds, leaveLongestSeconds, pauseCount, extended, endedEarly, durationMode }`；`console.log('[SessionPresence]')`；**不**写练习账本 / Presence Signals / 备份；标签估计器零消费端 |
| `focus-tiger.t54-research-log.v1` | `t54ResearchLedger` | **T54** 计时专注研究流水（只追加）。**不**写练习日 / Journey / T50 环缓。默认不上送 |
| `focus-tiger.t54-research-consent.v1` | `t54ResearchLedger` | **T54** 研究同意：`{ granted, consentedAt, layer: "product_improve" }`。Privacy 默认关；未同意永不上送 |
| `focus-tiger.t54-research-last-post.v1` | `t54ResearchUpload` | **T54** 上次上送指纹；内容相同则跳过重复写入 |
| `focus-tiger.brand-yin-way-first-reflect.v1` | `brandYinWayFirstReflectGate` | 首次 `first_session_complete` 后 Reflect 底栏品牌句已展示（`{ shown }`）；双语仅该次 |
| `focus-tiger.intentions.v1` | `SessionIntentionStore` | Choose 意图历史；Reflection 回显。本场闩在 `main`：`onReady` 写入、`beginFocus` 空 pending **不抹**已闩意图（`resolveSessionIntentionLatch`） |
| `focus-tiger.reflections.v1` | `SessionEndFlow` | Reflection 非空答案最近 5 条（**非**趋势 SSOT）；freeText **90 天**与 presence-signals 对齐 prune；**本地** Backup & restore v2 白名单 |
| `focus-tiger.presence-signals.v1` | `presenceSignalsGate` | **陪伴观察 SSOT**：Arrival Notice / Ritual chip（`ritual_chip` + `ritualCompleted` / `ritualSessionId`）等封闭标签事件；Reflection 双写行带 `presenceSessionId` 与 `reflections.v1` bundle 关联；Confide `presence_facts` 趋势只读本 key；freeText 默认 90 天保留后剥离；**不进** Yin Memory；**本地** Backup & restore v2 白名单 |
| `focus-tiger.presence-signals-disclosure-seen.v1` | `presenceSignalsDisclosureGate` | 首次 Notice 入账披露行已展示（一生一次；非 Yin Memory Consent） |
| `focus-tiger.presence-freetext-l3-consent.v1` | `presenceFreeTextL3Consent` | Presence freeText 首次将被 L3 读取时的单独同意（`granted` / `denied` / unset）；与 Yin Memory Consent 分离 |
| `focus-tiger.companion-mode.v1` | `CompanionModePicker` / `FocusSession` | 上次 Companion 模式记忆；**本地** Backup & restore v2 白名单 |
| `focus-tiger.ype-companion-style.v1` | `yinPersonalizationEngine` | L1 陪伴档 quiet/default/warm；What Yin remembers 邻接可改；`default` 即关掉个人化；**不进**练习备份 |
| `focus-tiger.ype-cloud-personalization-consent.v1` | `ypeCloudPersonalizationConsent` | L2 第四条同意 + 本机 `ype_profile_id`；默认关；OFF 排队删云；**不进**练习备份 |
| `focus-tiger.ype-personalization-pack.v1` | `ypePersonalizationPack` | L2 云端 Pack 缓存（schema v1）；关同意须丢弃；相同 JSON 跳过重写；**不进**练习备份 |
| `focus-tiger.contemplative-inquiry-ex1.v1` | `contemplativeInquiryMemory` | T79 带着问题坐一会儿：防火墙已看过 / 全局关闭 / 回访次数。**不进**练习云备份 / 备份六键 |
| `focus-tiger.quiet-together.v1` | `quietTogetherPreference` | Quiet Together 可关（缺省=开）。只存 `{ enabled }`。会话 UUID **不**进 localStorage |
| `focus-tiger.focus-circle.v1` | `focusCircleMembership` | 本机入圈 `{ circleId, memberId, code, memberCount? }`；无账号。Privacy / My circle 开着时轮询 `status`；**禁止**用迟到的 status 覆盖更新的 leave/join；429 保持上次人数、不回落到 1 |
| `focus-tiger.focus-circle-witness-responded.v1` | `focusCircleWitness` | 本机已回应 traceId 列表（防重复 picker） |
| `focus-tiger.focus-circle-passive-share.v1` | `focusCirclePassiveShare` | was-here 被动分享开关（默认 on） |
| `focus-tiger.focus-circle-was-here-mark.v1` | `focusCircleWasHere` | 本机当日是否已 fire-and-forget mark（防重复） |
| `focus-tiger.focus-circle-identity.v1` | `focusCircleIdentity` | 本机昵称/徽标草稿（与 Worker `identity_set` 对齐） |
| `focus-tiger.focus-circle-identity-hidden.v1` | `focusCircleIdentity` | 按 `circleId` 的本机 hidden memberId 集（Hide name → 回匿名） |
| `focus-tiger.reminder-quota.v1` | `ReminderQuotaManager` | Mindful / Re-focus / stretch 共享日额度（3） |
| `focus-tiger.reminder-preference.v1` | `reminderPreference` + `ReminderPreferenceUI`（Idle 热力图簇旁）+ `InAppReminderBannerUI`（`#ui-overlay` 顶部居中）+ `InAppReminderBannerController` + **Scene A** `parrotEarVisit`（`parrotMessengerGate`） | 应用内提醒**每日**时分偏好 `{ hour, minute }` 或 `null`（**无 `enabled` 字段**——存在即开启）；面板常显 `reminder.daily_blurb`；已过时分可存 + `past_time_note`；今日已练 + `practiced_today_note`（仍可改时；`#reminder-preference-status` 为 callout 衬底，与斜体 blurb 区分）；时间旁 **→** / Enter 保存（`#reminder-preference-confirm` + hint；短暂 `Saved`）；onboarding Hint `in-app-reminder`；`evaluateInAppReminderBanner` 返回候选（boolean + `reminder.gentle_waiting`）；横幅每次 **hidden→visible** 伴随 `parrotEarVisit`（欢迎池 live hold + pending flush，结束后补播；同页约 60s 再评到期；`__inAppReminder.parrotMessengerPlayed` / `pendingParrotMessengerAfterWelcome` / `resetParrotMessenger`）；不占浏览器 Notification；「今日已完成」含 Honesty / 微仪式；忙碌（Arrival/Focusing/Celebrate/Reflection/微仪式）**已拍板 `suppress`**（隐藏不排队；**不做** defer）；`main.js` 固定 `busyPolicy: 'suppress'`（2026-07-23）；**本地** Backup & restore v2 白名单 |
| `focus-tiger.desk-start-preference.v1` | `deskStartPreference` + `DeskStartPreferenceUI` | T70 用户自设开桌锚点（`{ hour, minute }` 或空=关）；独立于 `work-end-preference`；本机 reset-only，无云 |
| `focus-tiger.desk-start-invite-day.v1` | `deskStartPreference` + `DeskStartInviteUI` | T70 开桌温和邀请每日一次去重（`{ dateKey }`）；专注/反思中让位；受 T58 暂停；本机 reset-only，无云 |
| `focus-tiger.ics-reminder-sequence.v1` | `icsReminderExport` + `ReminderPreferenceUI` | `.ics` 导出 `SEQUENCE`（`{ sequence }`）；不改提醒时分；**不进**练习云备份 / 本地 Backup 导出（reset-only）；无云 |
| `focus-tiger.hints-seen.v1` | `OnboardingHintsStore` | 分散式提示已读（含 L4 `resting`、L5 `touchFirstToast:<controlId>`）；实验室可单清 |
| `focus-tiger.hints-discovery-idle.v1` | `entrySignalDiscoveryIdlePass` | L4 冷落让位：同一赢家连续 Idle 进入计数 |
| `focus-tiger.ambient-nudge.seen.v1` | `AmbientSoundscapeUI` | Ambient 首次轻提示已读 |
| `focus-tiger.ambient-pref.v1` | `AmbientSoundscapeController` | 背景音乐开关偏好 + 上次曲目（**Idle / 冷启动**默认关 / opt-in；曲目默认 Mer-Ka-Ba；可含 `user-*`）。**开坐**（Focusing `startSittingMusic` / Breath `playTrackEphemeral`）自动播但不把 `enabled:true` 写回此 key；**本地** Backup & restore v2 白名单（不含 IndexedDB 上传 blobs） |
| `focus-tiger.awaken-check-ins.v1` | `awakenCheckInStore` / T52 觉照微打卡 | 本机 `{ sessionId, ts, label, phase }` 环缓（顺 / 乱 / 倦）；**不**上传、**不进**练习云备份；DEV 重置须清 |
| `focus-tiger.adaptive-next-practice.v1` | `adaptiveNextPractice` / T107 下一练建议 | 本机上次建议 `{ lastOfferId, lastOfferTs, lastLabel, lastMinutes }`；结束打卡后 chip 回显；**不**上传、**不进** T54 / 练习云备份；DEV 重置须清 |
| `focus-tiger.companion-channel-recent-ids.v1` | `companionChannelCopyPicker` | 四通道句包最近模板 id 环 `{ [channelId]: { [subtypeId]: { [locale]: string[] } } }`。**不进** T54 研究分享、练习云备份、本地 Backup 导出。`overlayLive` 关时开口仍走冻表，不写此键。删除全部本地数据须清 |
| `focus-tiger.session-cues.v1` | `sessionCuePreference` + `SessionCueController` + Soundscape | 开始/结束铃总开关（**默认关** · T39）；已写盘布尔值不强制改；**间隔节奏** `sessionIntervalMs`：`0`（默认）/ `180000` / `300000`（不跟总开关绑死）；**觉察卡** `focusAwarenessCardEnabled`（默认开，可单独关）；**Focusing 与 Breath practice 共用**；音量跟 Soundscape volume bar（默认 0.45）再乘 **0.5 相对增益**（瞬态磬不得按 HTMLAudio 1.0 或与音乐同一数字就当「一样响」）；资产 `/audio/cues/`；**不**走 Ambient entitlement / Sound Gate；**本地** Backup & restore v2 白名单 |
| `focus-tiger.system-tts-pref.v1` | `systemTtsPreference` + Soundscape Voice 块 + `systemTtsAnnouncements` + `guidedMeditationSpeech`（见 `audioConsumerRegistry`） | 全局系统播报开关（**默认关**）；Electron 音符面板 Voice 块（**非**独立 `#system-tts-preference`）；练习引导句、专注达标结束、引导冥想逐步语音；**不**控制 Confide / Thought Drop 朗读；**本地** Backup & restore v2 白名单 |
| `focus-tiger.yin-speaks-with-you.v1` | `yinSpeaksWithYouPreference` + Soundscape Voice 块 + `yinSceneLineSpeech`（见 `audioConsumerRegistry`） | T127「阿寅开口陪伴 / Yin speaks with you」总开关（**默认开**，PO 2026-12-27 2=A）；仅管 T127 新增互动场景（Sit with a Question、开坐定心、结束柔和起身），不动旧 `system-tts-pref.v1` 或 Confide 契约；本机 reset-only，**不进**练习备份 |
| `focus-tiger.open-ended-nudge.v1` | `openEndedNudgePreference` + `OpenEndedNudgeUI` | 开放式专注 90 分钟 / 3 小时温和提示（缺省=开）。只存 `{ enabled }`。**不进**练习备份。关了之后本机不再出这两句 |
| IndexedDB `focus-tiger.user-ambient.v1` | `UserAmbientLibrary` | 用户上传氛围乐 blobs（非 localStorage；重置须 `clearAllUserAmbientTracks`） |
| `focus-tiger.locale.v1` | `localePreference` / `i18n.setLocale` | 上次选用的 **ready** 语言；**v1.0.0** ready = `en` / `ja`；draft（含 zh）不写入；**本地** Backup & restore v2 白名单 |
| `focus-tiger.locale-greeting.v1` | `localeGreeting` / Dispatcher `LANGUAGE_CHANGED` | 切语问候同日限频：`{ dateKey, locales[] }`；ja→`bookReading`；en→`teaDrinking`（皆单程+CapCut）。**写入时机**：`playEmotion` 开播成功后 `markLocaleGreetingPlayed`（resolve 不预扣） |
| `focus-tiger.scene-anim-daily.v1` | `sceneAnimationDispatcher` | 欢迎池等同日额度：`{ dateKey, welcome }`（吹花与欢迎池同日 XOR 共用此旗）。**DEV 复测**勿手清：`window.__ftDebug.resetScenario('day1-flower-card' \| 'day1-flower-only' \| 'welcome-quota-blocks-flower')`（配方 `debugScenarioReset.js`；生产构建不挂钩子） |
| `focus-tiger.flower-welcome.v1` | `flowerWelcomeGate` | 吹花门闩：`{ lastOpenDateKey, firstBubbleDone, lastCopyKey }`（Day1 / ≥3 日久别；文案轮换记账）。与上行日旗成套；漏清日旗会像「占用是花、动画不播」 |
| `focus-tiger.presence-field-enabled.v1` | `presenceFieldStore` / `PresenceFieldSession` | 智能场开关（`'1'`=开，缺省关）。**不**进练习云备份。DEV 重置须清。≠ `presence-signals` |
| `focus-tiger.health-shortcut-log-enabled.v1` | `healthShortcutLogPreference` / `HealthShortcutLogPreferenceUI` | 结束后 Health 快捷指令钮（`'1'`=开，缺省关）。**不**进练习云备份。只写 Shortcuts，不读 Health |
| `focus-tiger.tray-today-sat-enabled.v1` | `trayTodaySatPreference` / `TrayTodaySatPreferenceUI` / 托盘 IPC | 菜单栏显示今日已坐（缺省开；`'0'`=关）。**不**进练习云备份。只读当日分钟，无连续天数 |
| `focus-tiger.idle-yin-tap-hint.v1` | `idleYinTapHintGate` | 冷启动额头发现气泡已读：`'1'` 后不再出现 |
| `focus-tiger.flower-welcome-flag.v1` | `flowerWelcomeGate` | 吹花产品路径开关（`0`/`1`）；亦可用 `?flowerWelcome=0\|1` |
| `focus-tiger.cold-start-goal-seen.v1` | `coldStartGoalGate` | 冷启动四选卡已读（`'1'`）；二次打开不再出卡；DEV 重置清 |
| `focus-tiger.cold-start-goal-options-seen.v1` | `coldStartGoalGate` | 用户已知晓的四选卡选项集合版本（number string）；`COLD_START_GOAL_OPTIONS_VERSION` bump 时用于轻横幅 gate；与 seen 分工 |
| `focus-tiger.cold-start-goal-choice.v1` | `coldStartGoalGate` / `coldStartSteppedHintsState` | 需求取向选择（D1–D5 / browse）。localStorage 持久保存，刷新或次日仍可读；同名 sessionStorage 仍镜像写入，旧的仅 session 值在读取时若 local 无有效值则迁入 local。DEV / 场景重置清；不进练习备份（reset-only） |
| `focus-tiger.cold-start-stepped-hints.v1` | `coldStartSteppedHintsState` / `coldStartSteppedHintsController` | 新用户取向逐步轻提示、坐中/跨天情境轻提示与「只是看看」首页一句话的状态：已静音 id、已见情境 id、落地进度、justLookingSeen。localStorage；DEV 重置清；不进练习备份（reset-only） |
| `focus-tiger.home-sanctuary-nav-seen.v1` | `homeSanctuaryNavGate` | 栖居总导航扇形（Home/Calendar/Collection）已首次打开（`'1'`）；控制指南针蓝脉冲 |
| `focus-tiger.collections-art-bridge-seen.v1` | `collectionsArtBridgeGate` | 阿寅的珍藏第一次结缘器物后，成功卡上的艺术品入口已展示（`'1'`）；一生一次；不进练习备份 |
| `focus-tiger.tip-jar.v1` | `tipJarGate` | Buy Yin a Tea 本地 tip 状态：`{ tipped, tipCount, lastTippedAt, email?, source?, badgeIds[], tipLog[] }`；`badgeIds` = 善意/练习徽章（付费起 3，免费练习起 1，只增不减；练习上涨可 sync）；`tipLog` = 茶室留痕；**不**解锁内容；与 Sanctuary **零耦合** |
| `focus-tiger.contextual-tea-tip.v1` | `contextualTeaTipGate` | 场景化请茶气泡：`{ lastShownLocalDay, lastShownReason, lastShownAt, dismissedCount }`；本地日一次；达标 / 里程碑触发；**不**解锁内容 |
| `focus-tiger.monetization-funnel.v1` | `MonetizationFunnelStore` | 付费意愿漏斗：`{ counts, events[] }`（事件含可选 `layout=tea-first\|sanctuary-first`）；Support→CTA→Checkout→完成；本地 + 可选 Privacy opt-in 回传。**不**在练习备份 6 key 内。见 `MONETIZATION_INTENT_FUNNEL.md` |
| `focus-tiger.monetization-funnel-opt-in.v1` | `monetizationFunnelOptIn` | 意愿漏斗 opt-in：`{ enabled, consentedAt, clientId, lastUpload* }`；默认关 |
| `focus-tiger.newsletter-capture.v1` | `newsletter/newsletterCaptureGate` | Stay in touch 可选邮件留资标记：`{ submitted }`；**不**存邮箱明文；**不**挂钩 entitlement / tip / sanctuary；提交后菜单确认文案为 **We'll keep in touch**（**You're subscribed** 留给已解锁进阶仪式）。情境软提示 Phase 2。Cloud 配好时走 Worker `NEWSLETTER_KV` + Resend 欢迎信 / 退订；Worker **须成功发出欢迎信**才写 `submitted`（502 不写）。无 Cloud 或 `?newsletterMock=1` 仍 mock。见 `NEWSLETTER_CAPTURE.md` |
| `focus-tiger.sanctuary-entitlement.v1` | `sanctuaryEntitlementGate` | Yin's Sanctuary Lifetime：`{ unlocked, unlockedVia, unlockedAt, itemId, badgeIds[] }`；`badgeIds` = 尊贵徽章（Lifetime **或** Membership 付费起 3，最多 17，只增不减；订阅授章**不**把 `unlocked` 标真）；**不得**读 tip-jar 状态；**也**作统一 entitlement gate 的 lifetime 只读信号（`resolveLifetimeActive`）。**#2634 起 Sanctuary Lifetime 直接包含本机 Local AI**：`isCompanionEntitled()` 与 Electron 主进程门闩读取本 key 的解锁信号；原 $29.99 Lifetime AI 加购 SKU `companion.addon.lifetime` 缓存仍被认可，但 Support 第五卡已下架；该 SKU **禁止**进 `FEATURE_CATALOG` |
| `focus-tiger.entitlement-cache.v1` | `entitlement/entitlementState` + `membershipCheckout` + `proCheckout` | 统一付费门禁本地缓存：`{ lifetime, subscription }`（含 `periodEndsAt` / `lastVerifiedAt` / `planId`）；Membership / **Pro** 成功页 / verify 写入 `subscription`；可用性优先，非防盗；宽限 7 天 |
| `focus-tiger.companion-entitlement.v1` | `companionEntitlement` + `companionAddonCheckout` | Lifetime **AI Companion Add-on** 本地缓存：`{ active, itemId, unlockedAt, via }`；**禁止**进 `FEATURE_CATALOG` / `isEntitled`；与 Pro 订阅（`planId=focus-tiger-pro`）**或** Sanctuary Lifetime（#2634 起，见上一行）**或**关系解锁桌面生成 |
| `focus-tiger.entitlement-ownership.v1` | `entitlement/entitlementOwnership` | persistent「已拥有」标记（仪式历史/纪念物等）；只增不减；订阅到期不收回 |
| `focus-tiger.entitlement-mock.v1` | `entitlement/mockEntitlementProvider` | mock provider 场景：`{ scenario, periodEndsAt, failFetch }`；亦可用 `?entitlementMock=`；**不**接 Stripe |
| `focus-tiger.membership-device.v1` | `membershipDeviceCredential` + Membership confirm/OTP verify | `{ email, deviceToken }`；cloud provider 轮询与 Billing Portal Manage；TTL 由 Worker KV 约束 |
| `focus-tiger.scene-anim-cooldown.v1` | `sceneAnimationDispatcher` | 生命感冷却：`{ late_night, curiosity, … }` 时间戳 |
| `focus-tiger.five-moments-compass-seen.v1` | `fiveMomentsCompassGate` / `FiveMomentsCompassUI` | Compass 首卡 / 指南已读（`'1'`）；⋯ /「?」打开亦 mark；DEV 重置清 |
| `focus-tiger.wellness-disclaimer-seen.v1` | `wellnessDisclaimerGate` / `OnboardingHintsUI` | Wellness 非诊疗已读（`'1'`）；点「?」打开简介 / Sit / QA Got it 亦 mark；默认**不**自动出首卡；`?wellnessFirst=1` 强制 QA 卡；DEV 重置清 |
| `focus-tiger.confide-consent.v1` | `confideConsent` / `ConfideToYinUI` | Chat with Yin 首次强制勾选（item1 / item2 / 满 18 岁、`consentVersion`、`textHash`、locale）。**不进**练习备份导出；DEV 重置清；日语入口仍隐藏但守卫与文案齐全 |
| `focus-tiger.growth-journal.v1` | `growthJournalStore` / `ConfideToYinUI` | T106 本机成长日记原文 `{ entries: { at, source, text }[] }`。**不进**练习备份导出 / 云快照；**禁止**进生成路径；危机场次不写；DEV 重置清 |
| `focus-tiger.growth-journal-consent.v1` | `growthJournalStore` / `ConfideToYinUI` | T106 Keep / Not now：`{ status: unset\|granted\|declined, at? }`。**不进**练习备份；DEV 重置清 |
| `focus-tiger.inner-mirror.v1` | `innerMirrorStore` / `ConfideToYinUI` | T109 Inner Mirror 点过「留下」的非危机原文 `{ entries, themeMarks, changeMoments }`。周回看只读规则键次数；**不进**练习备份 / 研究共修 / 云快照；危机不写；忘掉真删六处；挂载开关默认关；DEV 重置清 |
| `focus-tiger.home-layout-v2.v1` | `homeLayoutV2` / `HomeThreeZoneUI` | 首页 v2：**默认开**（PO 2026-12-12）。`'0'`=持久关旧版 v1；`'1'`=显式开。`?homeLayout=off` / `v1` 当次关。**不进**练习备份 / 云快照；DEV 重置清 |
| `focus-tiger.moment-whispers-seen.v1` | `momentWhispersGate` / `MomentWhisperUI` | Moment Whisper 各键已见 `{ arrive?, focus?, recover?, transition?, reflect? }`；一生一次；Transition 暂不 play |
| `focus-tiger.practice-paper-hidden.v1` | `practicePaperFacts` / `GrowthJourneyDetailUI` | 练习观察纸隐藏逃生舱。缺省=显示。值 `'1'`=隐藏。只影响成长旅程详情下半部（节奏句 + Sit & Breath 卡 + 免责）。**不进**练习备份。读写须 `try/catch`；读失败按显示。 |
| `focus-tiger.journey-log.v1` | `journeyLogGate` / `JourneyLogUI` / `journeyPracticeMemory` | Journey Log 本地 `{ entries: { at, minutes, arrive, reflect, insightSpark? }[], memories?: { kind, id, at, dateKey? }[], sourcesSeen?: string[] }`（Tea Log 模式；上限约 30；**非** HealthKit；与 tip-jar / Sanctuary / `practiceBadgeAward` **零耦合**）。`entries` 写入：正式 Focus Rise 后 Reflection 关闭，**或** Breath practice 完成且 Reflection 关闭（chip 分钟、`arrive: false`）。Honesty / RitualFlow **不**写 entry。`memories` / `sourcesSeen`（Yin Evolution P0）：baseline 练习完成后 `syncJourneyPracticeMemories` 静默追加见证记忆与来源 variety；打开 Journey 时 `reconcileJourneyPracticeMemoriesFromHistory` 回填老用户；**presentation only**，非 unlock-gate / 非 scoreFormula 消费者。`insightSpark` 仅在当场打开 Quiet Line 且当日句来自洞察种子池时为 `true`；缺省降级为无标记。**本地导入成功**后 `dispatchPracticeDataImported`（`ft:practice-data-imported`）：`JourneyLogUI` 重读列表；`WeeklyPracticeHeatmap.bindPracticeImportRefresh` 重绘 7 格；`NarrowIdleShell` **microtask** 再克隆抽屉热力图（壳构造早于热力图，避免拷到旧 DOM） |

| `focus-tiger.mindfulness-scroll.v1` | `mindfulnessScroll.js` | 记忆小册静默画卷本机存档 `{ saves: [...] }`。用户点 Save 才写；同 id 不重复写。不进练习备份白名单、不上传。 |
| `focus-tiger.practice-backup.v1` | `practiceBackupOptIn` / Journey Log 角落引导 | 练习记忆云端备份 opt-in：`{ enabled, consentedAt, email, deviceToken, lastUploadAt, lastUploadFingerprint, lastRestoreAt }`；云端快照 **v2 八 key**（原六 key + `lotus-pond` + `growth-journey-stage`）→ `PRACTICE_BACKUP_KV`；仍接受读回 **v1 六 key** 旧快照；关闭须 OTP **删云端**。指纹相同则不 PUT。**不含** `monetization-funnel.v1`；打开备份不会上传意愿漏斗。白名单**仍不含** `daily-completions`；**恢复后** `writePracticeBackupCloudStoresRaw` **并集去重**（云端 `null` 不删本地；journey / 日键 / ritual / glow 按 id 并集；ownership 并集；芥子印与莲花只增不减；阶段下限仍 `max`），再 `applyPracticeBackupCloudSnapshot` → `reconcileDailyCompletionAfterRestore` 从 `practice-days` 派生当日 `sessions`（`celebrated` 不可还原；见 `TODAY_PRACTICE_SEMANTICS_AUDIT.md` §9）。客户端闸 `practiceBackupCloudEnabled` **仍关**（T93 D1/D2；开闸是 D3）。Worker 源码默认允许发码（`PRACTICE_BACKUP_WRITES_DISABLED` 未设）；审计可设 `true`/`1` 保持 410。**生产未部署本刀前仍 410。****本地** Preferences → Backup & restore 为 schema v6；入口见 `LocalPracticeDataPanelUI` |
| `focus-tiger.daily-wisdom.v1` | `DailyWisdomStore` / `resolveTodayWisdom` / `<daily-wisdom>` | Yin 每日一句：`{ dateKey, quoteId, recentIds[] }`；同日锁定；`recentIds` 滑动窗（默认 7）避近期重复；池条目 `{ id, text, attribution? }`（Yin 短句无署名；古典/文学句有 locale 署名）；entitlement featureKey **`content.daily-wisdom`**（`free` / `ongoing`，每次 resolve 走 `isEntitled` 姿势、非 paywall）；**不**写 entitlementOwnership；与 Quiet Line / `dailyZenQuote` **分池分 key**；**Phase A 落点** = Reflection 卡底部（`[data-testid=reflection-daily-wisdom]`）；Phase B 印花另支 |
| `focus-tiger.mustard-seed-seal.v1` | `memorialSealDirectory` → `mustardSeedSeal` / `MustardSeedSealCardUI` | 静思典藏 **第一枚纪念印**《芥子须弥》五 case（内容 SSOT `CONTEMPLATIVE_ARCHIVE.md`；目录 `memorialSealDirectory.js` + `memorialSealCatalogCa.js`）：`{ revealed, revealedAt, scoreAtReveal, revealedCaseIds, lastShownCaseId }`；门槛 = 统一练习 **score ≥ 21**；每首未揭示诗在完成仪式后出卡一次；旧档仅 `revealed:true` 视为 Case 1 已见；菜单轮换已揭示诗；**不**绑 tip/Sanctuary |
| `focus-tiger.contemplative-archive-seals.v1` | `contemplativeArchiveSeal` / `MustardSeedSealCardUI`（`archiveEntryId`） | 静思典藏 **独立纪念印**（CA-01…CA-12；配置 `memorialSealCatalogCa.js`）：`{ revealedEntryIds }`；**现网 enabled = 全部 12 条**（CA-01 score ≥ 30；CA-02 ≥ 60；其余按表内 `scoreThreshold`）；仪式在芥子须弥队列之后、Reflection 之前；菜单按门槛解锁 |
| `focus-tiger.daily-zen-quote-pool-v2.v1` | `dailyZenQuote` / `DailyZenQuoteCardUI` | Quiet Line 混合池同日锁：`{ dateKey, key, opened }`；`key` 来自经典 `DAILY_ZEN_QUOTE` ∪ 洞察种子 `DAILY_ZEN_QUOTE_INSIGHT`；`opened` = 当场打开过卡片。与 Daily Wisdom **分池分 key**；**不**写 tip / Sanctuary / 徽章 |
| `focus-tiger.idle-companion-pip.v1` | `idleCompanionPipGate` / `IdleCompanionPipUI` | Idle Document PiP 实验原型：`{ used, usedAt }`。只记是否曾打开过浮窗，供后续是否加大投入参考；**不得**用于提醒 / 激励 / 限频。Safari 等不支持时入口不挂载 |
| `focus-tiger.focus-duration-pref.v1` | `focusDuration` / `#focus-duration-picker` | Sit→Focus 开表前 chip 偏好（10 / 15 / 25 / 45；默认 10）；与 Breath 左球分轨；DEV 重置须清；**本地** Backup & restore v5+ 白名单 |
| `focus-tiger.co-practice-gift-art.v1` | `coPracticeGiftArtStore` / T68 grant | 共修纪念画累计 B 日 + 已发 id；**不进** T54 / 练习云备份；T58 忘掉**不**清；出卡开关开（仅第 1 档可发） |
| `focus-tiger.session-duration-offer.v1` | `coPracticeSessionJoinLedger` / timed `beginFocusWithMode` | T67 场次接合账：每场计时专注 `sessionId` + 开表时 Yin 出示默认分钟 + 达标完成时实际分钟；**不进** T54 / 练习云备份 / 本地 Backup v6；T58「忘掉」与 `clearInviteOutcomeRecords` 同清；DEV `window.__coPracticeJoinLedgerSummary()` |
| `focus-tiger.pref-state-read.v1` | `prefStateResolver` / 开表前时长高亮 | T73 读门账本：近 12 次合格手动选 + 高亮接受/改写计数 + 常用高亮要/不要（`habitualHighlightConsent`）与本机计数。芯片高亮与 T67 出示默认只读 `highlightFocusMinutes`。点当前高亮不计合格手动（常用不自行过期，有意）。并列次数不设常用。点「不要」则跳过常用高亮，直到拒绝之后再攒满同一档并再问。**不进** T54 / 练习云备份。DEV 删除全部清 |
| `focus-tiger.focus-coins.v1` | `FocusCoinsStore` / `applyFocusCoinsGrant` / `applyBreathPracticeFocusCoinsGrant` / `applyFocusCoinsRedeem` / `FocusCoinsPanelUI` | 寅币钱包：`{ balance, ownedIds, equippedTitle, lifetimeMarks, dateKey, day, session }`。L1 发点（Stay 达标 + **Breath 坐满按 Stay 档**）；L2 `__focusCoins.redeem(skuId)` 花点留下只增不减 `ownedIds`。清供 8 可兑为珍藏卡；晨露/须弥滤镜已拆（不点亮莲花/蒲团）。L3 `#yin-coin-panel` 只列 `listShopFocusCoinSkus()` = `FOCUS_COIN_CURIO_SHOP_IDS`。币标：`/ui/focus-coins/yin-coin-mark.png` 抬头、`yin-coin-mark-icon.png` 余额/价格（#354 定稿）；SKU 卡面为 collection-objects 透明图；**不**叠 `#sprite-stage`。时长 chip `#focus-coins-duration-hint`。`?focusCoins=0` 关闸完全不写、菜单行隐藏。**本地** Preferences 备份 **v4+ whitelist**（2026-09-13 起 coin；v6 见 essence）；**不**满足 `isEntitled`；**不**写 Tea / Sanctuary `badgeIds`；**不**改莲花池自动开花 |
| `focus-tiger.focus-essence.v1` | `FocusEssenceStore` / `applyFocusEssenceGrant` / `applyBreathPracticeFocusEssenceGrant` | Focus Essence（精進）只增账本：`{ essenceTotal, dateKey, day, session }`。与 Coin **同事件同点数同封顶**；**无** balance/ownedIds/redeem/UI。`?focusEssence=0` 独立关闸（**不**与 `?focusCoins=0` 共用）。`essenceTotal` 从 0 起、不回溯历史 Coin。**本地** Preferences 备份 **v6 whitelist**（2026-09-20）；导入后 `main.js` reload essence store |
| `focus-tiger.ritual-recipe.v1` | `ritualRecipeStore` | 当前「坐的配方」JSON（schema v1）。**不进**练习备份 / 云端快照；外来配方须预览后采用（A3）。DEV 重置清。见 `RITUAL_RECIPE_A1_SPEC.md` |
| `focus-tiger.custom-rituals.v1` | `customRitualStore` | 自定义练习个人库 JSON（schema v1）。**进**练习备份导出（schema v11）；**不含**本机 `user-*` 音频字节（只保留引用 id）；缺文件静音降级。DEV 重置清。禁止写入 `ritual-recipe.v1`。 |
| `focus-tiger.custom-ritual-shares.v1` | `customRitualShareClient` | 本机自定义练习短链 `shareId` + `editToken` 映射（按 ritual id）。**不进**练习备份；只用于「撤销分享」。DEV 重置清。绝不存音频字节。 |
| `focus-tiger.ritual-recipe-analytics-opt-in.v1` | `recipeAnalytics` | 配方埋点同意 `{ enabled, consentedAt }`；**默认关**；无用户标识。**不进**练习备份。Privacy 开关另刀 |

一键清空：**删除全部本地数据**须走 `clearAllFocusTigerUserData()`（`src/core/focusTigerUserDataClear.js`：localStorage 白名单 + sessionStorage DEV 键 + Electron **输入节奏** 回默认关 + IndexedDB 用户氛围乐）。DEV「重置全部本地状态」已接此入口；其它 Privacy 删除按钮须同调，禁止只调 `clearAllFocusTigerLocalState()`。
**验收**：L-logic（`localStateKeys.test.js` / `npm run test:smoke`），勿人工逐 key。
**排期 key**：无。`five-moments-compass-seen` / `moment-whispers-seen` / `journey-log` 已接线。

### 1.1 DailyCompletionStore 字段快照（2026-07-22 只读调研）

持久化形状（`DailyCompletionState` + `CompletionSession`，见 `src/core/DailyCompletionStore.js`）：

| 层级 | 字段 | 类型 | 含义 |
|---|---|---|---|
| 日态 | `dateKey` | `string` | 本地自然日 `YYYY-MM-DD`（`getLocalDateKey`） |
| 日态 | `sessions` | `CompletionSession[]` | 当日完成列表（计时与 Honesty **同一列表、无 source**） |
| 日态 | `celebrated` | `boolean`（可选，读时归一） | 当日是否已播过完整 Celebrating；与「有无完成」解耦 |
| 会话 | `completedAt` | `number` | 完成时刻 epoch ms |
| 会话 | `durationMinutes` | `number` | 正数分钟；≤0 不入账 |

公开读 API：`hasCompletedToday()`、`hasCelebratedToday()`、`getTodaySessions()`、`getTodayTotalMinutes()`、`getState()`。  
**无**：多日历史、按周查询、`达标` 布尔、会话来源标签。换日后旧日 `sessions` **被覆盖丢弃**。

**语义权威**：产品问「今天算不算练过 / **已同坐**」→ 先读 `TODAY_PRACTICE_SEMANTICS_AUDIT.md`（`RULES_INDEX` 产品表）。**勿混用**下列子语义：

| 用户可见说法 | 权威读方 | 典型触点 |
|---|---|---|
| **今日已同坐** | `hasCompletedToday()` | 提醒 `reminder.practiced_today_note`、热力图、HUD 今日分钟 |
| **今日已庆祝**（Celebrating 舞） | `hasCelebratedToday()` | 计时首次达标动效分级 only |
| **Journey 有留痕** | `journey-log.v1` 按日过滤 | Journey Log 列表；**不含** Honesty |

相邻对照：多日陪伴节奏与时长见 **§1.2 `PracticeDaysStore`**（`getLastNDays`）；DailyCompletion **仍仅当日**，勿假设可画周热力图。

### 1.2 PracticeDaysStore 字段（2026-07-22 · 热力图 Store 层）

持久化 key 仍为 `focus-tiger.practice-days.v1`（原地迁移，不升 v2 key）。

| 字段 | 类型 | 含义 |
|---|---|---|
| `days` | `PracticeDayEntry[]` | 最多 **90** 条；按 `date` 升序；`slice(-90)` 裁剪 |
| `days[].date` | `string` | 本地自然日 `YYYY-MM-DD` |
| `days[].totalMinutes` | `number \| null` | 当日计时+Honesty **累计**分钟；`null` = 旧版 `string[]` 迁移（有练过、时长未知）；缺口日**不入库** |

公开 API：`markToday(durationMinutes?)`（同日累加）、`getRecentStreakDays()` / `getRingFilled()`（仍按「有条目」计连续日）、`getLastNDays(n)`（含今天共 n 天，**缺日补** `{ date, totalMinutes: 0 }`，旧→新）。  
迁移：`migratePracticeDaysEntries`；读到旧 `days: string[]` 时转 `{ date, totalMinutes: null }` 并写回。  
UI：Idle 常驻 `#weekly-practice-heatmap`（亮 = `null \|\| >0`）；非 Idle 隐藏。

---

## 2. EmotionController / `playEmotion`

| 资源 | 主要调用方 | 波及 |
|---|---|---|
| `EmotionController` 单例（`main.js` 注入） | `MoodController`、Honesty、MindfulReminder、PointerInteraction、调试面板、会话完成反馈 | 改优先级 / holdPose / 回落 idle 会影响全部响应情绪 |
| `idle` / IdleOrchestrator 接管 | `MoodController` IDLE、`IdleOrchestrator` | 呼吸×5→眨眼；勿另开 Idle 变体池 |
| `sleeping` | 调试「睡着了」/ live DORMANT（**tab hidden ≥2h** 回前台，或 Rise 后 2h 戳，或深夜窗 ≥23/&lt;06） | **不再**作零完成 / **白天冷启动**开场 / **短切 tab**。进睡由 `spriteChannelArbitration` 拍板；`onAppReady` 默认不凭 2h 戳进睡。付款致谢压过深夜披毯 |
| `spriteChannelArbitration` | `main` 冷启动 / visibility / 付款 async / 会话结束；Honesty 只执行 delta | **禁止**平行 `forceDormant` / 裸 `cloakSleep`。总表：叠层 / 付款谢谢 / 吹花 / 欢迎 / 短切 tab / 结束仪式 &gt; 深夜小时 &gt; 陈旧 2h 戳 |
| `dormantWake` | `HonestyCheckInController` | 补登睡→坐；holdPose；离开后溶解 |
| `celebrating` / `sessionComplete` | `triggerSessionCompletionFeedback`；微仪式直接 `playEmotion('sessionComplete')` | `hasCelebratedToday`：首次**计时**达标 Celebrating；已庆祝过 → SessionComplete；Honesty / **微仪式**不占戳、永不 Celebrating |
| `riseStretchCasual` / `teaDrinking` / `bookReading` | 中途 Rise 加权池 | 主动结束转场（holdPose）；勿与 blinkBreathe / magicBook 混淆 |
| `intentionNod`（intentionSet） | Arrival Choose 确认 | 与 Companion 展开时序 |
| `mindfulAcknowledge` / `stretchReminder` | `MindfulReminderController` | 被动提醒占共享额度；Offline/Flow 抑制离开类 |
| `triggerActiveRecover` / Tiger Anchor | `MindfulReminderController` + `ActiveRecoverAnchorUI` | 主动 Recover：**不**占额度；180s 冷却；Focusing only。冷却再点 → `acknowledgeActiveRecoverCooldownTap`（`nodBowMicro`，无 toast）。幽灵句叠角色时须锁**对比度/底色**（`DEV_WORKFLOW_QUALITY` §6.20），禁止只锁 `top%` 当可读 |
| Idle 轻点阿寅 / `#idle-yin-tap-anchor` | `IdleYinTapAnchorUI` + `canPlayIdleYinTap`；`main.js` `wrapPlayEmotionWithIdleYinTapSync`；**占用 SSOT** `OVERLAY_SOURCE_CONTRACTS` + `deriveIdleYinTapOverlayBusy(buildLiveOverlaySnapshot())`（禁止在 `isIdleYinTapOverlayBusy` 再写 OR） | Idle only；点**额头** → `earWiggleHeadTouch`。武装须在 `playEmotion('idle')` 之后（`_finishOneShot` 先 onComplete 后 idle）。Focusing 让位 Recover。隐藏 3D canvas 须 `pointer-events:none`（§6.16）。新叠层须登记 `blocksIdleYinTap` 并 `syncIdleYinTap`。**首次 Idle** 额头上方白玉句 `IDLE_YIN_TAP_HINT`（点一次后写入 `idle-yin-tap-hint.v1`，不恢复 auto tip 喷洒） |
| `nodGreeting` | 靠近自动已拆；**欢迎池试验 40%**（与 magicBookReading） | 勿接回默认靠近 |
| `magicBookReading` | 开场欢迎池试验（60%） | 已烘焙 pingpong；**硬切** Idle |
| `welcomeBack` | **停接线**（2026-08-02）：不播新旧挥手；键保留 | 素材仍入库；场景以后另议 |
| `collectionsWaveHello` | Yin's Collections 挥手点播（底栏 Play；抽屉不列 SKU） | 播已入库 `waveHello`；勿接欢迎池 / 10min 自主；勿改 PNG |
| `goldenHaloPalms` | Honesty≥30 试验 | 替 breathHaloHq 产品路径；调试仍可播 HQ |
| `sceneAnimationDispatcher` | 场景语义事件 → 加权/冷却 → `playEmotion` | Slice A′+B；业务勿平行 if-else |
| 品味层 overlay（内存，非 localStorage） | `tasteLayerOverlay` / `tasteLayerSync`；Dispatcher 池 + Honesty 分档阈值 + `dailyWisdom` 池 + Quiet Line 混合句池（`overlayQuietLineTextForKey`）+ **Confide 句库**（`overlayConfideTemplateTextForKey` / `overlayConfideCorpusTextForId`）+ **四通道句包**（`/api/companion-channel-copy` · `companionChannelCopy` 字段；`overlayLive: false` 不采用） | 未知 / 缺失 `schemaVersion` → 本地冻结表。**禁止**接 Sit 门闩 / Confide Send。**禁止**改 `HonestyCheckInController` 来读 overlay。`?tasteLayer=0` 关拉取（含 Quiet Line / Confide copy / companion-channel-copy）。`prefetchTasteLayer` 并行拉 `/api/quiet-line` + `/api/confide-copy` + `/api/companion-channel-copy`；拉取不得与精灵预加载 / Arrival·Honesty CapCut 抢主线程；冻结表相同不另存副本（`RB-20260820-L330`）。扩池须过 `ANTI_PLAGIARISM_LAYER.md` 准入四问 **且** 值得保护四测。**冻表 vs 现网分叉**见该文 §3.1；兑现清单 §3.2.2（本行不锁生产数字） |
| 调试试播全表 | `#emotion-debug-ui` / `__spritePlayer` | 不含生产调度 |

完整键见 `EmotionController.js` 的 `EMOTIONS` / `EMOTION_KEYS`；情绪语义权威仍为 `EMOTION_BIBLE.md`。

---

## 3. IdleOrchestrator / SpriteSequencePlayer

| 资源 | 谁用 | 改动时保护 |
|---|---|---|
| `IdleOrchestrator` | `EmotionController` idle 路径 | 呼吸×N→一瞥；**同姿衔接硬切**（crossFadeMs=0）；叠化仅用于与其它情绪回落 idle |
| `SpriteSequencePlayer.play` | Emotion / Idle / 调试 | CapCut 溶解、`_resetCrossFade` 顺序、pingpong `frameHolds` |
| `CAPCUT_DISSOLVE_MS` (~1s) | Choose / Rise / IntentionSet 等不衔接切 | 禁止无故改短已调停顿 |
| `companionGestureCatalog` | 候选手势清单 | **不**进 Idle 随机池 |

---

## 4. 门闩 / 叠层共享状态（非 storage）

<!-- session-ui-gate-contract:begin -->

> **机器块 · 勿手改**。真源：`src/core/sessionUiGateContractRegistry.js`。刷新：`npm run gate:doc-sync`。

### 门闩字段（可变态）

| id | setter | readers | impact |
|---|---|---|---|
| `arrivalGateReady` | `setArrivalGateReady` | Gate ↔ Companion `setArrivalReady`（UI 投影） | Companion 点选是否可 begin；Sit 未就绪 → Arrival |
| `completionPending` | `setCompletionPending` | Gate；达标庆祝路径 | 禁止打断 / 禁止二次 begin；Companion 选项禁用 |
| `postSessionOverlayActive` | `setPostSessionOverlayActive` | main `resyncSessionChrome()` → `computePostSessionOverlayActive(sources)` | hint 是否 ignore；选项禁用。源含 Arrival / Reflection / 微仪式；Honesty 不列入 |

### 行为契约（失败即 bug）

| contractId | api | when | must | testAnchor |
|---|---|---|---|---|
| `begin-focus-arrival-not-ready` | `canBeginFocusOnCompanionModeSelect` | arrivalGateReady === false && mode 非 Offline Space | return false（Here & Now / Flow：禁止静默开表；UI 应启动 Arrival） | `SessionUiGate.test.js` |
| `offline-skip-arrival` | `canBeginFocusOnCompanionModeSelect / resolveAutoStartNeedsArrival` | mode === Offline Space（stepAway）&& arrivalGateReady === false | canBegin true；needsArrival 'ignore'（禁止进 Arrival Notice/Choose） | `SessionUiGate.test.js` |
| `begin-focus-gates-block` | `canBeginFocusOnCompanionModeSelect` | completionPending || arrivalOpen || isFocusing | return false | `SessionUiGate.test.js` |
| `sit-idle-always-arrival` | `resolveSitClickWhenIdle` | Idle 且非完成中 / 非 Focusing | return 'start-arrival'（Sit 始终仪式；开表走 Companion/⚡） | `SessionUiGate.test.js` |
| `arrival-gate-persists-across-focus` | `arrivalGateReady` | Arrival/⚡ 已 setArrivalGateReady(true) 后 beginFocus / Rise | 保持 true（回流 Here & Now / Flow 立刻 begin；禁止清门闩逼进 Notice） | `SessionUiGate.test.js` |
| `auto-start-needs-arrival` | `resolveAutoStartNeedsArrival` | Here & Now / Flow && arrivalGateReady === false | return 'start-arrival' | `SessionUiGate.test.js` |
| `hint-overlay-ignore` | `resolveCompanionHintClick` | postSessionOverlayActive === true | return 'ignore'（UI 应禁用，禁止可点无反馈） | `SessionUiGate.test.js` |
| `companion-commit-reject` | `resolveCompanionModeSelectCommit` | canBegin === false && needsArrivalAction === ignore | return 'reject'（禁止写 companion-mode storage） | `SessionUiGate.test.js` |
| `overlay-aggregate-some` | `computePostSessionOverlayActive` | 任一源为 true | return true（扩展第三叠层只追加源，不改聚合函数） | `SessionUiGate.test.js` |

### `resolveCompanionModeSelectCommit` 合法结果

- `commit-begin`
- `commit-arrival`
- `reject`

<!-- session-ui-gate-contract:end -->

| 状态 | 谁设 / 谁读 | 波及 |
|---|---|---|
| **`SessionUiGate`**（权威可变源） | `main.js` 装配；DEV `__sessionUiGate` | Arrival 门闩 / 完成中 / 叠层占用；单测见 `SessionUiGate.test.js` |
| **`sessionChromeSync`**（壳层投影） | `main.js` → `createSessionChromeSync`；投影标志经 `idleChromeOrchestration.resolveShellChromeProjection`；`isHonestyPhaseBusy` / `isHonestyUiBusy` | Idle Honesty/微仪式入口显隐 + `resyncSessionChrome`（含窄宽壳 `setSuppressed`）；单测 `sessionChromeSync.test.js` + `idleChromeOrchestration.test.js` |
| **`idleChromeOrchestration`**（双壳共享编排） | `listSecondaryChromeEntries` / `resolveRoleVisibility` / stage class 常量 | 窄抽屉与宽 ⋯ **同一业务列表**（四组标题）；Practice 组顺序 companion → five-moments → journey-log → **yin-coin**（闸关则隐）→ confide；宽屏呈现为右侧 sheet；禁止两壳各写漂移 if 树（Task 3 阶段 1） |
| **`IdleChromeFacade`**（统一入口） | `createIdleChromeFacade` → `main.js`；`setHandlers` 一次扇出；`applyShellProjection`；断点 `releaseInactivePresentation` | 禁止 main 分别 `setHandlers` 两套语义；resize 不得误关 Companion（Task 3 阶段 2–3 已落地） |
| `arrivalGateReady` | Gate `setArrivalGateReady` ↔ Companion `setArrivalReady`（经 `syncArrivalGateReady`） | Companion 点选是否可 begin；Arrival/⚡ 解锁后跨 Focusing→Rise **保持**；Sit 始终仪式 |
| `completionPending` | Gate；达标庆祝路径 | 禁止打断 / 禁止二次 begin；Companion 选项禁用 |
| `postSessionOverlayActive` | **单一入口** `sessionChromeSync.resyncSessionChrome()`：`computePostSessionOverlayActive(sources)` → Gate + Companion + 窄宽壳 | hint 是否 ignore；选项禁用。源默认含 Arrival / Reflection / **微仪式**；**Honesty 不列入**（仍可点 hint）。禁止 Reflection-only 与 Arrival-only 双路互盖 |
| `canBeginFocusOnCompanionModeSelect` | `FocusSession` 纯函数 + Gate 包装；Picker 经 handlers 注入真门闩 | Here & Now / Flow 须门闩；**Offline 跳过 Arrival**；未就绪 Here&Now/Flow 必须 false |
| Companion 点选写 storage | **仅** Gate 通过后（`commit-begin` / `commit-arrival`） | **禁止**先写 storage 再静默 return（`resolveCompanionModeSelectCommit`） |
| `resolveCompanionHintClick` | `FocusSession` + Gate 包装 | toggle 展开三选一；禁静默 ignore |
| `resolveSitClickWhenIdle` | Gate | Idle → 始终 `start-arrival`（开表走 Companion / ⚡） |

扩展第三种叠层：在 `sessionChromeSync` 的 `getPostSessionOverlaySources()` 数组追加 `() => other.isOpen()`，**不必**改 `computePostSessionOverlayActive`。

### 4.1 overlayBusy 门控例外（文档先行 · 2026-09-09）

> **地位**：`OVERLAY_SOURCE_CONTRACTS` 登记「谁开着算忙」。本表登记 **哪些忙碌源不得误伤并行交互**。运行时尚未加 `busyGateExceptions` 字段；先以本表 + Brief 结论句为准（`COLLAB.md` 第七节）。漏登记 = 新面板挡住不该停的动画（例：语言面板挡住切语问候）。

| snapshotField / 源 | 默认计入 sceneAnim `overlayBusy` | 例外（须单独划界） | 实现锚 |
|---|---|---|---|
| `languageOpen` | 是（语言面板开着挡摸头 / 进睡 / 多数场景动画） | **切语问候不得被面板自己挡住**：问候路径须把 `languageOpen` 视为 false（面板即切换入口） | `main.js` `overlayBusyForLocaleGreeting`；`ritualFlowHudWiring.test.js` |
| `contemplativeInquiryOpen` | 是（T79 练习卡开着挡摸头 / 进睡） | **无例外**。切语问候仍走现网 `overlayBusyForLocaleGreeting`（本卡不改 languageOpen） | `ContemplativeInquiryUI.js`；`overlaySlotContractRegistry.js` CONTEMPLATIVE_INQUIRY |
| `customRitualsLibraryOpen` | 是（我的练习库 / 编辑器开着挡摸头 / 进睡） | **无例外**。Support FAB / 菜单逃生舱仍可点；不进付款路径 | `CustomRitualsLibraryPanelUI.js`；`OVERLAY_SOURCES.MY_PRACTICES_LIBRARY` |
| `customRitualOpen` | 是（自定义练习按步播放 HUD 开着挡摸头 / 进睡；对齐 MicroRitual / Guided Meditation） | **无例外**。播放 HUD 用既有玻璃卡层 18，不得 inline 压过 Support 25/26 | `customRitualPlaybackHud.js`；`OVERLAY_SOURCES.CUSTOM_RITUAL` |
| 其它 `OVERLAY_SOURCE_CONTRACTS` 行 | 按 `readers` / `deriveSceneAnimOverlayBusy` | 无则写「无例外」；新增源时必须填本列 | `overlaySlotContractRegistry.js` |

新增会被算进 `overlayBusy` 的面板时：先补本表一行（含「无例外」或点名不得误伤的交互），再接线。禁止只测「面板能打开」。

### 4.2 HUD 呼吸驱动者（FocusHUD live view · 2026-09-09）

> **地位**：主渲染循环里谁在呼吸步、谁该推动左上角计时。漏登记 = HUD 停在 Idle / 00:00。新增带 breath 步的仪式 / 流程必须补行 **并** 接入 `overlayBreathing`。

| 流程 | 呼吸判定 | 时长 / 进度接口 | 主循环 |
|---|---|---|---|
| 微仪式 `MicroRitualUI` | `phase === 'breath'` | `getElapsedSeconds()` / `getProgress()` | `microBreathing` → `overlayBreathing` |
| 进阶仪式 `RitualFlowUI`（Morning / Emotional Reset / Work Transition） | `isBreathing()` | `getElapsedSeconds()` / `getProgress()` | `ritualBreathing` → `overlayBreathing` |
| 正式 Focus 会话 | `FocusSession` focusing | 会话 elapsed / target | 非 overlay 路径（既有 HUD） |
| T79 带着问题坐一会儿 | `ContemplativeInquiryUI.isSitting()`（仅非 Focusing，避免叠两套计时） | `getElapsedSeconds()` / `getProgress()` / 5 分钟墙钟 | `inquirySitting` → `overlayBreathing`；HUD `liveClockOverlay: false` 走 T45 静坐画面（藏跳动数字）；`countLiveSessionMinutes: false` 日进度条不计入；**不**写入练习日 / Focus 芯片 |
| 自定义练习按步播放 | 播放 HUD 自带 breath / silence 步内秒数 | 不驱动左上角 Focusing 走动 | **本刀不接** `overlayBreathing`（对齐 Guided Meditation 课内计时）；overlayBusy 仍走 `customRitualOpen` |

契约锁（源码字符串）：`ritualFlowHudWiring.test.js`。新 breath 流程不得只测面板内圆环，须写明左上角 Focusing + elapsed 仍推进。正式 Focus 会话（T45）**视觉藏** `#hud-time`（**SB-22**），DOM 仍写秒数；微仪式 / RitualFlow overlay 墙钟不套坐图画藏数字。

---

## 5. 用法（开工）

1. 本次改动 touch 上表哪一行？  
2. 「谁用」列还有谁 → 写入保护面并复测。  
3. 若属 §2.3 事故点 → 额外跑冒烟 + 对应 TEST_TRACKER 观感行。  
4. 若触及 Idle chrome / Arrival / Honesty / Hints → 对照 **§6 双壳不变量** + `DEV_WORKFLOW_QUALITY.md` **§8（375）** 与 **§9（宽屏）** 故事最小集。
5. 若触及 overlayBusy / HUD 呼吸 / 遮罩 dim → 对照 **§4.1–4.2** 与 `Z_INDEX.md` Idle 常驻 chrome，并在 Brief 写出点名结论句（`COLLAB.md` 第七节）。

---

## 6. 双壳共享契约（窄 / 宽不变量 · 2026-07-25）

> **地位**：跨 `NarrowIdleShell`（≤479）与宽屏 dock / ⋯（≥480）的**共享不变量**。改一侧必须勾另一侧。  
> **工作流**：`DEV_WORKFLOW_QUALITY.md` §8（N19 / **N25**）；布局细则：`RESPONSIVE_LAYOUT.md`。  
> **可见性 SSOT**：下列机器块 = `visibilityContractRegistry.js`（状态 × 视口 × 用户可见宿主）。人工叙事摘要见机器块下方「非显隐类」补充。

> **Home Layout v2 对齐（方案 A · 2026-12-20）**：首包聚焦 Mac 宽屏。`arrival-quickstart-visible` 在 Home Layout v2 下**取消**「Arrival 期间保留旧 Quick Start 入口」旧契约：宽屏旧左球 `#ft-wide-home-quickstart` 与 v2 Begin Practice `#ft-home-begin-practice` 在 `.is-arrival-quick` 下均隐藏，宽屏锚点改为断言二者 hidden（Sit 仍须 hidden）。宽屏 Breath 入口对齐 v2 Begin Practice `#ft-home-begin-practice`；`openFreshProductShell` 默认**不**预置冷启动已看标记（保护 flower-welcome / t76-cold-start-direct-sit 等冷启动 spec）；仅这 4 个分片的 spec 在调用点显式传 `{ skipColdStartOverlay: true }` 才预置冷启动卡组与指南针首卡已看标记（与 `e2e/helpers/cold-start-overlay.js` 一致）。受影响 spec 中 375 窄屏用例 `test.skip`，暂缓至二包恢复。

<!-- visibility-contract:begin -->

> **机器块 · 勿手改**。真源：`src/core/visibilityContractRegistry.js`。刷新：`npm run visibility:doc-sync`。
> 改 `setSuppressed` / park / hide 相关源时：CI 跑 `npm run test:e2e:visibility`（整表锚点）。

### 可见性契约（状态 × 视口 × 用户可见宿主）

| id | state | viewport | role | must | wideSelector | narrowSelector | lockStatus | testAnchorWide | testAnchorNarrow |
|---|---|---|---|---|---|---|---|---|---|
| `arrival-sit-hidden` | arrival-open | both | Sit | hidden | `#btn-focus` | `#ft-narrow-home-sit` | **locked** | `e2e/scenario-a.companion.spec.js › Arrival open: Sit hidden…; Quick Start stays` | `e2e/scenario-a.companion.spec.js › 375 Arrival: home Sit hidden; home Quick Start stays visible` |
| `arrival-quickstart-visible` | arrival-open | both | QuickStart | visible | `#quick-start-focus` | `#ft-narrow-home-quickstart` | **locked** | `e2e/scenario-a.companion.spec.js › Arrival open: Sit hidden…; Quick Start stays` | `e2e/scenario-a.companion.spec.js › 375 Arrival: home Sit hidden; home Quick Start stays visible` |
| `arrival-honesty-home-hidden` | arrival-open | narrow | Honesty | hidden | — | `#ft-narrow-home-honesty` | **locked** | — | `e2e/scenario-a.companion.spec.js › 375 Arrival: home Sit hidden; home Quick Start stays visible` |
| `arrival-breath-sit-still-hidden` | arrival-breath | both | Sit | hidden | `#btn-focus` | `#ft-narrow-home-sit` | **locked** | `e2e/scenario-a.companion.spec.js › Arrival Breath: Sit stays hidden; Quick Start stays (wide)` | `e2e/scenario-a.companion.spec.js › 375 Arrival Breath: home Sit stays hidden; Quick Start stays` |
| `micro-ritual-sit-unavailable` | micro-ritual-open | both | Sit | disabled | `#btn-focus` | `#ft-narrow-home-sit` | **locked** | `e2e/micro-ritual.spec.js › micro ritual duration picker: Sit unavailable while picking (S11)` | `e2e/micro-ritual.spec.js › 375 micro ritual: home Sit unavailable while breath runs` |
| `honesty-bridge-entries-hidden` | honesty-bridge-visible | both | Honesty+MicroRitualEntry | hidden | `#honesty-idle-entry, #micro-ritual-idle-entry` | `#ft-narrow-home-honesty` | **locked** | `e2e/micro-ritual.spec.js › bridge CTA hides dock entries over Yes/No; No restores entries` | `e2e/micro-ritual.spec.js › 375 bridge: ActionBar time stays; tip click does not dismiss Yes/No` |
| `honesty-panel-entry-hidden` | honesty-check-in-open | both | HonestyEntry | hidden | `#honesty-idle-entry` | `#ft-narrow-home-honesty` | **locked** | `e2e/micro-ritual.spec.js › Honesty Check-in click hides entry until duration panel open` | `e2e/micro-ritual.spec.js › 375 Honesty panel: narrow home Honesty ball hidden` |
| `focusing-narrow-home-ctas-hidden` | focusing | narrow | HomeCtas | hidden | — | `#ft-narrow-home-ctas` | **locked** | — | `e2e/focusing-edge-recall-more.spec.js › 375 Focusing: home balls hidden; grabber edge-recall opens drawer` |
| `focusing-narrow-grabber-edge-recall` | focusing | narrow | Grabber | edge-recall | — | `.ft-narrow-grabber` | **locked** | — | `e2e/focusing-edge-recall-more.spec.js › 375 Focusing: home balls hidden; grabber edge-recall opens drawer` |
| `focusing-wide-more-edge-recall` | focusing | wide | MoreButton | edge-recall | `#ft-wide-more-btn` | — | **locked** | `e2e/focusing-edge-recall-more.spec.js › wide Focusing: ⋯ edge-recall opens menu` | — |
| `focusing-focus-hud-visible` | focusing | both | FocusHUD | visible | `#focus-hud` | `#focus-hud` | **locked** | `e2e/helpers/product-shell.js › expectFocusSessionActive (#focus-hud visible)` | `e2e/weekly-practice-heatmap.spec.js › 375 Focusing restores FocusHUD…` |
| `focusing-hud-time-hidden` | focusing | both | FocusHUD digits | hidden | `#hud-time` | `#hud-time` | **locked** | `e2e/helpers/product-shell.js › expectFocusSessionActive (#hud-time hidden)` | `e2e/weekly-practice-heatmap.spec.js › 375 Focusing restores FocusHUD…` |
| `choose-bow-companion-in-viewport` | after-choose-bow | both | CompanionPanel | in-viewport | `.session-start-dock__panel` | `.session-start-dock__panel` | **locked** | `e2e/scenario-a.companion.spec.js › scenario A4… (toBeVisible; 宽屏不 park)` | `e2e/scenario-a.companion.spec.js › 375 Choose bow: Companion staged in viewport…` |
| `companion-stage-honesty-entry-hidden` | companion-staged-narrow | narrow | HonestyIdleEntry | hidden | — | `#honesty-idle-entry` | **locked** | — | `e2e/scenario-a.companion.spec.js › 375 companion stage: Honesty dock entry stays hidden` |
| `idle-narrow-three-home-balls` | idle | narrow | HomeCtas | visible | — | `#ft-narrow-home-quickstart, #ft-narrow-home-sit, #ft-narrow-home-honesty` | **locked** | — | `e2e/weekly-practice-heatmap.spec.js › 375 viewport: narrow ActionBar + home CTAs…` |
| `idle-compass-fab-disabled` | idle | both | HomeCtas | hidden | `#ft-sanctuary-nav-compass-fab` | `#ft-sanctuary-nav-compass-fab` | **locked** | `e2e/weekly-practice-heatmap.spec.js › 375 viewport: narrow ActionBar + home CTAs…` | `e2e/weekly-practice-heatmap.spec.js › 375 viewport: narrow ActionBar + home CTAs…` |
| `heatmap-hidden-when-focusing` | focusing | both | WeeklyHeatmap | hidden | `#weekly-practice-heatmap` | `#weekly-practice-heatmap` | **locked** | `e2e/weekly-practice-heatmap.spec.js › non-Idle (Focusing) hides weekly heatmap` | `e2e/weekly-practice-heatmap.spec.js › 375 Focusing hides weekly heatmap` |

### 当前假绿缺口（须逐条补锚）

_（无）_

### Suppress / hide 变更触发路径（CI）

- `focus-tiger/src/ui/NarrowIdleShell.js`
- `focus-tiger/src/ui/WideIdleMoreMenu.js`
- `focus-tiger/src/ui/CompanionModePicker.js`
- `focus-tiger/src/ui/HonestyCheckInUI.js`
- `focus-tiger/src/ui/MicroRitualUI.js`
- `focus-tiger/src/ui/OnboardingHintsUI.js`
- `focus-tiger/src/ui/VoiceCommandUndoToast.js`
- `focus-tiger/src/main.js`
- `focus-tiger/src/core/idleChromeOrchestration.js`
- `focus-tiger/src/core/IdleChromeFacade.js`
- `focus-tiger/src/core/createIdleChromeFacade.js`
- `focus-tiger/src/core/sessionChromeSync.js`
- `focus-tiger/src/core/visibilityContractRegistry.js`
- `focus-tiger/e2e/scenario-a.companion.spec.js`
- `focus-tiger/e2e/weekly-practice-heatmap.spec.js`
- `focus-tiger/e2e/micro-ritual.spec.js`
- `focus-tiger/e2e/helpers/product-shell.js`

<!-- visibility-contract:end -->

### 非显隐类双壳不变量（仍须人工 / 另锚）

| 契约 | 不变量 | 波及 / 复测 |
|---|---|---|
| **Hints remap** | 控件 park 后，onboarding tip /「?」补救锚点必须 remap 到**当前可见宿主**（窄：ActionBar `?` 等；宽：⋯ 菜单等）。禁止仍指向 park 掉的旧按钮坐标。 | 改 park / ActionBar / ⋯ / Hints → 375 + ≥480 各点一次「?」补救 |
| **FocusHUD vs ActionBar（语义）** | **窄屏**：ActionBar（? · **本机墙钟** · ♪）在 Idle / Arrival / Focusing / 叠层 suppress 下**常显**；会话累计时长只在 `#focus-hud`。宽屏仍用 FocusHUD。细则显隐见机器块 `focusing-*` 行。 | Choose→鞠躬→点选后 Focusing；375 顶栏须见墙钟而非 `00:00` |

外侧取消邻接（点 tip 只关 tip、不关面板）属交互回归，见 `DEV_WORKFLOW_QUALITY.md` §8 N18；实现：`src/ui/outsideDismissGuard.js`（Arrival / Companion / Honesty 共用）。不单列为本表第三壳。

---

## 7. Cursor Agent hooks（仓库级 · 非运行时）

> **地位**：与 §1–§6 产品共享面互补。本节登记 **Cursor IDE Agent** 在仓库内的硬闸门与运行时目录，供改 hook / 新会话验收 / 排查「Agent 无法改文件或跑命令」时对照。  
> **SSOT 接线**：`.cursor/hooks.json` + `.cursor/hooks/*.sh`；策略叙事见 `PROCESS.md`「Cursor Agent 终端权限」、`focus-tiger-agent-token-cost.mdc`（含 `agent-tool-budget` 分档）、`focus-tiger-browser-energy.mdc`（IDE Browser 硬禁）。

### 7.1 已接线闸门

**`failClosed: true`（安全 / 高代价 · runner 起不来则硬拒该次动作）**

| Hook 脚本 | 事件 | 匹配 / 行为 | 用户可见拦截 |
|---|---|---|---|
| `deny-subagent-start.sh` | `subagentStart`；`preToolUse`（`Task`） | 任意子 Agent / Task 工具 | `permission: deny` — Subagent/Task blocked by project hook |
| `deny-ide-browser-mcp.sh` | `beforeMCPExecution`；`preToolUse`（`MCP:.*cursor-ide-browser`） | IDE Browser MCP | `permission: deny` — IDE Browser MCP blocked |
| `gate-destructive-shell.sh` | `beforeShellExecution` | `git push\|reset\|clean\|rebase\|merge`；`gh pr merge`；`gh repo delete` | `permission: ask` — 远程 / 破坏性 git·gh 须确认 |
| `gate-full-e2e-dispatch.sh` | `beforeShellExecution` | `gh workflow run`；`gh run watch\|rerun`；长 `sleep`（≥60s） | `permission: ask` — 全量 e2e / CI 轮询须确认 |
| `gate-local-heavy-e2e.sh` | `beforeShellExecution` | `test:e2e`；`playwright test`；多 spec 链式 | `permission: deny` — 本地重 e2e 硬拦（逃生：`RUN_E2E_LOCAL=true`） |
| `shell_guard.sh` | `beforeShellExecution` | 通用 shell 护栏 | 见脚本 |
| `gate-pr-scope.sh` | `beforeShellExecution` | `git commit` | `permission: deny` — 已有 OPEN PR 时，禁止把另一车道夹进同一次提交（产品 PR 不得再带 `.cursor/`、`focus-tiger/scripts/`、术语表、CI 工作流、`WORKFLOW.md`）。无环境变量逃生。用户自己的终端提交不经过此钩子 |
| `gate-main-feature-switch.sh` | `beforeShellExecution` | `git checkout` / `git switch` | `permission: deny` — 主仓要切到另一条功能旁支时拒绝（含先切 `develop` 再切走）。并列 worktree 与 `develop`↔`main` 放行。无环境变量逃生。用户自己的终端不经过此钩子。不替代「主仓 + develop」pre-commit |
| `read_file_gate.sh` | `beforeReadFile` | 大文件 / 粒度读闸 | 见脚本 |

**`failClosed: false`（治理 / 预算 · runner 起不来则 fail open，避免整会话瘫痪）**

| Hook 脚本 | 事件 | 匹配 / 行为 | 正常时效果 |
|---|---|---|---|
| `session_gate.sh` | `beforeSubmitPrompt` | PR 已合并 → 断会话；口令「大任务」「开工」「继续」选档并重置**探索**计数 | `continue: false` 或放行 |
| `tool_budget.sh` | `preToolUse` | 按 `budget_tier` **只计探索类**；Read 200/400 粒度；连续探索软/硬顶 | 探索耗尽时 ask/deny |
| `after_shell_merge_detect.sh` | `afterShellExecution` | PR 合并检测写 `merged` 标记 | 侧车状态 |

> **2026-11-03**：`session_gate` / `tool_budget` 改为 **`failClosed: false`**，因 Cursor 间歇 `spawn /bin/zsh ENOENT` 曾配合 `failClosed: true` 锁死整 Chat；安全类 hook 仍 fail closed。规则与口令纪律仍见 `focus-tiger-agent-token-cost.mdc`。

**`stop`**：`gate-handtest-ready-url.sh`（2026-12-12）——若末条 assistant 回复请人浏览器复测却无 `http://127.0.0.1:` 完整测试链接，自动 `followup_message` **一次**（`loop_limit: 1`；`failClosed: false`）。Git 同步 macOS 通知钩子仍关闭；`remind-git-sync.sh` 保留未挂。

**模型路由**：hooks **不能**硬控 Cursor 模型档位；控 token 靠上表 + `permissions.json` + rules。Cursor CLI / headless 批量任务是另一条路径，须单独设计。

### 7.2 运行时目录 `.cursor/hooks/state/`

| 项 | 说明 |
|---|---|
| **内容** | 每 Chat 会话的 hook 侧车状态（如 `budget_tier`、`tool_count`、`has_grepped`、`continue_resume`）；由 Cursor hooks runtime 自动创建 |
| **版本控制** | **已写入根目录 `.gitignore`**（`.cursor/hooks/state/`）——**禁止 commit** |
| **清理** | 可安全删除整个 `state/` 目录；Reload Window 后会按需重建 |

### 7.3 脚本可执行位与「hook 死锁」

| 现象 | 处理 |
|---|---|
| Hook 报 `failed … spawn` / 会话无法 Shell·写文件 | 1）`bash .cursor/hooks/ensure-permissions.sh`（或 `chmod +x .cursor/hooks/*.sh`）→ 2）**Developer: Reload Window** → 仍不行则退出 Cursor 重开 |
| `session_gate` / `tool_budget` + `spawn /bin/zsh ENOENT` | **2026-11-03 起**两 hook 为 **`failClosed: false`**：runner 起不来时 **fail open**，Agent 可继续；PR 断会话 / 探索预算可能短暂失效，靠 rules + 口令补位 |
| 安全类 hook + `failClosed: true` + runner 起不来 | Cursor **硬拒绝**该次动作（非静默放行）；见 `PROCESS.md`「Cursor hooks × `zsh ENOENT`」 |
| 临时绕过破坏性闸 | 本机终端手动 `git push` / `gh pr create`（不经 Agent hooks） |

### 7.4 新会话验收清单（改 hook 后、合 develop 前）

1. **子 Agent**：父 Agent 尝试 `Task` → 须出现 deny 文案，不得静默成功。  
2. **IDE Browser MCP**：尝试 `cursor-ide-browser` 工具 → 须 deny。  
3. **破坏性 Shell**：Agent 跑 `git push`（或命中表内其它命令）→ 须弹出 **ask** 确认卡。  
4. **重 e2e**：Agent 跑 `npm run test:e2e`（或多 spec 链）→ 须 deny；单 spec `test:e2e:changed` 仍允许。

验收通过后再把 hook 相关改动 commit 进旁支 PR（避免未验证配置直接进 develop）。
