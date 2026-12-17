# Task Brief · Why Samatia 故事小册 + 七条情境用户指南（系列总锁）

> **状态（2026-12-18）**：**待 PO 点头**（本 PR **仅**落 Brief；不实装、不改 `TEST_TRACKER` 为已通过）。  
> **类**：**B**（冷启动第一幕、顶栏 ? 用途卡、Help Center 可见主题与回访叙事均会改变用户所见路由与文案）。  
> **系列**：**PR 1 / 6**（本刀 = Brief 锁口径；实现须 PO 书面「按本 Brief 开工」后另开功能旁支）。  
> **Depends on**：无（系列第一刀）。  
> **交叉引用**：[`task-cold-start-first-scene-audit.md`](./task-cold-start-first-scene-audit.md) · [`cold-start-first-scene-audit-inventory.md`](../cold-start-first-scene-audit-inventory.md)（E15 四选卡 / 新 deck 须对照 tier，**禁止**叠第二层冷启动 growth 卡）· [`task-t76-cold-start-quiet-sit.md`](./task-t76-cold-start-quiet-sit.md)（四选 id · `resolveColdStartGoalAction` · `mindfulness` / `breath` / `study-work` / `browse`）· [`task-today-direction-help-entry-and-options-version.md`](./task-today-direction-help-entry-and-options-version.md) · [`task-user-help-center.md`](./task-user-help-center.md) · [`task-kb-practice-edu-concepts.md`](./task-kb-practice-edu-concepts.md) · [`product-knowledge-base.md`](../product-knowledge-base.md) · [`task-practice-memory-cloud-backup-a.md`](./task-practice-memory-cloud-backup-a.md)（`JOURNEY_LOG_BACKUP_PRIVACY` 已完整 · **本系列不重写**）

---

## 0. 大白话（给拍板用）

第一次打开 Samatia，用户应先读完 **5 页**很短的「Why Samatia」故事（同一套视觉可复用到官网首屏与 Mac App Store 前五张截图），而不是突然面对第二张冷启动问答卡。第 5 页**直接并入**现有的「今天怎么开始」四选一；全程右上 **Skip（とばす）** 始终可点。故事里每一页的 CTA 都连到**现网已有能力**（直坐、1 分钟呼吸、问句静坐、倾诉、四选去向），不新造第二条冷启动叠层。

顶栏 **?** 打开的用途简介卡里，增加 **Why Samatia** 入口，随时可重读同一套故事。Help Center 再补 **7 条**用户视角短指南（**KB-EDU-0007** 起，`yinMayRetrieve: true` · `helpCenterVisible: true` · en / ja / zh），并在后续一刀给 Help 顶部 **7 枚情境导航芯片**（与 7 条 KB 一一对应）。断练回来的一句**反羞耻**微叙事在更后一刀落文案键，**不**动已锁的旅程备份隐私说明。

---

## 1. 一句话目标

用一套温和、非宗教、反连胜羞耻的叙事，把「为什么有这个 App」与「第一次可以怎么开始」接进**一条**冷启动路径；同时让 Help Center 与 ? 用途卡能长期回看同一口径的用户指南。

---

## 2. 冷启动方案 A（硬锁）

| 规则 | 口径 |
|---|---|
| 形态 | **5 页**横向故事小册（deck），首装自动播一次；已读后可从 ? 用途卡重开 |
| 与四选卡 | **第 5 页正文结束后**同屏展示现有四选一（`mindfulness` / `breath` / `study-work` / `browse`），文案锚点为 **「How would you like to begin?」** / **「きょうは、どう始めますか？」**；行为仍走 **`resolveColdStartGoalAction`**，**禁止**再弹第二张独立的 `ColdStartGoalCard` |
| 叠层 | **禁止**在 deck 之上或之下再叠「第二层冷启动卡」；deck 关闭或 Skip 须写清 seen 门闩，且与 [`cold-start-first-scene-audit-inventory.md`](../cold-start-first-scene-audit-inventory.md) tier 仲裁一致 |
| Skip | 右上 **Skip**；日文界面标签 **とばす**；**任意页**、**任意门闩状态**下须 **0–1 秒内**可点（见 §8.2） |
| 付款 / 会员 | 本系列 **不**在 deck 内推销 Stripe；不新增强制账号 |

---

## 3. 五页定稿文案与 CTA 动作（禁止改写为宗教腔；禁止 D1–D7 / Post-AI / gamification 等内部词进入用户可见串）

实现时文案 **必须**与下表一致（仅允许标点/换行排版差异）；CTA 动作为工程契约，不得另造路由。

| 页 | EN 标题 / 正文 / CTA | JA 标题 / 正文 / CTA | CTA 动作（工程） |
|---|---|---|---|
| **P1** | **A quieter desk** · *When everything calls for you at once, Samatia stays still — so you can choose one clear stretch of attention.* · **Sit 5 min** | **静かな机へ** · *何もかもが同時に呼ぶとき、Samatia は動かず、あなたのそばで待ちます。いまは、ひとつの時間だけを選び直せる。* · **5分、坐ってみる** | **direct-sit stay**：默认 **5** 分钟若时长表允许，否则 **10**（跟 `focusDuration` / 现网最短档，**不**新造 5 分钟 SKU） |
| **P2** | **Between one thing and the next** · *After a hard block of work, a short breath can reset the body before the next task asks for more.* · **Try 1-min breath** | **つぎのあいだに** · *緊張した仕事のあと、つぎの用事の前に、短い呼吸でからだをほどけます。* · **1分、呼吸してみる** | **micro-ritual 1**（现网 1 分钟呼吸，同冷启动「跟呼吸」去向） |
| **P3** | **Sit with one honest question** · *Bring one real question into a quiet sit — not to solve it fast, but to meet it kindly.* · **Sit with a question** | **ひとつの問いに坐る** · *ほんとうの問いをひとつ抱えて、静かに坐る。急いで答えを出さず、やさしく向かい合うために。* · **問いとともに坐る** | **`contemplativeInquiryUI.open`**（尊重现有 overlay / 门闩） |
| **P4** | **Someone quiet to tell** · *When the day feels heavy or unclear, you can say one true line to Yin — private, on this device.* · **Say one line to Yin** | **そっと話せる相手** · *日が重く、心が霞むとき、阿寅にほんとうの一言を話せます。この端末のなかで、静かに。* · **阿寅に一言話す** | **`confideToYinUI.open`**（**尊重** Confide / 嵌入模型 / 会员等现网门闸，不得 bypass） |
| **P5** | **No streak to break** · *Missed days are not failure here. Your trail simply waits. When you return, you begin again — quietly, without shame.* → **How would you like to begin?** | **途切れない約束はない** · *空いた日も、失敗ではありません。あとは、ただ待っています。戻ってきたら、また静かに始めればいい。* → **きょうは、どう始めますか？** | 同屏四选一 → **`resolveColdStartGoalAction`**（`mindfulness` / `breath` / `study-work` / `browse`） |

**P5 四选卡**：卡面语种与现网 `COLD_START_GOAL_*` / T76 口径一致；本系列**不** bump 选项 id，除非 PO 另书面改口。

---

## 4. 顶栏 ? · 用途卡入口

在现有 **App 用途简介卡**（purpose card）中新增一行入口：

| locale | 标签 |
|---|---|
| en | **Why Samatia** |
| ja | **Samatia の考え方** |
| zh | **为什么是 Samatia** |

点击后打开与冷启动 **同一套** 5 页 deck（可从 P1 重播；Skip 仍可用）。**不**替代 Help Center；**不**与冷启动自动 deck 叠成两层。

---

## 5. Help Center · 七条用户视角指南（KB-EDU-0007–0013）

### 5.1 入库契约

| 字段 | 值 |
|---|---|
| id 段 | **`KB-EDU-0007`** … **`KB-EDU-0013`**（共 7 条；**不得**占用 FUNC 编号段） |
| `yin_may_retrieve` | **`true`**（catalog 字段名以 `productKnowledgeCatalog.json` 为准） |
| `helpCenterVisible` | **`true`**（`helpCenterCatalog.js` allowlist） |
| 语种 | **en / ja / zh** 正文齐备；zh 为开发对照槽，语气与 en/ja 同档，禁止内部词 |
| 风险档 | **用户视角说明** + 指路现网入口；**禁止**急救型引导语、`RESET_*` 正文、临床标签（跟 [`task-kb-practice-edu-concepts.md`](./task-kb-practice-edu-concepts.md)） |

### 5.2 七条主题（与后续「情境芯片」同序）

| id | 芯片短名（en · ja · zh） | 用户问题（人话） | 短答须覆盖 |
|---|---|---|---|
| **KB-EDU-0007** | Quiet desk · 静かな机 · 安静的一张桌 | 什么事都一起涌来时，先坐下有用吗？ | 选**一段**清晰注意力；首页 / 冷启动如何开短坐；**不**承诺疗效 |
| **KB-EDU-0008** | Between tasks · つぎのあいだ · 任务之间 | 两件事情中间，呼吸一下算练习吗？ | 1 分钟呼吸入口；身体复位，不是偷懒 |
| **KB-EDU-0009** | One question · ひとつの問い · 带着一个问题 | 可以不为解题，只为陪着一个问句坐吗？ | 问句静坐入口；不逼出答案 |
| **KB-EDU-0010** | Tell Yin · 阿寅に一言 · 对阿寅说一句话 | 只想说一句真的，会被别人看到吗？ | 本机倾诉；隐私边界；门闸未就绪时的诚实等待态 |
| **KB-EDU-0011** | No streak · 約束はない · 没有连胜压力 | 几天没来，算失败吗？ | 轨迹等待；反连胜；与 P5 叙事一致 |
| **KB-EDU-0012** | Begin today · きょうの始め方 · 今天怎么开始 | 四选一各会去到哪里？ | 四 id 指路表（mindfulness / breath / study-work / browse） |
| **KB-EDU-0013** | Why Samatia · Samatia の考え方 · 为什么是 Samatia | 这个 App 到底想帮我做什么？ | 伙伴 / 安静桌面 / 非诊疗 disclaimer；**禁止**宗教营销腔 |

正文起草格式跟 [`product-knowledge-base.md`](../product-knowledge-base.md) §三；实现 PR 须同步 `kb-live-entry-registry.md` / 闸门条数审计（**不在本 Brief PR 改 catalog**）。

### 5.3 Help 顶栏七情境芯片

**归属：系列 PR 5**（本 Brief 只锁规格）。Help Center 打开后，标题下横排 **7 枚**芯片，顺序与 §5.2 表一致；点芯片 = 打开对应 KB 详情。窄屏允许横向滚动，**禁止**隐藏任一枚。

---

## 6. 断练回访微叙事（系列 PR 6）

**场景**：用户隔一段时间回到 Idle（门闩与频控由实现 PR 锁，须反羞耻、不弹连胜）。  
**定稿句（仅新增 locale，不覆盖别键）**：

| locale | 文案 |
|---|---|
| en | **Welcome back. Nothing here kept score while you were away.** |
| ja | **おかえり。いなかったあいだも、ここでは点数をつけていません。** |

**明确不做**：重写或删减 **`JOURNEY_LOG_BACKUP_PRIVACY`**（云端练习备份隐私说明已完整，见 [`task-practice-memory-cloud-backup-a.md`](./task-practice-memory-cloud-backup-a.md)）。

---

## 7. 设计 / 市场复用（记录 only · 本系列不开视觉 PR）

官网首屏 Hero 与 **Mac App Store 前 5 张截图**复用本 Brief §3 **同一套** 5 页视觉与 §3 定稿文案（仅排版适配商店尺寸）。实现由市场 / 站点流水线跟进，**不**作为本仓库运行时 PR 的验收项。

---

## 8. 实现切片（PO 点头后）

| PR | 交付 | 备注 |
|---|---|---|
| **1（本刀）** | 本 Brief | 仅 `docs/task-briefs/` |
| **2** | 冷启动 deck UI + §3 P1–P4 CTA + Skip + seen 门闩 | 对照冷启动审计 tier |
| **3** | P5 与四选合并 + 禁止第二层冷启动卡 + e2e | 须红绿 `resolveColdStartGoalAction` |
| **4** | ? 用途卡入口 + KB-EDU-0007–0013 入库 | `queue:check` / 闸门条数 |
| **5** | Help 七情境芯片 | 依赖 PR 4 catalog |
| **6** | 回访微叙事 locale | 不碰 `JOURNEY_LOG_BACKUP_PRIVACY` |

---

## 9. 范围（in / out）

### In（系列总口径）

- §2–§6 全部用户可见叙事、入口、KB 主题与芯片顺序。  
- 冷启动 **方案 A** 唯一路径；Skip 常开。  
- Confide / 问句静坐 / 直坐 / 呼吸 **只接线**，不rewrite 练习内核。

### Out

- 不改 `focus-tiger/src/**`（本 PR）。  
- 不合并 PR；不抬 `main.js` 行数基线。  
- 不重写 `JOURNEY_LOG_BACKUP_PRIVACY` / 不新云备份叙事。  
- 不加宗教符号、内部成长阶段代号、Post-AI / gamification 用户可见词。  
- 不在 deck 内接 Stripe / 会员推销。

---

## 10. 冲突扫描

| 轴 | 判断 |
|---|---|
| **冷启动仲裁** | 新 deck 占 E15 邻近 tier；须与 E08 吹花气泡、E09 Compass、既有四选 **顺序化**，禁止双 growth 卡 |
| **T76 四选** | P5 **复用**四 id；与直坐 / 呼吸去向一致 |
| **Help vs Confide 检索** | EDU 条 `yin_may_retrieve: true` 但正文保持概念+指路，不念长脚本 |
| **语气** | 反连胜、反羞耻；与 Honesty 合约不矛盾 |
| **受保护路径** | Support FAB / 付款弹层不得被 deck 遮罩误伤 |

---

## 11. 共用机制核对

1. **overlayBusy**：deck 须登记为新 growth/overlay 态；P3/P4 CTA 打开前须释放或互斥 purpose card / 其它 growth 卡。**结论**：实现 PR 须在 `OVERLAY_UI_SURFACE` 增一行并写清与 `coldStartGoalOpen` 的「P5 同屏四选」关系——**P5 不得**再令 `coldStartGoalOpen` 与 deck 同时为 true 两套卡。  
2. **HUD 呼吸**：P2 CTA 走 micro-ritual，须核对 HUD 计时仍走现网驱动表。**结论**：不新造 breath 引擎。  
3. **z-index**：deck 遮罩须低于 Support 模态（`#yin-support-modal` 走 `GLASS_CARD_KEEP_STYLESHEET_Z`）。**结论**：deck z 不得压住付款叠层。  
4. **新建可点击叠层**：deck 分页、CTA、Skip、? 入口均为可点击；须 O-04 三态键 + e2e 锚。**结论**：实现 PR 补契约测试，本 Brief 只锁体验表。

---

## 12. 变体矩阵（A10）

| 变体 | 入口 / 前置状态 | 预期（可见结果） | 自动化 |
|---|---|---|---|
| 首装 · en · 宽屏 | 首次 Idle · `cold-start-goal-seen` 未写 | 自动出 deck P1；右上 Skip 可点；**无**独立四选卡先于 P5 | 本系列补 `why-samatia-deck-cold-start.spec.js` |
| 首装 · ja · 宽屏 | 同上 · UI=ja | 正文/CTA 为 §3 日文；Skip=**とばす** | 同上 |
| 首装 · zh · 宽屏 | UI=zh（若开） | deck 是否本地化由实现 PR 跟 PO：若首包仅 en/ja，zh 用户见 en fallback 须在矩阵 PR 写明 | 待 PR 2 锁 |
| P1 CTA · 时长允许 5 min | 点「Sit 5 min」/「5分、坐ってみる」 | 0–1 秒内进入直坐；分钟数=5 或回退 10 | 撤 CTA 接线则红 |
| P2 CTA | 点 1-min breath | 1 分钟呼吸开练 | 沿用 micro-ritual e2e 映射 |
| P3 CTA | 问句静坐可用 | `contemplativeInquiryUI` 面板开 | 门闩关时禁用或等待态（见边缘状态） |
| P4 CTA · Confide 关 | 模型未就绪 / 功能关 | **不得** silent no-op；明确等待或指路 | Confide 契约 |
| P4 CTA · Confide 开 | 正常 Idle | Confide 面板开 | 现有 confide e2e 子集 |
| P5 · 四选每一项 | deck 在 P5 | 同屏见四钮 + 问句；点选去向=现网 `resolveColdStartGoalAction` | 扩 cold-start goal e2e |
| Skip · 任意页 | 点 Skip / とばす | 0–1 秒内 deck 关闭、写 seen、落 Idle；**不**再自动弹旧四选独立卡 | 必测 |
| 二次启动 | seen 已写 | **不**自动 deck；? 入口可重开 | seen 门闩单测 |
| ? 用途卡 · en/ja/zh | 点 Why Samatia 行 | 开 deck P1；与冷启动同源 | onboarding e2e 扩 |
| Help · 七 KB | Help Center 打开 | 七条可见、可搜；芯片 PR5 后七枚全显 | `help-center-*.spec.js` 扩 |
| 窄屏 375 | 同上流程 | 布局可折行/横滑；**行为与宽屏一致** | 375 烟测 |

---

## 13. 点击反馈（0–1 秒）（A14）

| 控件 / 入口 | 点击后 0–1 秒内用户看到什么 | 持久化 |
|---|---|---|
| deck 分页（下一页 / 指示点） | 页面切换动效 + 新标题正文可见 | — |
| P1–P4 主 CTA | 对应练习/面板开始打开（直坐 HUD / 呼吸 / 问句 UI / Confide） | 练完走现网记录；deck seen 写入 |
| P5 四选每一钮 | 高亮 + 去向与现网四选一致 | 写 `cold-start-goal-seen` 等同现网 |
| **Skip / とばす** | deck 即刻关闭或收起到 Idle；**无**空等 | 写 seen；**不**强制先看完 |
| ? → Why Samatia | purpose 卡关、deck 开 | — |
| Help 情境芯片（PR5） | 对应 KB 详情展开 | — |

---

## 14. 边缘状态（A14）

| 边缘状态 | 预期（含 0–1 秒反馈） |
|---|---|
| overlayBusy（另有 growth 卡） | deck **不得**与第二张冷启动卡同屏；仲裁失败时宁可 delay deck |
| Confide 门闸未就绪 | P4 CTA 禁用或「准备中」；**禁止**点穿 |
| 嵌入模型下载中 | 同上；日语/英语 honest waiting copy |
| Skip 在第一页 | 仍可立刻退出；seen 写入策略与看完 P5 一致（实现 PR 锁一种，Brief 要求：**Skip = 明确放弃故事，不再首装强播**） |
| 已购 / Lifetime | deck 内 **无**付款 CTA；Support 行为不变 |
| 窄屏 | CTA 不得被 Home 指示条挡住；Skip 仍在右上可触 |
| 从 ? 重开 deck 中点 P4 | Confide 仍尊重门闸 |
| PR6 回访句 | 仅 Idle 轻展示；**不**挡首装 deck；频控避免每次启动都弹 |

---

## 15. 验收（系列完工口径）

1. §3 五页 **en/ja** 文案与商店/官网复用稿一致（审计可 grep locale）。  
2. 首装 **仅一条**冷启动叙事路径；**无**「deck 关闭后再弹旧四选卡」双层。  
3. Skip / とばす **全程可点**。  
4. ? 用途卡三语入口可见且打开同源 deck。  
5. KB-EDU-0007–0013 在 Help 可见、Confide 可检索短答、`yin_may_retrieve: true`。  
6. PR5 七芯片齐；PR6 回访句上线且 **未**改 `JOURNEY_LOG_BACKUP_PRIVACY`。  
7. Support / 付款契约测试仍绿。

---

## 16. 开工闸

**PO 书面点头本 Brief**（或「按 task-why-samatia-story-and-7-guides 开工 PR2」）之前，**禁止**写 `focus-tiger/src/**`。口令「立刻开工」**不能**跳过本闸。