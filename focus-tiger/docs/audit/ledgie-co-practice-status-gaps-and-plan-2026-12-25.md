# 人机共修（human–AI co-practice）现状、缺口与后续方案 · 只读盘点

- 盘点人：Ledgie-账本盯盘员（只读）
- 核对基准：`origin/develop` = `39190f77ae400342bcfdb4ae2f739be63b6ba942`（提交时间 2026-12-24 02:37 北京时间，`feat(orientation): flow-oriented D1-D4 secondary menus and optional step guide (#2579)`）
- fetch 时间：2026-12-25 14:20 北京时间（只 fetch，未 checkout / reset）
- 注意：共享主仓本地 HEAD 为 `85090645a`，落后 `origin/develop` 75 个提交，所以本文全部用 `git show origin/develop:...` / `git grep origin/develop` 读取，不读工作区文件。
- 范围：只看「产品内人机共修功能」。**90 天人机共修研究（T54「90 天实验」、F-136「90 天预注册 / 共修 90 天对照」）已搁置，本文不把它算作功能缺口。**
- 未做模拟点击测试：本次是代码与文档静态核对，界面实际观感未在本轮点测。

---

## 0. 总体定性

**人机共修不是「没做」，而是「零件大多已做、闭环没有接上」。**

- 已做成的是一批**分散的、基于规则的小适应**：记住常用时长 / 呼吸 / 陪伴方式、邀请被拒后变安静、「倦」时建议短一档、续练位、收工钟、开桌钟（T70，12-21 已落地）、结束打卡后的下一练建议、共修契约面、纪念画第 1 档、Your Focus 与底栏共修节律线。
- 原定概念里最关键的一句是「**真正双向相互适应**」「**用户应能感知越来越懂你**」（`PRINCIPLES.md`「人机共修目标」）。要做到这一点，需要引擎**读到用户自己写下的东西和自己定的方向**，再据此改变下一次陪伴。现在这条链**断在中间**：
  - 统一成长状态 `readGrowthStateV1`（T108）在产品代码里**没有任何调用方**；
  - 用户授权目标（"What you want to practice"）只在成长旅程详情里存和显示，**没有任何陪伴逻辑读取**；
  - 本机成长日记（T106）明文规定 `GROWTH_JOURNAL_MAY_ENTER_GENERATION = false`，只在 Journey Log / 旅程详情里只读回看；
  - Your Focus 只被旅程展示、备份和指标登记读取，不影响下一练或 Yin 的开口；
  - 「按体验选下一练」（T107）只看结束时点的 顺 / 乱 / 倦 三态，是固定规则表。
- 「懂你」最直接的语言能力——本机 AI 倾诉生成时回忆个人记忆——**只对付费用户开放**（Pro 或终身陪伴加购），且模型约 4.2 GB 要首次打开倾诉时下载，不随 DMG 打包。免费新用户得到的是固定句。
- 所以：**免费新用户能感到「一起坐、不催、记得我常用的坐法」；很难感到「Yin 因为我写下的话、我选的方向而变得更懂我」。**

---

## 1. 原定概念：用户应该达到什么体验

| 出处 | 原文要点 |
|---|---|
| `focus-tiger/docs/PRODUCT_POSITIONING.md` 第 51 行 | 人机共修叠加在「正念伙伴」之上，不另做入口、不分两套模式。基本目标：通过照料虚拟阿寅，鼓励改善桌面工作与生活习惯；**真正双向相互适应，让闭环随时间更协同**；**用户应能感知「越来越懂你」**。 |
| `focus-tiger/docs/PRINCIPLES.md` 「人机共修目标（硬 · 2026-11-01）」 | 「用户应能感知『越来越懂你』。时长记得住、邀请会变安静、收工钟只陪你说过的点、早晨善意问一句，都是为了让人感到被认识。」禁止「只有我懂你」；禁止提前说「已评估有效」。早晨开桌、早餐问询 = 钟点善意 + 只陪用户说过的目标 + 可拒绝、不追问。照料阿寅 ≠ 电子宠物扣血。 |
| `focus-tiger/docs/CO_PRACTICE_POSITIONING.md` §0–§1 | 「人在练，Yin 陪着坐」；「Yin 按这个人把话说得更合适，产品里还没有」（2026-10-26 写法）。叠加层：人练习觉察；Yin 陪着安静。 |
| `focus-tiger/docs/CO_PRACTICE_POSITIONING.md` §6（T71 三层方向锁） | 第一层 节奏镜像 → 第二层 无声助推 → 第三层 双向赋能（Mutual Evolution）。 |
| `focus-tiger/docs/PERSONAL_GROWTH_ENGINE.md`（T105）§1 | 个人成长引擎四层：1 授权上下文（含本机倾诉/觉察原文、成长目标）→ 2 成长状态 `growth-state.v1` → 3 按这次体验挑下一练 → 4 反思与学习（帮助感本机采集）。「没有这些句子，系统无法做心灵成长反馈」。 |
| `focus-tiger/docs/YIN_EVOLUTION.md` §1 | 「我和 Yin 一起走了这么久，而且 Yin 真的见证了我的变化。」要补的是关系与身份的成长，不是角色变强。 |

和「番茄钟 + 宠物动画 + 独立聊天框」的区别，按上述文档应是：
1. 同坐本身是陪伴（不是计时器旁边放一只宠物）；
2. 产品随时间按这个人调整安静程度、建议和开口（双向适应）；
3. 用户写下的话、选的方向、自评，会被记住并在之后的陪伴里体现（越来越懂你）；
4. 长期痕迹被讲成「一起走过」的关系，而不是分数。

用户可见文案里已经直接写了这个定位：问号简介卡 `HINT_APP_PURPOSE_BODY` 英文有 “We build human–AI co-practice for quiet desk work.” 和 “We can practice together. No rush, no judgment.”（`focus-tiger/src/locales/slices/co-practice-copy.json`）。首次坐完后的研究提示也写 “We make a human–AI co-practice product for desk work.”（`co-practice-research-prompt.json`）。

---

## 2. 问题 1：`origin/develop` 上做到哪一步

### 2.1 已实现并接线

| 能力 | 任务 / PR | 代码证据 | 说明 |
|---|---|---|---|
| 同坐陪伴（开始、陪伴方式三选一、坐中低打扰） | — | `en.json`：`focus_duration.pick` “How long shall we sit together?”、`COMPANION_MODE_STAY_HINT` “Yin's breath is company.”、`MOMENT_WHISPER_FOCUS` “Sitting quietly together.” | 基础陪伴成立 |
| 结束回顾固定回声 | — | `REFLECTION_ECHO_1` “What you wrote is held here. Yin sits with you.” | 固定句，不按人变化 |
| 邀请下场记录 | T57 #1449 | `src/core/inviteOutcomeStore.js` | 只记本机 |
| Yin 适应层 v1（变安静 + 倦则短一档 + 小本子） | T58 #1451 | `src/core/yinAdaptationStore.js`、`yinAdaptationNotebook.js` | 连续拒绝 3 次 / 忽略 5 次 → 该类邀请停约 7 天 |
| 「还是上次那个」时长回显 | T59 #1454 | 定位表 | |
| 收工钟 | T61 #1455 | `src/core/workEndPreference.js`、`src/ui/WorkEndInviteUI.js` | |
| 晚间练习事实（可选同意） | T62 #1459 | 定位表 | 默认关 |
| 共修契约面「How Yin may speak」 | T63 #1463 | `src/core/coPracticeContractSurface.js`、`src/ui/CoPracticeContractPanelUI.js` | 一处看清开口与开关 |
| 问号简介文案对齐 | T64 #1460 | `co-practice-copy.json` | |
| 观察纸顺/乱/倦节律 | T65 | 定位表 | |
| 共修场次接合账 | T67 #1478 | `src/core/coPracticeSessionJoinLedger.js` | 内部账本，无 UI |
| 共修纪念画第 1 档 | T68 #1490 + 开关 PR | `coPracticeGiftArtCatalog.js`：`CO_PRACTICE_GIFT_ART_SURFACE_ENABLED = true`；第 1 档 `mountain-boat-tray` 150 分钟 / 3 天 / 跨度 21 天，`grantEnabled: true` | 见 2.2 半成品 |
| 记住—响应读层 | T73 #1530 / #1539 / #1541 | GLOSSARY 记已完成 | 盘点表 F-138 仍写「仅计划」，文档滞后 |
| 续练位 | T77 #1584 | `src/core/coPracticeContinueSlot.js`、`src/ui/CoPracticeContinueSlotChrome.js` | |
| 稳定偏好（Focus 分钟、Breath、Companion） | T87 #1582、T78 #1608 | `src/core/stablePrefsStore.js` 等 | 近 5 次中 ≥3 次相同才算稳定 |
| 觉察哲思「带着问题坐一会儿」 | T79 #1551 | 定位表 | |
| 研究共修周汇总（独立 opt-in） | T80–T84 | `src/core/coPracticeResearch*.js` | 这是自愿研究分享，不是 90 天对照，也不是功能本体 |
| 本机成长日记 | T106 #1910 / #1916 | `src/core/growthJournal/growthJournalStore.js` | 只存本机；不进生成 |
| 统一成长状态 + 授权目标 | T108 #1909 | `src/core/growthState/growthStateStore.js`、`growthStateV1.js`；详情页标题 “What you want to practice” | 存与显示已做；聚合读取未接（见 2.3） |
| 按体验选下一练 | T107 #1988 | `src/core/adaptiveNextPractice.js`、`src/ui/AdaptiveNextPracticeUI.js` | 只按三态规则 |
| Inner Mirror 留下 / 周回看 | T109 #1919 / #1931 / #2082 | `src/core/innerMirror/*`；`INNER_MIRROR_LEAVE_MOUNTED = true`；周回看按钮在 `ConfideToYinUI.js` | 用户自己回看，不是 Yin 回应 |
| Daily Noticing | T110 #1907 / #1929 | `src/core/dailyNoticing/*` | 固定问句 |
| **开桌锚点（含早餐善意）** | **T70 · #2380（2026-12-21）** | `src/core/deskStartPreference.js`、`src/ui/deskStartAnchorWire.js`，`main.js:714` / `:1682` 接线；邀请句 “Sit for a moment first, if you like — breakfast can come along too.” | **已实现**。但定位表、GLOSSARY、盘点表 F-166 仍写「搁置」 |
| Your Focus + 底栏共修节律线 | K1 `91d00c266`、K2 `81ae58de5`（12-19），D5 菜单 #2322（12-20），#2573（12-24） | `src/ui/homeLayoutV2YourFocusPicker.js`；节律标签 First steps / … / Long companion | TASKS.md 仍写「进行中 · 刀 3」 |
| 旅程见证记忆 | Yin Evolution P0 | `JOURNEY_MEMORY_FIRST_PRACTICE` “A first sitting together.” 等 8 条 | 由练习账本推导的里程碑 |
| 倾诉个人记忆（记住 / 回忆 / 忘掉） | Yin Personal Memory Slice 1a–1f | `desktop/companion/yinPersonalMemoryPersistence.js`；生成时 `l1Runtime.js:670` 检索，`l2Persona.js` 把最多 3 条记忆摘要放进提示词 | **只在付费本机生成路径生效** |
| 回顾陪伴生成 | #2355 | `src/core/reflectionCompanionValidation.js` | 桌面桥 + 宽屏 ≥480 + 付费 + en/ja；否则固定观察句。不读个人记忆 |
| 倾诉第 3 层本机生成 | 12-21 重开 | `noticingOneLineGenerateGate.js` 返回 true | 付费门槛；未付费不加载、不下载模型（`ConfideToYinUI.js:1121`） |

### 2.2 只做了一半

| 项 | 现状 | 证据 |
|---|---|---|
| 共修纪念画第 2、3 档 | 目录里有，但 `grantEnabled: false`、`aProvisional: true`（480 / 1200 分钟） | `coPracticeGiftArtCatalog.js` 第 67–71 行 |
| T107 下一练候选 | 候选表里有 `GROUND`、`SIT_WITH_QUESTION`、`DESK_ANCHOR`，但选择逻辑只按 tired / ease / restless 返回短时长、续练位、同时长；前三者只在「复述上次建议」时出现 | `adaptiveNextPractice.js` `selectAdaptiveNextPractice` 与 `echoLastOffer` |
| 成长状态 `growth-state.v1` | 存储和目标 UI 已做；只读聚合 `readGrowthStateV1` 无产品调用方 | `git grep readGrowthStateV1` 只命中定义本身 |
| 个人记忆的付费边界 | 生成受主进程付费校验（`companionMainEntitlementGate.js`，12-21）；但记忆列表入口与同意询问此前审计记为「只看桌面桥，不看付费」 | `ledgie-feature-inventory-refresh-2026-12-21.md` 第 58 行；本轮未重新逐行复核该 UI |
| 本机 AI 回答质量 | T124 相关性评测包已合（#2397–#2408、#2570），验收清单真机结论仍是「⏳ 待 Mac 真机执行」 | `docs/audit/local-ai-f048-f091-mac-electron-acceptance-checklist-2026-12-21.md` §8 |

### 2.3 文案 / 占位 / 未接线 / 未做

| 项 | 状态 | 证据 |
|---|---|---|
| 帮助感本机采集 | Brief 已点头（PO 2026-11-27），**无实现** | `task-briefs/task-t85-local-helpfulness.md`；`src` 无 helpfulness 文件。Brief 写明「T107 选练可读此字段」，现在没有 |
| 观察纸用户自评色标 | Brief 已点头，**无实现** | `task-briefs/task-t28-practice-paper-user-colors.md`；`src` 无对应文件 |
| 环境场再收敛 | 搁置，Brief 骨架未点头 | T72，`task-co-practice-ambient-field-t72.md` |
| 官网字典与伦理审查 | 搁置 | T86（研究侧，不影响功能本体） |
| Inner Mirror 月回看 | 未排 / 不进首包 | 12-21 盘点第 144 行 |
| Yin Evolution P1 / P2（花园微变、开口策略） | 暂缓，不预排期 | `YIN_EVOLUTION.md` §8 |
| 「同一时刻只有一个开口」 | 盘点记为尚未实现（2026-10-25 文档） | `companion-contract-inventory.md` S-03；本轮未复核现状 |
| 日记 / 镜子 / 目标 → 陪伴回应 | 未接线 | 适应层、稳定偏好、下一练模块中搜不到 dailyNoticing / innerMirror / growthJournal 引用 |

---

## 3. 问题 2：现有计划里未完成或不完善的部分

1. **T85 帮助感本机采集**：Brief 已点头、排队中，代码未做。它是成长引擎第 4 层「反思与学习」唯一规划的反馈信号。
2. **T28 观察纸自评色标**：Brief 已点头、排队中，代码未做。
3. **T108 → T107 / Inner Mirror 的读取**：`growthStateV1.js` 注释写明是「for engine consumers (T107 · Inner Mirror)」，但没有消费者。计划写了闭环，代码没接。
4. **T107 候选未用全**：带着问题坐、接地、开桌锚点在候选表里，选择规则不会主动给出。TASKS.md 第 905 行还写「T70 开桌锚点未合入故不展示」，而 T70 已在 #2380 合入，说明这条后续没有回头补。
5. **纪念画第 2、3 档**：仍是 provisional，长期「一起走过」只有一张画。
6. **T72 环境场**：搁置。
7. **T124 真机相关性验收**：待 Mac 真机执行，语言陪伴质量没有真机结论。
8. **文档状态滞后（会误导排期）**：
   - `CO_PRACTICE_POSITIONING.md` §3 仍写 T70「未实现 · 搁置」；
   - `GLOSSARY.md` T70 行仍写「搁置 · Brief 待点头」；T68 行仍写「排队中」，而 TASKS.md 记 T68 已合、开关开；GLOSSARY 第 350 行仍写 T107「确无实现 PR」，与 #1988 矛盾；
   - 功能大盘点表（12-22 版）F-166 仍写「搁置」，F-138 仍写「仅计划·Brief 待点头」（T73 已合）；
   - `TASKS.md` `growth-journey-your-focus` 仍写「进行中 · 刀 3」。
9. **线上购买链路未核实**：源码已恢复 Pro / 陪伴加购新结账（`supportPaidCardPresentation.js` `PLAN_A_OPTION1_STOP_NEW_CHECKOUT = false`，12-21），但 `INFRA_SNAPSHOT.md` 仍记生产 Worker 为 11-09 版本、含新结账 410。若线上未重新部署，付费语言陪伴在正式环境买不到。本轮未访问线上。

---

## 4. 问题 3：对照原定概念，体验哪里不足

| 原定体验 | 现在用户实际得到 | 差距 |
|---|---|---|
| 一起坐、不催、不评判 | 已成立：同坐、陪伴方式、坐中低语、回顾回声、邀请可变安静 | 基本达标 |
| 记得我的习惯（时长、呼吸、陪伴方式） | 已成立：稳定偏好、续练位、时长回显、小本子可改可忘 | 达标，但只记「怎么坐」，不记「为什么坐、坐完怎样」 |
| 桌面生活节律善意（收工、早晨开桌） | 已成立：T61、T70 | 达标（需用户自己设置） |
| 用户写下的话被记住，并在之后体现 | 日记、镜子、Daily Noticing 都只给**用户自己回看**；Yin 的建议和开口不读它们 | **缺「记住 → 回应」这一跳** |
| 按我选的方向陪伴（Your Focus / 授权目标） | Your Focus 与目标只展示 | **方向不进入陪伴逻辑** |
| 双向适应、闭环随时间更协同 | 适应只朝「更安静、更短」一个方向；没有「有没有帮助」的反馈（T85 未做） | **只有单向收敛，没有学习回路** |
| 越来越懂你（语言层面） | 付费 + 下载约 4.2 GB 模型后，倾诉生成可带入最多 3 条个人记忆摘要；免费用户是固定句 | **免费新用户基本感受不到语言层面的「懂你」**；质量未过真机验收 |
| 长期关系叙事「一起走过、见证变化」 | 旅程见证记忆、节律线、纪念画第 1 档；#2573 在旅程详情只读露出标记的改变和最近 3 条觉察 | 部分成立；纪念画后两档未开；见证内容仍以练习次数/回归为主 |

**概念本身缺的关键环**（不是某个任务没做完，而是链路设计没有落地）：

1. **汇聚环**：用户授权的上下文（目标、Your Focus、日记、觉察、镜子、三态）没有汇到一个被陪伴逻辑读取的状态。`growth-state.v1` 就是为这一步设计的，但没人读。
2. **回应环**：下一次建议、续练位、小本子、回顾句，没有引用用户的方向或写下的内容。
3. **学习环**：没有「这次有没有帮助」的本机反馈，适应无法根据效果调整。
4. **可感知环**：即使用户的偏好被记住，界面表达是「Quiet adjustments on this device」「Often {n} minutes (this device)」，偏设备记录口吻；用户不容易把它理解成「Yin 认识我」。这一条涉及文案口径，需过陪伴契约 C-11 人审，不能直接写成「Yin 懂你」。

---

## 5. 问题 4：还缺什么、差多少、最佳计划

### 5.1 差距分层

**首包发布前（建议做，范围小、都在本机、不依赖模型）**

| 编号 | 缺口 | 规模估计 |
|---|---|---|
| A1 | 让 `readGrowthStateV1` 真正被读取，并把授权目标 / Your Focus 作为 T107 下一练建议的参考（仍不自动开练） | 小到中：1 个读取接线 + 选择规则扩展 + 单测 |
| A2 | 下一练建议或小本子里，用一句观察式的话回指用户自己定的方向或最近一次自评（固定模板，零生成，过 C-11） | 小：文案 + 接线 |
| A3 | T107 把已在候选表里的「带着问题坐一会儿」「接地」「开桌锚点」按三态和是否设置过开桌时间真正纳入选择 | 小 |
| A4 | T85 帮助感本机采集（Brief 已点头）：结束或回顾后可跳过的一问，只存本机，供 T107 读取 | 中 |
| A5 | 文档状态对齐：T70、T68、T107、Your Focus、F-138、F-166 | 小：纯文档 |
| A6 | 核实线上 Worker 是否已部署恢复后的 Pro / 加购结账（只读核对，不动线上） | 小 |
| A7 | 对共修主路径做一次模拟点击测试，确认新用户第一周能看到哪些「记得你」的表现 | 小 |

**首包后**

| 编号 | 缺口 |
|---|---|
| B1 | 本机日记 / Daily Noticing / Inner Mirror 的内容，在用户同意下以摘要方式影响陪伴回应（需先定隐私与契约边界；当前明文禁止日记进生成） |
| B2 | 纪念画第 2、3 档解锁条件定稿并发放 |
| B3 | T28 观察纸自评色标 |
| B4 | T124 本机 AI 相关性 Mac 真机验收，以及免费用户能否获得轻量「记得你」体验的产品决定 |
| B5 | Inner Mirror 月回看、Yin Evolution P1/P2 |
| B6 | T72 环境场（须过美学闸门） |
| — | 90 天对照研究继续搁置，不纳入本计划 |

粗略判断：零件完成度高（第 2.1 节大部分已合），但「双向适应、越来越懂你」所需的 4 个环里，汇聚、回应、学习 3 个环都没接上。首包前补 A1–A4，可以让免费新用户在不付费、不下载模型的情况下，开始感到陪伴跟自己的方向和状态有关。

### 5.2 方案选项

| 方案 | 内容 | 优点 | 缺点 |
|---|---|---|---|
| **方案 A（推荐）** | 首包前做「闭环接线」小包：A1 + A2 + A3 + A5 + A6 + A7；T85（A4）若排期允许同批，否则紧接首包后第一批。首包后再做 B1–B6 | 直接补上概念缺的汇聚环和回应环；全部本机、零生成、不依赖付费和模型；改动集中在成长状态、下一练、文案 | 需要 PO 确认回指文案口径（不能越 C-11） |
| 方案 B | 首包前只做文档对齐和模拟测试（A5–A7），闭环全部放到首包后 | 首包风险最低 | 首包用户看到的仍是分散零件，定位文案已写 “human–AI co-practice”，体验对不上 |
| 方案 C | 以本机 AI 语言陪伴为主线，先完成 T124 真机验收，再让记忆影响生成 | 语言层面「懂你」最明显 | 只对付费用户成立；模型约 4.2 GB 首次下载；真机质量未结论；免费新用户无感 |

**推荐方案 A。** 理由：原定目标强调用户「感知」越来越懂你，而文档列出的感知来源（时长记得住、邀请变安静、钟点善意）都是免费本机能力；把已经存下的目标、方向和自评接到下一次建议，是成本最低、覆盖全部新用户的补法。方案 C 可作为首包后对付费层的加深，不替代 A。

### 5.3 推荐推进顺序（方案 A）

1. 只读复核 + 文档对齐（A5、A6），先把 T70 等已落地项的状态改对，避免重复排期。
2. 闭环接线第一刀（A1 + A3）：`growth-state.v1` 被 T107 读取；Your Focus / 授权目标参与下一练候选；补齐候选表。
3. 闭环接线第二刀（A2）：一句观察式回指文案，三语，过陪伴契约人审。
4. 模拟点击测试（A7）：新用户路径，给出明确结论。
5. T85 帮助感（A4）：本机一问，T107 读取。
6. 首包后：B4 → B1 → B2 / B3 → B5 / B6。

以上都需要 Armstrong 拍板后，由 Grokie 分流给修复 Bot 执行；本盘点没有改任何代码或文档状态。

---

## 6. 证据索引

- 定义：`focus-tiger/docs/PRODUCT_POSITIONING.md:51`、`focus-tiger/docs/PRINCIPLES.md`「人机共修目标」、`focus-tiger/docs/CO_PRACTICE_POSITIONING.md`、`focus-tiger/docs/PERSONAL_GROWTH_ENGINE.md`、`focus-tiger/docs/YIN_EVOLUTION.md`
- 计划与状态：`focus-tiger/docs/GLOSSARY.md`、`focus-tiger/docs/TASKS.md`、`focus-tiger/docs/task-briefs/task-user-set-desk-start-anchor.md`、`task-t85-local-helpfulness.md`、`task-t28-practice-paper-user-colors.md`、`task-co-practice-ambient-field-t72.md`、`task-growth-journey-your-focus.md`
- 盘点：`focus-tiger/docs/user-journey/Samatia-功能大盘点表-含四层用户旅程映射-2026-12-22.xlsx`（内部总表 F-125/127/128/137/138/139/140/151/166）、`focus-tiger/docs/user-journey/ledgie-feature-inventory-refresh-2026-12-21.md`
- 代码：`src/core/growthState/growthStateV1.js`、`growthStateStore.js`、`src/core/growthJournal/growthJournalStore.js`、`src/core/adaptiveNextPractice.js`、`src/core/yinAdaptationStore.js`、`src/core/stablePrefsStore.js`、`src/core/coPracticeContinueSlot.js`、`src/core/coPracticeGiftArtCatalog.js`、`src/core/deskStartPreference.js`、`src/ui/deskStartAnchorWire.js`、`src/core/confide/confideUserVisibilityGate.js`、`src/core/confide/noticingOneLineGenerateGate.js`、`src/core/reflectionCompanionValidation.js`、`src/core/companionEntitlement.js`、`desktop/companion/companionMainEntitlementGate.js`、`desktop/companion/l1Runtime.js`、`desktop/companion/l2Persona.js`、`desktop/companion/l0ModelProfiles.js`

## 2026-12-25 17:16 Armstrong 拍板与执行口径

Armstrong 同意按方案 A 立刻推进下一步，并作出以下明确拍板：
1. **无需额外用户同意弹窗**：Local AI 运行在用户本机，没有云端隐私问题，不需要让用户额外点同意才把日记、每日觉察、内在镜子摘要喂给陪伴回应（避免增加用户困惑），直接安排接入。
2. **全部打通闭环断点，废除阻碍体验的旧红线（用户体验第一）**：
   - 接通 `readGrowthStateV1`（T108）；
   - 把用户填写的授权目标和选择的 Your Focus 接入陪伴与下一练逻辑；
   - 废除 `GROWTH_JOURNAL_MAY_ENTER_GENERATION = false` 等限制，让本机日记、每日觉察、内在镜子直接进入适应层、下一练和本地 AI 生成陪伴回应；
   - 如有其他阻碍共修闭环的旧红线，一并废除。
3. **本地模型选型维持不变**：确认继续使用 Gemma 本地模型（约 4.2 GB），不改云端大模型。
4. **立刻推进**：已于 2026-12-25 17:17 交 Grokie 统筹拆包执行。
