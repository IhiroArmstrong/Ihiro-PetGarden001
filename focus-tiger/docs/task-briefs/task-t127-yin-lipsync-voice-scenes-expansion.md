# T127 · 阿寅嘴型同步开口说话 · 全场景扩展 首包 Brief

> **状态**：已获 PO Armstrong 拍板放行（2026-12-27 19:55 北京时间，拍板 1=A、2=A），T127-K1 已开工。
> **核对基线**：`origin/develop` @ `b89b065e4577ebe1badb2b764e39d3f63e2f1bc1`（2026-12-27 18:46 北京时间，Merge PR #2744）。
> **类别**：B 类（首包核心人机交互体验升级）。按 2026-12-27 首包铁律，K1、K2 **全部在首包内完成，不推到第二版**。
> **建议入仓路径**：`focus-tiger/docs/task-briefs/task-t127-yin-lipsync-voice-scenes-expansion.md`
> **关联 Epic**：`Relates to #631`（语音 / TTS，对照表写明耦合 #635；见 `focus-tiger/docs/planning/task-lines-issue-map.md`「语音 / TTS」行）。Sit with a Question 本身属 T79，其 Epic 归属**待确认**，不猜。

---

## 1. 目标

充分利用阿寅 TTS + 嘴型同步（Lip-Sync）底座，让阿寅在关键陪伴时刻自然开口、嘴型同步，形成「会开口、懂克制的本地陪伴」这一差异化体验。

## 2. 底座与依赖现状（origin/develop 实查）

- 统一出口：所有产品朗读都走 `focus-tiger/src/core/systemTtsBridge.js` 的 `speakSystemTts`；嘴型由 `focus-tiger/src/character/yinLipSyncController.js` 订阅桥接状态 / 逐词回调驱动，`focus-tiger/src/character/yinLipSyncBootstrap.js` 负责初始化。
- 已合入的神经语音与嘴型：#2742（神经 TTS 引擎抽象，Slice 1a）、#2743（RMS 包络驱动嘴型）、#2745（零 GPL Kokoro G2P，en-gb 与 ja）、#2746（神经 TTS 模型存储与许可）。架构文档 `focus-tiger/docs/YIN_LOCAL_NEURAL_TTS_ARCHITECTURE.md` 还列有 Slice 2（Kokoro Electron 运行时）与 Slice 3（真机验收）。**目前 GitHub 上没有打开的 PR**，但 Slice 2 可能正在共享电脑上做包。
- **依赖顺序**：T127 只在渲染层调用现有 `speakSystemTts` / `createYinRequiredLineSpeech`，**不改** `focus-tiger/desktop/systemTts/` 下任何文件，也不改 `yinLipSyncController.js` / `yinLipSyncEnvelope.js` / `yinLipSyncRange.js`。因此与神经 TTS 后续切片文件零重叠；若 Slice 2 改变了桥接行为，T127 以合入后的桥接为准做回归。
- 语言：`mapLocaleToTtsLocale` 只把日语映射到 `ja-JP`，其余一律 `en-US`；神经 TTS 对 `zh-CN` 返回空音色。**中文界面目前没有可靠的中文朗读音色**。中文目前是 draft 语言（`localeRegistry.js`），对外首包语言是 en + ja。处理：en / ja 开口；zh 文案照常写入三语，但在没有中文音色前**不朗读、只显示文字**，避免用英文嗓音读中文。
- 开关分层：
  - 「Voice announcements」（`focus-tiger/src/core/systemTtsPreference.js`，默认**关闭**）只管练习播报与引导冥想朗读。
  - Confide 回复朗读、首页阿寅问候 / 久别归来欢迎、Reflection 观察句属于「必说句」，**不受**该开关控制（`yinRequiredLineSpeech.js` 注释：Independent of the default-off "Voice announcements" switch）。
  - 因此当前**没有一个能立刻停掉所有阿寅开口的总开关**。

## 3. 各场景现状：哪些已经会说，哪些还是纯文字

| 场景 | 实际文件 | 现状 |
|---|---|---|
| 冷启动品牌句 | `focus-tiger/src/core/coldStartBrandLineSpeech.js`、`focus-tiger/src/ui/ColdStartOpeningStageUI.js` | **已开口** + 嘴型 |
| 首页阿寅问候 / 久别归来欢迎 | `focus-tiger/src/ui/InAppReminderBannerUI.js`（`createYinRequiredLineSpeech`） | **已开口**，每条展示只说一次 |
| Thought Drop 倾诉回复 | `focus-tiger/src/ui/ConfideToYinUI.js` `_speakConfideReplyThenAckGesture` | **已开口**：只要回复有文字就朗读；`shouldSpeakConfideReply` 注明危机、攻击性等路由也照读屏幕文字（Brief T34 口径） |
| Reflection 结束回顾观察句 | `focus-tiger/src/ui/TigerReflectionMoment.js` `_speakReflectionCompanionObservation` | **已开口**：朗读屏幕上的观察句（生成句、固定句或安全句） |
| 练习开始 / 结束播报 | `focus-tiger/src/core/systemTtsAnnouncements.js`，调用点在 `main.js`、`ArrivalPracticeUI.js`、`MicroRitualUI.js` 等 | 有播报，但受默认关闭的 Voice announcements 控制；结束语是「Your sitting time is complete.」，不是阿寅口吻的起身语 |
| 呼吸相位提示 | `maybeSpeakBreathPhaseCue` | **已停用（T27）**，函数固定返回 false |
| 引导冥想 | `focus-tiger/src/core/guidedMeditationSpeech.js` | 有朗读，受 Voice announcements 控制 |
| Sit with a Question | `focus-tiger/src/ui/ContemplativeInquiryUI.js`（T79） | **纯文字**，没有任何朗读 |
| 首次 60 秒起手式 | `focus-tiger/src/ui/coldStartSixtySecondStarter.js` | **纯文字** |
| 每日禅语 | `focus-tiger/src/ui/DailyZenQuoteCardUI.js` | **纯文字** |
| 呼吸微仪式 | `focus-tiger/src/ui/MicroRitualUI.js` | 开始引导句受默认关闭开关控制；相位提示已停用 |
| 青瓷藏品 | `focus-tiger/src/ui/FocusCoinsPanelUI.js`（Yin's Collections） | **纯文字** |
| 月度内观回顾 | `focus-tiger/src/ui/innerMirrorMonthlyReviewUI.js` | **纯文字** |

结论：倾诉与回顾**不是**从零开口，K1 对这两处做的是「可控、可停、危机场景稳妥」的补强，而不是重复接线。

## 4. 拆刀（两刀都在首包内）

### T127-K1 · 核心高光三场景

1. **Sit with a Question**
   - 进入问题卡时，阿寅开口说一句克制、去宗教化的导语，核心语义按 Armstrong 原意：这些问题受古代禅宗公案启发，与宗教无关，帮助你安静下来、心里更平静。
   - 建议英文导语（待 PO 过目）：*"Here are a few questions inspired by old Zen koans. They aren't religious. They're simply a gentle way to let the busy mind settle, and to sit with a quieter heart."*
   - 停顿一拍（约 600–900ms）后，轻声念出本轮问题。
   - 已有的防火墙说明（`CI_EX1_FIREWALL_BODY`，含「不是宗教练习、不是治疗」）保持不变，导语不得与它冲突，也不得削弱其中的安全提示。
   - 同一张卡一次打开只说一次；点「换一个问题」只念新问题，不重复导语。
   - 卡片关闭、离开或开始坐下时立即停止朗读并闭嘴。
2. **Thought Drop 倾诉 & Reflection 结束回顾**
   - 保留已有自动朗读，不重复接线。
   - 在回复 / 观察句旁加一个小的「再听一次 / 停止」控制，停止后嘴型立即闭合。
   - 危机安全卡：现行 T34 口径是危机回复也照读屏幕文字。本刀**不擅自改成静音**；要求危机场景的朗读只能读屏幕上已显示的稳妥文字，不追加任何生成内容，并保证「停止」立刻生效。是否改为危机时默认只显示文字，**待 Armstrong 拍板**。
3. **开坐定心 & 结束柔和起身**
   - 开坐时阿寅一句极短定心语，例如 *"Let your shoulders drop. I'll sit right here with you."*
   - 结束钵声响完后一句柔和起身语，例如 *"Welcome back. Take your time."*，排在钵声之后，不与钵声重叠。
   - 不改已有结束播报的开关逻辑；新增的阿寅口吻短句按第 5 节统一护栏执行。

### T127-K2 · 日常轻惊喜三场景

**前置**：K1 合入后再开工，复用 K1 抽出的场景朗读小助手，避免两刀同时改同一文件。

4. **首次 60 秒起手式 & 归来轻迎候**
   - 60 秒起手式开始时阿寅一句欢迎 + 陪坐短句。
   - 归来迎候：首页问候与久别归来欢迎**已经会开口**，本刀不重复；只核对昼夜语气是否自然，必要时只换文案，不加第二次朗读。每日限频，不啰嗦。
5. **每日禅语 & 呼吸微仪式**
   - 每日禅语卡加一个小的「听阿寅读」按钮，用户点了才读，不自动出声。
   - 呼吸微仪式：只在开始前两拍由阿寅轻声带入吸气 / 呼气，然后安静。**不恢复** T27 停用的全程相位播报，`maybeSpeakBreathPhaseCue` 继续保持停用。
6. **青瓷藏品 & 月度内观回顾**
   - 获得新藏品或打开月度回顾时，阿寅一两句温润短话点出这段时间的安静累积。每个藏品 / 每次打开只说一次。

## 5. 统一克制护栏

- **可停**：任何阿寅开口都能被用户当场停止（场景内停止按钮，或关闭卡片 / 离开页面即停）。
- **总开关**：新增场景必须有一个用户能立刻关掉、且重启后仍记住的开关。由于现有 Voice announcements 默认关闭且不管必说句，**推荐**新增一个「阿寅开口陪伴」开关，默认开启，放在现有 Voice announcements 面板附近，并在关闭时立即停止当前朗读；是否同时统管 Confide / 必说句，**待 Armstrong 拍板**。在拍板前，不改变 Confide 与必说句的既有开关归属。
- **专注中不打扰**：深度专注进行中，除开坐那一句定心语外，不突然出声；定心语只在开始后的最初几秒内说一次。
- **短句**：每句短小自然，不做吵闹的电子宠物。
- **嘴型生命周期**：只通过现有桥接驱动嘴型；停止、出错、被新句打断时嘴型回到闭合，不残留张嘴。遵守 `prefers-reduced-motion`。
- **不重叠**：新句不得打断 Confide 回复；沿用 `yinRequiredLineSpeech.js` 的「只停自己发起的那一句」规则。
- **音频消费者登记**：若新增朗读文件，须在 `focus-tiger/src/core/audioConsumerRegistry.js` 登记并写明所属开关，否则登记检查会失败。

## 6. 改动范围（实际路径）

**K1**
- `focus-tiger/src/ui/ContemplativeInquiryUI.js`
- `focus-tiger/src/ui/ConfideToYinUI.js`（只加再听 / 停止控制，不碰路由、语义分流、危机判定）
- `focus-tiger/src/ui/TigerReflectionMoment.js`（只加再听 / 停止控制）
- `focus-tiger/src/core/yinRequiredLineSpeech.js`（复用；如需支持「导语 → 停顿 → 问题」的顺序播放，只做向后兼容的小扩展）
- 开坐 / 起身接线：`focus-tiger/src/main.js` 中已有的开始与结束位置，或对应练习 UI；实现前先确认最小接线点
- 新增场景朗读小助手（建议新文件，例如 `focus-tiger/src/core/yinSceneLineSpeech.js`，最终文件名以实现为准）+ `audioConsumerRegistry.js` 登记
- 开关（若拍板新增）：`focus-tiger/src/ui/SystemTtsPreferenceUI.js` 附近
- 文案：新建 locale slice，en / ja / zh 三语

**K2**
- `focus-tiger/src/ui/coldStartSixtySecondStarter.js`
- `focus-tiger/src/ui/InAppReminderBannerUI.js`（只核对，不重复朗读）
- `focus-tiger/src/ui/DailyZenQuoteCardUI.js`
- `focus-tiger/src/ui/MicroRitualUI.js`
- `focus-tiger/src/ui/FocusCoinsPanelUI.js`
- `focus-tiger/src/ui/innerMirrorMonthlyReviewUI.js`
- K1 新增的场景朗读小助手
- 文案 slice 追加

## 7. 不许碰

- `focus-tiger/desktop/systemTts/` 全部文件（神经 TTS 后续切片所在）。
- `focus-tiger/src/character/yinLipSyncController.js`、`yinLipSyncEnvelope.js`、`yinLipSyncRange.js`、`yinLipSyncBootstrap.js`。
- Confide 的语义路由、危机判定、安全资源文案（`focus-tiger/src/core/confide/`）。
- `maybeSpeakBreathPhaseCue` 的停用状态（T27）。
- Sit with a Question 的防火墙安全文案与 5 分钟专用计时规则。
- Home Layout V2 骨架。
- 不引入任何云端语音或联网合成。

## 8. 验收标准

1. **单测**
   - Sit with a Question：打开时先导语后问题，顺序与停顿正确；换题只念新题；关闭即停。
   - 停止控制：停止后不再继续朗读，嘴型回到闭合。
   - 开关：关闭后新增场景全部不出声；重新打开后恢复。
   - 专注中：除开坐定心语外没有新增出声。
   - 语言：en / ja 朗读；zh 在无中文音色时只显示文字。
   - 呼吸微仪式：只在前两拍出声，`maybeSpeakBreathPhaseCue` 仍返回 false。
   - 非桌面壳（无桥接）时全部静默且不报错。
2. **门禁**：`npm run check:bundle-prepush` 全绿；音频消费者登记检查通过；不得削弱既有断言。
3. **模拟 / 真机**
   - 网页 `/?product=1` 没有桌面语音桥，**听不到真实朗读**；网页模拟只能验证按钮、文字、开关与不报错。
   - 真实开口与嘴型同步必须在 macOS Electron 桌面壳上验证，按桌面测试两回合铁律执行。
   - 四维结论：有没有 bug；体验是否自然克制；UI 排版 / 样式是否有问题（控制按钮是否遮挡文字）；目前效果是否可以接受。
   - 模拟测试不等于账本人工验收通过。

## 9. 交付

- 每刀独立分支、独立 worktree；PR 写 `Relates to #631`。
- Bot 不合并 PR，由 Armstrong 合并。

## 10. PO Armstrong 拍板结论（2026-12-27 19:55 北京时间）

1. **1=A（已拍板）**：危机安全卡维持现网「照常轻声读出屏幕上已显示的稳妥文字（不追加任何生成内容）+ 一键立刻停止，嘴型即刻闭合」。
2. **2=A（已拍板）**：新增 `Yin speaks with you`（阿寅开口陪伴）开关并**默认开启**，先只管 T127 新增互动场景（Sit with a Question、开坐定心、结束柔和起身及后续 K2），不动旧语音开关（`Voice announcements`）及 Confide / 必说句的既有契约。
