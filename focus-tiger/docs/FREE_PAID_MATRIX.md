# Focus Tiger · 功能 × 免费/付费对照表

> **状态：方向锁 / SSOT（2026-08-10；Mind Fitness 划分 2026-11-26）** — 功能×档位×接线差距对账的权威表；产品策略红线仍以 `MVP_PRODUCT_DEFINITION.md` §五为准，本表负责对账与落地差距可视化。  
> **范围**：整理「功能归属 + 文档口径 + 代码接线现状」；**不含**价目表列（$9.99 / $99.99 等默认仍是展示用、未锁定，另处跟踪）。A6 **付费方式备注**可引用已拍板 Stripe Price / 政策价（Pro US$12.99/月；Lifetime AI 加购 US$29.99 一次），不因此把本表改成价目表。  
> **禁止**：改本表任务不改 `FEATURE_CATALOG` / 运行时；改档位先改产品文档再改代码。`companion.addon.lifetime` **禁止**写入 `FEATURE_CATALOG`。  
> **2026-11-26**：下文「Mind Fitness 划分」把用户场景与功能盘点映射到免费 / Premium；**不改运行时**。与现网 B 轨冲突写在「现网差距」，不得把文档当已改代码。

## 权威从属

| 层 | 文件 | 管什么 |
|---|---|---|
| 产品策略 / 红线 | `MVP_PRODUCT_DEFINITION.md` §五 | 双轨心智、免费底线、不卖清单 |
| 工程商业化细则 | `task-briefs/task-tech-direction-v1-shell-monetization.md` | A/B 入口、零耦合、到期降级 |
| 工程 catalog | `src/core/entitlement/entitlementRegistry.js`（`FEATURE_CATALOG`） | featureKey → requiredTier / type |
| 非 catalog SKU | `src/core/entitlement/companionAddonSku.js` | `companion.addon.lifetime`；**禁止**并入上一行 |
| **本表（方向锁 / SSOT）** | `FREE_PAID_MATRIX.md` | 功能×档位×接线差距对账 |

## 心智模型（硬 · 与 #216 对齐）

仍称 **双轨**，**禁止**把 Tea / Lifetime / Membership 说成「三套不同内容层级」：

| 轨 | 含义 |
|---|---|
| **A · Buy Yin a Tea** | 打赏；可选徽章 / 茶室留痕；**不解锁 B 轨**。2026-10-08 起可附赠一张套装外谢礼画（见下段），不因此得到在售套装 |
| **B · 进阶内容解锁** | 深度音效 / 高级表现 / 尊贵徽章 / 进阶仪式等 |

**2026-10-01 · 三分法（原则锁，无运行时）**：这不是第三套 B 轨内容包，也不改上表双轨。阿寅的珍藏 = Earned（寅币，钱买不到）；**Yin's Art Collection** = 购买的 Digital Artwork（只卖美）；请茶 = Supported。禁止把在售艺术品塞进 `#yin-coin-panel`。硬原则见 `PRINCIPLES.md`「钱可以买美，但不能买成长」「三分法」。

**2026-10-08 · 套 / 版 / 请茶谢礼（口径已点头，无运行时）**：在售销售单位是一套 **5 件**，一版 **100 套（500 件）**，卖完停止加印。请茶付清后另得一张**不进在售套**的谢礼画，不编号、不占这 100 套，也不解锁 B 轨。计划：`task-briefs/task-art-collection-limited-sets.md`。现行结账仍是按张，改货架另口令。

B 下两种**付费方式**（同一套进阶权益，不是两套内容层级）：

- **Sanctuary Lifetime** — 一次买断  
- **Yin Membership** — 订阅  

全局规则：**lifetime ∪ subscription 互相覆盖**（**只覆盖 B 轨内容**）。  
**#2634（2026-12-26）**：Sanctuary Lifetime（**US$99.99** 一次）**直接包含本机 Local AI**；Yin Membership 订阅仍**不含**本地智能体。Support 面板收口为 **4 张卡**（Sanctuary Lifetime · Yin Membership · Samatia Pro · Buy Yin a Tea），**$29.99 AI Companion Add-on 第五卡已下架**。下文带日期的 2026-08 / 2026-12-18 段落为当时记录，保留原貌。  
**到期降级**：已生成内容（历史、已解锁纪念物、已播放仪式）永久可看；到期只停「新内容持续解锁」与「进阶功能继续使用」。

**2026-08-25 · Checkout 已接线（`feature/checkout-pro-companion-addon`）**：Support **第四卡 Pro + 第五卡 Lifetime AI Add-on 同批**；`companionEntitlement` 购买门闩；Worker create/confirm + webhook。**待人工测 Stripe Test + Worker redeploy**。下文历史「未接」句保留至合入 develop。

**2026-08-20 补**：上表禁的是第三套 *平行内容包*。**Focus Tiger Pro** 是 Base 的升级档（含 B 轨 + 桌面本地智能体），不是另一套互斥内容。~~现货 Support **仍只三卡**~~ → **2026-08-25** 已扩为五卡（Tea / Sanctuary / Membership + Pro + Add-on，互斥展示）。接线 **第四卡 Pro + 第五卡 Lifetime 加购一起接**，禁止只加第四卡。

**2026-08-20 · 方案 A（Lifetime + 本地 AI）**：已买 **Sanctuary Lifetime** 的用户默认仍**没有**本地智能体。解锁路径 = 一次性加购 SKU **`companion.addon.lifetime`**（**US$29.99** 买断 · Price **`price_1U6GnXFuIhgJPGLiNlXs0IKe`**，**不**按月）——这是将来 **第五卡**，不是「没有第四卡」。**禁止**为此拆 Ultimate Lifetime / 补差价分层（方案 B 延后，待 L1/L2 能力验证）。非 Lifetime / Membership 订阅用户仍走 **Focus Tiger Pro US$12.99/月**（将来 **第四卡**；该数字已于 2026-08-20 用 Stripe Price `price_1U6EB1FuIhgJPGLiuciuX1to` 锁定）。该加购 **不是** `FEATURE_CATALOG` key，**不得**经 `isEntitled` 互覆盖放行。Checkout 未接。

### 本表档位取值

| 取值 | 含义 |
|---|---|
| `free` | 免费；不得付费墙 |
| `tip-only` | A 轨；打赏相关，**非**内容解锁档 |
| `lifetime∪subscription` | B 轨进阶；买断或订阅同等访问 |
| `lifetime-addon` | Sanctuary Lifetime 持有者一次性 DLC；**不**走 `isEntitled` 互覆盖 |

若 catalog 字面 `requiredTier: 'subscription'`，产品档位仍写 `lifetime∪subscription`，并在「Catalog / gate」注明字面值 + 全局互覆盖。

### 「代码落地」取值

| 取值 | 含义 |
|---|---|
| **已接线** | 产品路径会按档位真拦或真放行（含菜单锁 / `isEntitled` 消费） |
| **部分接线** | catalog / gate / UI 有一部分，但消费不全或场景未挂 |
| **未接线** | 文档或 catalog 已定，产品路径尚未按档位拦/放 |
| **不适用** | 无 entitlement key；默认开放或明确非内容 gate |

**读表原则**：勿把「文档说要收费」与「代码已经真的拦了」混为一谈——看「差距说明」列。

---

## Mind Fitness 划分（2026-11-26 · 原则锁 · 无运行时）

> **产业判断**：AI 改变分工之后，人们对自我认同、情绪适应、人际关系、意义感、自主性的关注可能增加。产品长期空间是 **Personal Mind Fitness**（心智适能），**不是**「人类只剩修心」、也 **不是**「AI 取代所有工作」。  
> **商业建议（PO）**：基础日常觉察和部分练习免费；Premium = 个性化 AI 成长伙伴、长期成长记录与深度回顾、系统化心智成长课程与练习计划；未来可加高质量哲学 / 智慧 / 生活实践内容。  
> **硬原则**：不把用户的情绪脆弱当成收费机会。尤其不得用付费墙挡住：情绪安慰、危机帮助、基本自我觉察。  
> **与既有红线怎么并存**：「钱可以买美，但不能买成长」管的是 **禁止卖进度 / 加成 / 核心练习门槛**。Premium 卖的是 **更深的工具、课程与场域**，不得卖「付费才算练过 / 才长得更快」。免费用户仍须能完整、温暖、安全地练下去。

### 一刀切判定（先用这四问）

新增或改档位时，按顺序问：

1. **此刻是否脆弱？** 危机、求助、情绪安慰、基本觉察 → **必须 `free`**。  
2. **是否核心练习？** Sit / Arrival / Breath / Honesty / Recover / 基础 Reflection / 基础 Journey → **必须 `free`**。  
3. **是否卖进度？** 成长阶段、莲花、练习计入、补登特权、分数/更快升级 → **禁止收费**（C 轨寅币也买不到 B）。  
4. **剩下的才可进 Premium**：个性化生成式陪伴、系统化课程计划、深度回顾与跨端无缝、进阶场域（深库音效 / 节日氛围 / 成套仪式配方）、艺术品与请茶。

### 表 0 · 按用户工作（Mind Fitness 五维）

| 用户工作 | 免费（不得付费墙） | 可进 Premium | 明确不卖 |
|---|---|---|---|
| **自我认同** | 基础陪伴 Idle、成长旅程「您在这里」（不打分）、练习徽章随练增长、诚实补登 | 个性化 AI 伙伴记住偏好与长期叙事（须同意；桌面生成） | 人格标签、疗效声称、「只有我懂你」 |
| **情绪适应** | Arrival 觉察、Breath、落地练习、走神点头、觉察一句 / Thought Drop 固定句、倾诉语料倾听、危机转介 | 成套「工作转换 / 晨间」仪式配方、深库音效场域 | 付费才能缓过来；心理分析 / 情绪趋势打分 |
| **人际关系** | 安静同坐、专注小圈基础、请人坐旁边、社区外链 | （未来）高质量共修内容课；**不**用会员买「更像朋友」 | 付费社交地位、FOMO 群组 |
| **意义感** | Daily Wisdom 基础句、Quiet Line、坐下一问、静思印（练出来的） | 系统化哲思课、策展内容库、艺术品收藏（买美） | 用钱买纪念印 / 成长阶段 |
| **自主性** | 自选时长、三种陪伴方式、Rise 不强迫坐满、本地导出、免费云快照防丢失 | 多端无缝同步、系统化练习计划、桌面本地智能体 | 不付费就衰败 / 记录被撤回 |

### 表 C · 按功能盘点（`user-journey/功能盘点表.md`）

| 功能（盘点名） | Mind Fitness 档 | 现网工程档 | 备注 |
|---|---|---|---|
| 与阿寅同坐 / 选时长 / 起身 | 免费核心 | `free` 已接线 | 核心练习 |
| 呼吸练习 / 落地练习 / 到达练习 / 结束后三问 | 免费觉察 | `free` 已接线 | 部分练习免费 |
| 我们怎么坐 / 走神点头 / 轻触回神 | 免费适应 | `free` 已接线 | 情绪适应底线 |
| 诚实补登 | 免费核心 | `free` 已接线 | 禁止卖补登特权 |
| 旅程本 / 七日小格 / 成长旅程 / 练习观察纸 / 莲花 | **免费基础记录** | Journey `free`；上限免费/付费统一 30（有意） | Premium 只可加 **深度回顾**（更长档案、跨期叙述、AI 协助回顾），**禁止**卖「无限历史」当唯一差异、禁止卖阶段 |
| 觉察一句 / Thought Drop | 免费基本觉察 | 无付费 gate | 开门层；禁止付费才觉察 |
| 和阿寅聊聊 · 危机转介 / 安全句 / 求助行 | **永远免费** | 安全线；不走 Checkout | 即使 Pro 未购、入口未对客默认开，危机路径不得收费 |
| 和阿寅聊聊 · 语料倾听 / 产品短答 | 免费倾听（入口打开时） | 检索路径；非 Pro | 情绪安慰不得收费 |
| 和阿寅聊聊 · 桌面个性化生成 + 个人记忆 | **Premium · AI 成长伙伴** | Pro / `companion.addon.lifetime` | 现网 Checkout 曾关闸；政策仍此档 |
| 引导冥想 | **部分免费**；系统课表可 Premium | 现网课次 **未设付费墙** | 保留入门课免费；以后系统化课表/计划再进 B 或 Pro，须先改本表再改 catalog |
| 晨间 / 情绪复位 / 工作转换仪式 | **Premium 课程计划**（成套配方） | `lifetime∪subscription` 已接线 | **文案红线**：不得暗示「付费才能情绪复位」。免费侧已有 Breath / 落地 / Arrival。推荐对外强调「成套日程与场域」，不强调「付费安慰」 |
| 自定义 Ritual / My Practices（F-020） | **Premium**（PO 2026-12-18：必须收费） | 未接线（无权限键） | 已上线；真正的长期忠实深度用户才需要 |
| 每日一句 | 免费句；印花可 B | `content.daily-wisdom` free | 未来哲思深库可另开 B 内容 key |
| 一天五个时刻 / 坐下一问 | 免费意义入口 | 无付费 gate | 系统化课计划另立 |
| 深度氛围乐全库 | Premium 场域 | `ambient.deep.play`；免费 5 首 | 免费子集须保持完整可练 |
| 节日氛围 | Premium 场域 | `theme.seasonal.access` | 时段美学，非纪念物 |
| 寅币与珍藏 | 练出来的（C） | 无 `isEntitled` | 钱买不到成长 |
| 阿寅的艺术收藏 | 买美（货架） | 独立 SKU | 三分法 |
| 请茶 | A 轨感激 | `tip-only` | 不解锁 |
| 用邮箱保存旅程 / 本机备份 | 免费防丢失 | 免费快照 | 多端无缝 = B（未接线） |
| 壁纸 / 正念剧场 / 保持联系 / 帮助中心 | 免费赠品或基础设施 | `free` | 帮助与危机说明不得收费 |
| 安静同坐 / 专注小圈 | 免费关系底线 | 已上线 | 禁止付费才能「不孤单」 |
| 电脑版窗口 / 热键 / 击键节奏 | 壳能力；默认不卖核心练习 | 条件·电脑版 | 本地智能体仍走 Pro/加购 |
| 记到健康 | 免费可选 | 已上线快捷指令 | **禁止**写成 v1 付费权益 |

### 表 D · 按用户场景（`SCENARIO_TESTS.md`）

| 场景 | 用户在干什么 | 免费 / 收费 |
|---|---|---|
| A 第一个早晨 | 到场、选怎么坐、基础同坐 | **免费** |
| B / X / X2 | 走神回来、主动回神、摸头 | **免费**（情绪适应） |
| C | 中途起身 + 基础回顾 | **免费**；禁硬推销 |
| D | 诚实补登 | **免费** |
| E / F | 离开 / 跨工具 | **免费** 自主性 |
| G / W / AX | 语言、简介、帮助、隐私 | **免费** 基础设施 |
| O / Z / AV | 本周小格、旅程本、您在这里 | **免费基础记录** |
| P | 轻提醒 | **免费** |
| Q | Support 三/四卡 | **入口**；Tea 不解锁；B / Pro 在此发生 |
| S | 首页呼吸 | **免费** |
| T | 选时长 | **免费** |
| U | 剧场 / 静语 / 壁纸 | **免费赠品** |
| V | 久别欢迎 | **免费** |
| Y | 五个时刻罗盘 | **免费** |
| AC | 寅币珍藏 | **练出来**；禁止现金买 B |
| AE / AS / AL | 倾诉、路由、回顾陪伴 | **危机+倾听免费**；生成式伙伴 = Premium |
| AF | 到场信号 | **免费**观察账；禁止卖情绪报表 |
| AG | 个人记忆 | **Premium 伙伴能力**（同意后）；危机仍免费优先 |
| AI | 备份恢复 | **免费防丢失** |
| AJ | 通讯留资 | **免费**；不挂钩解锁 |
| AM–AR / AU | 同坐、小圈、请坐旁边 | **免费关系底线** |
| AW | 艺术品 | **买美** |
| 仪式菜单（TRACKER / 盘点） | 成套晨间/复位/转换 | **Premium 课程计划**（见上表文案红线） |
| Ambient 深库（TRACKER） | 听更深的场域 | **Premium**；试听允许 |

### 现网差距（政策已写、代码未改）

1. **「情绪复位」仪式名称 vs 脆弱原则**：现网 `ritual.emotional-reset.access` 仍 B 锁。政策：**不立刻改成免费**（避免掏空 B），但对外须改口，且免费侧 Breath / 落地 / Arrival 必须一直可走。若 PO 要求「复位」二字不能出现在锁项上，另开口令改文案或改 catalog。**2026-12-18 PO 确认**：情绪复位仪式继续收费，不改成免费；对外文案红线不变。  
2. **引导冥想**：政策「部分免费 + 系统课表 Premium」；现网全部未锁。在加锁前须先定入门课名单。**2026-12-18 PO 同意**：引导冥想入门继续免费；以后若要给系统课表收费，先改书面口径，再改代码。  
3. **深度回顾**：政策允许 Premium 加长档案 / AI 回顾；现网 Journey 免费/付费同一 30 天上限（有意）。未立项前 **禁止**把 30 改成付费更高。  
4. **AI 成长伙伴**：政策 = Pro / Lifetime 加购；现网 Checkout 曾关闸、对客新购暂停（盘点 C6）。**2026-12-18 PO 说明**：Local AI 自动生成答复已禁用，Pro 和 AI 加购因此同步禁用（详见 A6 补录）。  
5. **本表此次只加映射，不改 `FEATURE_CATALOG`。**
6. **自定义 Ritual / My Practices（F-020）**：2026-12-17 已上线。**PO 2026-12-18 拍板必须收费**（真正的长期忠实深度用户才需要）。现网 `src/core/customRitual/*`、My Practices 菜单与库面板**未上锁**，待后续代码 PR 接线（推荐归 B 轨：Sanctuary Lifetime ∪ Yin Membership，与三条进阶仪式同档；上锁前由 PO 定起步模板可见性与已建练习到期回看口径）。

---

## 表 A · 功能 × 档位 × 接线现状

### A1 · 免费底线（不得付费墙）

| 功能 / 资产 | 产品档位 | 付费方式备注 | Catalog / gate | 文档口径 | 代码落地 | 差距说明 |
|---|---|---|---|---|---|---|
| Yin 陪伴 / 基础 Idle（闭目呼吸→眨眼） | `free` | — | 无 key（主线默认） | 不得付费墙 | **已接线** | 主线开放；无付费门 |
| Arrival Practice | `free` | — | 无 key | 不得付费墙 | **已接线** | — |
| Focus Timer / Sit→Focusing / Rise | `free` | — | 无 key | 不得付费墙 | **已接线** | — |
| Honesty Check-in | `free` | — | 无 key | 不得付费墙 | **已接线** | — |
| 每日首次庆祝 / 轻完成反馈 | `free` | — | 无 key（庆祝主路径） | 不得付费墙 | **已接线** | — |
| Basic Reflection（结束反思 + 共鸣短句） | `free` | — | 无 key | 免费；禁 AI / 付费 CTA | **已接线** | — |
| Breath Practice（首页左球） | `free` | — | 无 key | 与进阶仪式分立；免费 | **已接线** | — |
| Journey Log（基础 · D′） | `free` | Daily Card 存图亦免费 | `journey.log`（free / persistent） | 免费基础留痕 | **部分接线** | UI/store 已合。**Daily Card** Brief `task-journey-daily-card.md`。**上限：免费/付费统一 30（有意取舍，不做付费更高上限）**；永久档案靠 Save image；B 勿卖「无限历史」。云端兜底见下行「练习记忆 · 云端快照备份」 |
| 练习记忆 · 云端快照备份 / 恢复（防丢失） | `free` | **非** B 内容解锁；邮箱 OTP + practice-backup deviceToken | Brief + Worker `PRACTICE_BACKUP_KV` | A 档静默整包快照（6 key）+ 空库恢复；关闭=删云端 | **已接线** | **#272** tip `a195584`；生产 Worker redeploy Version `f9755950-49c9-4677-99d6-76fd2d9d7012`（含 `PRACTICE_BACKUP_KV` / `OTP_KV`）。**2026-08-13**：生产已补 `RESTORE_OTP_PEPPER` + `RESEND_API_KEY`；用户书面绑邮箱收到码且 Enable 成功（非关单）。未绑/未同意=无兜底。TRACKER 仍待空库恢复 / 关备份。 |
| Daily Wisdom（每日一句） | `free`（基础句）+ B 可叠静默印花 | 印花 = lifetime∪subscription | `content.daily-wisdom`（free / ongoing） | 免费句；Sanctuary 印花委婉 | **部分接线** | `resolveTodayWisdom` 内已 `isEntitled`；**Phase A 已挂 Reflection 底**；Phase B 印花未做。Brief：`task-daily-wisdom-reflection-mount.md` |

| MilestoneGlow 播放记账 | `free` | — | `milestone.glow.played`（free / persistent） | 免费里程碑表现 | **部分接线** | catalog 有；产品 Glow 路径已存在；ownership 是否处处 claim 视实现，非 B 门 |

### A2 · A 轨 · Buy Yin a Tea（打赏 · 不解锁）

| 功能 / 资产 | 产品档位 | 付费方式备注 | Catalog / gate | 文档口径 | 代码落地 | 差距说明 |
|---|---|---|---|---|---|---|
| Tip / Tea Checkout | `tip-only` | 一次性 tip；可多次 | `tipJarGate`（**非** FEATURE_CATALOG） | A；不解锁内容 | **已接线** | Unlock UI + Worker；与 Sanctuary 零耦合 |
| 善意徽章（Tea） | `tip-only` | 打赏后按练习授枚 | tip `badgeIds` | 可选纪念；不解锁 | **已接线** | 与 Sanctuary 章视觉分立 |
| Tea Log / 再 tip 致谢动画 | `tip-only` | — | tip schema | 情绪反馈 | **已接线** | — |
| Support Yin Modal · Tea 卡 | `tip-only` | 入口 | Support Modal | 统一入口之一 | **已接线** | 场景化请茶气泡见下（增长 UX，非 B 缺口） |
| 场景化请茶气泡 | `tip-only` | 入口 | ContextualTeaTipBubble | 达标 / 里程碑轻气泡 → TipJar | **已接线** | 本地日一次；可忽略；不挡主路径；不解锁 |

### A3 · B 轨 · 进阶解锁（Lifetime ∪ Membership）

> Catalog 字面多为 `requiredTier: 'subscription'`；产品档位一律 `lifetime∪subscription`（全局互覆盖）。

| 功能 / 资产 | 产品档位 | 付费方式备注 | Catalog / gate | 文档口径 | 代码落地 | 差距说明 |
|---|---|---|---|---|---|---|
| Sanctuary Lifetime Unlock UI / Checkout | `lifetime∪subscription` | **买断 SKU** | `sanctuaryEntitlementGate` → entitlement lifetime 信号 | B 买断方式 | **已接线** | 支付/UI 已合；**≠** 下游 Ambient 已按锁消费 |
| Yin Membership 订阅产品化 | `lifetime∪subscription` | **订阅 SKU** | entitlement `subscription` cache + `membershipCheckout` + cloud provider | B 订阅方式；v1 纳入 | **部分接线** | Checkout / confirm / OTP verify / Unlock UI Manage / Support 卡已接；成功页写 entitlement cache。续费/取消 webhook（Prompt 9）+ provider/Portal（Prompt 10 · **#240 已合 tip `755d465`**）；**生产 redeploy** 待 Resend/OTP secrets；须 `STRIPE_MEMBERSHIP_PRICE_ID` + 真实 `MEMBERSHIP_KV` / `OTP_KV` |
| 统一 entitlement gate 地基 | `lifetime∪subscription` | 互覆盖引擎 | `src/core/entitlement/` | 正式产品决定 | **部分接线** | 单测 + mock 已合；**多数产品 UI 未统一改读** `isEntitled`（仪式菜单除外） |
| Morning Ritual（进阶） | `lifetime∪subscription` | Lifetime 或 Membership | `ritual.morning.access`（字面 subscription / ongoing） | B | **已接线** | Idle ⋯/抽屉 Rituals 行 `isEntitled` 锁；未授权 disabled |
| Emotional Reset Ritual | `lifetime∪subscription` | 同上 | `ritual.emotional-reset.access` | B | **已接线** | 同上 |
| Work Transition Ritual | `lifetime∪subscription` | 同上 | `ritual.work-transition.access` | B | **已接线** | 同上 |
| 自定义仪式「我的练习」（F-020） | `lifetime∪subscription` | 同上 | `ritual.custom.access`（字面 subscription / ongoing） | B；到期只读可看、防丢失备份仍免费 | **已接线** | 菜单可带锁标但仍打开库；未购拦新建/编辑/复制/开练并跳 Membership；删除自建项仍可用 |
| 仪式完成 → history / memento / copy / sfx ownership | `lifetime∪subscription` | 到期后 persistent 仍可看 | `ritual.*.history|memento|copy-unlocked|sfx-unlocked`（字面 subscription / persistent） | 到期降级策略 | **部分接线** | 完成时 `claimFeatureOwned` 已写；**独立「回看历史/纪念物」产品 UI** 是否齐全另计；无 entitlement 时无法新开仪式 |
| 深度音效全库（`ambient.deep.play`） | `lifetime∪subscription` | 免费温暖子集 **5** 首：`singing-bowl`（Mer-Ka-Ba）· `divine-life-society` · `somnia-variation-3` · `dreamland` · `frozen-in-love`；其余内置曲 B；用户自传仍免费 | `ambient.deep.play`（字面 subscription / ongoing） | B 核心权益之一 | **已接线**（#251）+ **15s 试听**（`feature/ambient-deep-audition-15s`） | Gate：`ambientEntitlement.js` + `setTrack` 硬拒 + 面板锁行。**试听**：未授权点 Deep → 约 15s（`?ambientAuditionMs=` 可缩短）→ fade out → 可忽略 Unlock 提示；**不**持久 preferred=deep；零 tip 耦合 |
| 进阶每日解锁内容（`content.advanced.daily-unlock`） | **已废止（PO 2026-12-18）** | — | 已删除 | **已废止** | **已删除** | PO 2026-12-18 废止；catalog 占位已删；无产品消费者 |
| Sanctuary 尊贵徽章 | `lifetime∪subscription` | 付费/preview 起授 | Sanctuary `badgeIds`（非 FEATURE_CATALOG key） | B | **已接线** | Idle `#yin-tip-kindness-badges`：Lifetime **或** Membership 起授 ≥3（`idlePracticeBadges`）；**不**把 Sanctuary SKU `unlocked` 标真。**页面左下角 Enso**：`#yin-sanctuary-enso-mark` 已接线（lifetime∪subscription；零 tip；Focusing 淡化；装饰层不开店） |
| Support Yin Modal · Sanctuary 卡 | `lifetime∪subscription` | 买断入口 | Support → Sanctuary Checkout | B 入口 | **已接线** | — |
| Support Yin Modal · Membership 卡 | `lifetime∪subscription` | 订阅入口 | Support → Membership Checkout | B 入口 | **已接线** | 与 Sanctuary / Tea 并列；展示图暂复用 Sanctuary preview |
| 节日主题引擎（Seasonal Theme） | `lifetime∪subscription` | Lifetime 或 Membership；官方节日 `subscriberOnly: true` | `theme.seasonal.access`（字面 subscription / **ongoing**） | B；时段氛围非纪念物 | **部分接线** | catalog + 引擎 + Phase 3 UI **已合 #238**（wash + 一日一句）；总开关开 / 圣诞节 `contentReady=true`；**未购无主题**；无新 PNG 姿态 |
| 练习记忆 · 多端无缝同步（主动跨端体验） | `lifetime∪subscription` | Sanctuary Lifetime 或 Membership；**≠** 免费 A 档快照兜底 | 待立项（近实时 / 多端一致；须冲突策略） | B 档 = 「体验更好」；手机↔平板等无缝陪伴记忆 | **未接线** | **文档拍板已合 develop（#266 tip `4698348`）**。排在免费快照备份之后；合理性/可行性评估过关再排期。**禁止**把「防丢失」塞进付费墙；亦**禁止**把完整无缝同步默认做成全体免费基础设施（经济可持续）。身份仍复用邮箱 OTP，**不做**匿名 device id 跨端 |

### A4 · 增长赠品（当前按免费）

| 功能 / 资产 | 产品档位 | 付费方式备注 | Catalog / gate | 文档口径 | 代码落地 | 差距说明 |
|---|---|---|---|---|---|---|
| Digital Wallpapers | `free` | — | 无付费 gate | 免费赠送 | **已接线** | 禁止付费门 |
| Quiet Line（签文存图） | `free` | — | 无付费 gate | 增长包免费 | **已接线** | 与 Daily Wisdom 分池 |
| Zen Cinema / YouTube 入口 | `free` | — | 无付费 gate | 增长包免费 | **已接线** | — |
| Stay in touch / Newsletter | `free` | 可选留资；非账号 | 无付费 gate | 增长；不挂钩解锁 | **已接线**（Worker `fb568e27` 含 await 欢迎信） | 本地只记 `submitted`；名单在 `NEWSLETTER_KV`；退订同批。无 Cloud 时 mock。群发未接线。2026-08-15 用户书面：欢迎信已收到（一封曾进垃圾箱；无 `welcomeSentAt` 再提交会重发）。**2026-08-16**：再提交 + Dashboard `newsletter:v1:{email}` — **测试 OK**；`RB-20260815-L394` 已关 |
| 用户上传氛围乐 | `free` | — | 无付费 gate | v1 必交付；非 Sanctuary 门槛 | **已接线** | 不得因未购 B 禁用上传主路径 |
| 电子书 ②A 免费下载 | `free` | — | — | 延后排期 | **未接线** | 产品延后，非付费墙项 |
| 电子书 ②B 练习解锁 | — | — | — | **已取消** | **不适用** | 勿复活 streak/练习解锁 |

### A5 · C 轨 · 寅币（练习货币 · 不解锁 B）

> **方向锁（2026-08-20）**。内部名 Focus Coins；货币对外 **寅币**；个人中心 **Yin's Collections / 阿寅的珍藏**。权威：`FOCUS_COINS.md`。**不是**第三档付费，**不是** `requiredTier`。

| 功能 / 资产 | 产品档位 | 付费方式备注 | Catalog / gate | 文档口径 | 代码落地 | 差距说明 |
|---|---|---|---|---|---|---|
| 寅币钱包 / 发点 | `free` 练习所得 | **禁止**请茶或会员充点 | **无** FEATURE_CATALOG key；禁止 `isEntitled` 读余额 | 只在入账完成时发；Honesty 半额+日限 1 次 | **L1 完成钩子已合 #338**；`?focusCoins=0` 关闸 | Brief `task-focus-coins.md`。不进练习备份 6 key |
| 兑换：清供器物卡（旧 8 id） | 练习兑换 | **不可现金购买** | 抽屉 `FOCUS_COIN_CURIO_SHOP_IDS`；catalog 另留 `title.long-sitter` / `collection.*` / `gesture.*` | 花园自动；珍藏结缘；禁止叠 PNG | **L3 抽屉已接线**（`#yin-coin-panel`；清供 8；抬头浮雕币标 + 余额小 icon；SKU 卡面为 collection-objects 透明图）；叠层滤镜已拆 | `bundle.sumeru-seat` = 360 点 **且** `lifetimeMinutes ≥ 600`；不可现金 / 会员跳过 |
| 用寅币换 B 权益（仪式 / Deep Ambient / Seasonal / 多端同步 / Enso / 付费章包等） | — | — | — | **禁止** | **不适用** | 对照表 A3 逐条排除；见 `FOCUS_COINS.md` §3 |

### A6 · Focus Tiger Pro（B 轨升级 + 桌面本地智能体）+ Lifetime AI 加购

> **#2634 现行口径（2026-12-26）**：Sanctuary Lifetime（US$99.99）直接包含本机 Local AI，`isCompanionEntitled()` 认可 Sanctuary Lifetime；Support 面板为 **4 张卡**（Sanctuary Lifetime · Yin Membership · Samatia Pro · Buy Yin a Tea；Pro 卡仍按既有规则在已拥有时隐藏），**$29.99 AI Companion Add-on 第五卡已从 Support 面板移除**。免费用户另有前 3 次本机 Local AI 试用。下表第 5 行与本节带日期的旧口径为历史记录。

> **方向锁（2026-08-20）**。Stripe 名 **Focus Tiger Pro** / **Focus Tiger Base**。Lifetime 加购 SKU **`companion.addon.lifetime`**。权威：`task-desktop-on-device-companion.md`。**Checkout 已接线（2026-08-25 · 待合 develop + 人工测 + Worker redeploy）。**  
> **谁走哪条**：已买 Sanctuary Lifetime → 一次性 **`companion.addon.lifetime`**（US$29.99 · 将来第五卡）；未买 Lifetime（含仅 Membership / Base）→ **Pro US$12.99/月**（含 B 轨 + 本地智能体 · 将来第四卡）。两条路径都仍受 Electron + 宽屏 + 非低配使用门槛约束。  
> **五产品对照（2026-08-20 用户书面纠正）**：Dashboard 现有 5 个产品。**不要**按截图从上往下把 Sanctuary / Tea 当成新卡——那两张已经是现货三卡。接线时 **不止第四卡，也必须第五卡**（Price ID 已记）。Sanctuary「2 prices」、Tea「3 prices」= Dashboard 历史价，**不是**新卡。

> **2026-12-18 · PO 说明（补录现状）**：Local AI 自动生成答复已禁用，**Pro（第四卡）和 Lifetime AI 加购（第五卡）因此同步禁用**，暂停对客新购。此前这层因果只记在 [`TASKS.md`](./TASKS.md) 与 [`task-entries/pro-addon-checkout-restore.md`](./task-entries/pro-addon-checkout-restore.md)（「`pro-addon-checkout-restore` · 搁置 · PO 2026-11-19 关闭自由生成，暂停 Pro / 陪伴加购新结账」）；自由生成关闭本身见 [`NOTICING_ONE_LINE.md`](./NOTICING_ONE_LINE.md)（PO 2026-11-19 路线 X：「3 桌面自由生成：本锁关闭」）。实现闸：客户端 `supportPaidCardPresentation.js` `PLAN_A_OPTION1_STOP_NEW_CHECKOUT = true`、`companionAddonSku.js` `mayOfferCompanionLifetimeAddon` 返回 false、Worker `cloud/src/lib/planAOption1NewCheckoutDisabled.ts` 缺 env 默认拒绝（生产 Pro/加购新结账返回 410，见 `INFRA_SNAPSHOT.md`）。恢复对客新购须 PO 新的书面点头；政策档位仍属 Premium · AI 成长伙伴。

| Support 卡序 | Stripe 产品 | Price | 现货 |
|---|---|---|---|
| 1 | Yin's Sanctuary | 已接 `STRIPE_SANCTUARY_PRICE_ID` | **是** |
| 2 | Focus Tiger Base（应用内 Yin Membership） | 已接 `STRIPE_MEMBERSHIP_PRICE_ID` | **是** |
| 3 | Buy Yin a Tea | 已接 `STRIPE_PRICE_ID`=`price_1U4nanFuIhgJPGLidoTdxobW` | **是** |
| **4** | Focus Tiger Pro | `price_1U6EB1FuIhgJPGLiuciuX1to` | **已接**（2026-08-25） |
| **5** | Focus Tiger: AI Companion Add-on | `price_1U6GnXFuIhgJPGLiNlXs0IKe` | **已下架**（#2634，2026-12-26：Support 不再展示第五卡；Sanctuary Lifetime 直接含本机 Local AI） |

| 功能 / 资产 | 产品档位 | 付费方式备注 | Catalog / gate | 文档口径 | 代码落地 | 差距说明 |
|---|---|---|---|---|---|---|
| Focus Tiger Base（应用内 Yin Membership） | `lifetime∪subscription` | Stripe **US$6.99/月** | 现货 `STRIPE_MEMBERSHIP_PRICE_ID` | B 轨订阅；**不含**本地智能体 | **部分接线** | Dashboard 已改名 Base；应用内文案未改 |
| Focus Tiger Pro 订阅（将来 **第四卡**） | B 轨 **加上** 本地智能体 | Stripe **US$12.99/月** · Price **`price_1U6EB1FuIhgJPGLiuciuX1to`**（**已锁定**，非待再议数字） | **无** Checkout 路由；禁止现在售卖「能聊的 AI」 | Pro **包含** Base 那套 B 轨 + 合格 Electron 上的端侧生成；**给非 Lifetime 用户** | **Price ID 已记文档**；**未接线** | L2 fallback 已接线，关单能聊未过。Support 现货仍三卡。**一旦接线须与第五卡同批**，禁止只加第四卡。买可走 Web（能聊后再接）；用模型仍仅 Electron + 宽屏 + 非低配。Safari / 无 Electron 壳 **没有**本地 AI |
| AI Companion Add-on（Lifetime DLC · 将来 **第五卡**） | `lifetime-addon` | **US$29.99 一次** · Price **`price_1U6GnXFuIhgJPGLiNlXs0IKe`**；SKU **`companion.addon.lifetime`**；与 Sanctuary 主 SKU `yin-sanctuary-lifetime` **分开** | **禁止**写入 `FEATURE_CATALOG`；**禁止** `isEntitled` 放行；**无** Checkout 路由 | 已买 Lifetime 的用户一次性永久解锁桌面本地智能体；**不**按月；**不必**再买 Base | SKU 常量 `companionAddonSku.js`；Price ID **已记文档**；**Checkout 未接** | 方案 A（2026-08-20 书面改价，取代 #359「另订 Pro / 不要开加购」）。**不**拆 Ultimate Lifetime / 补差价（方案 B）。**是第五卡，不是「无第四卡」。** 无 storage key。仅 Lifetime 持有者可被提供该加购。接线须与第四卡 Pro 同批 |

---

## 表 B · 明确不卖 / 不做（防回潮）

下列**不得**因「可收费」自动进入付费清单或路线图。权威：`MVP_PRODUCT_DEFINITION.md` §五；商业化 Brief。

| 项 | 姿态 | 否决 / 约束要点 | 权威出处 |
|---|---|---|---|
| AI Focus Coach / AI reflection | **不进路线图** | 非陪伴卖点；隐私与观察式文案冲突 | MVP §五「不应因可收费…」；#216 拍板红线不变 |
| 情绪趋势 / 心理分析 / 成长评分 | **不进路线图** | 禁止评判人格与「真假专注」 | MVP §五 / 隐私承诺 |
| 复杂专注报表 | **不进路线图** | 数据是配角 | MVP §五 |
| 多角色收集 / 随机奖励 / 付费加速 | **不做** | 焦虑与街机化 | MVP §五；PRINCIPLES |
| 以连续 365 天为前提的成长路线 | **不做** | 禁止断签/连续作解锁 | MVP §五；商业化红线 |
| 大换装系统（常驻换装柜 / 用户自选衣柜） | **不做（v1）** | **≠** 节日主题引擎；Seasonal Theme（B）是时段氛围，允许 | monetization Brief §2.2；`task-seasonal-theme-engine-v1` |
| Apple Health / Widget 写成 v1 付费权益 | **不做（v1）** | 健康非 v1；纯 Web 不可用 | MVP §五；Brief |
| A tip 解锁 B 内容 | **禁止** | Gate 零耦合 | Brief §2.6 |
| A→B 请茶送 24h 体验卡 | **非 v1** | 阶段 2 候选 | Brief §2.8 |
| UGC Pro Pass 社区订阅 | **默认不做** | ≠ Yin Membership；无账号 / 平台复杂度 | PROCESS UGC Backlog |
| 抽奖 / 稀缺倒计时 / FOMO | **禁止** | 商业化红线 | MVP §五 |
| 寅币兑换 B 轨效率/场域权益 | **禁止** | 练习货币 ≠ 会员；不得续期 `ongoing` | `FOCUS_COINS.md` §3；本表 A5 |
| 付费才能获得危机帮助 / 安全转介 | **禁止** | 情绪脆弱不得变现 | 本表 Mind Fitness；PRINCIPLES |
| 付费才能获得基本自我觉察（Arrival / Breath / 觉察一句 / 落地） | **禁止** | 同上 | 本表 Mind Fitness |
| 付费才能获得基础情绪安慰（语料倾听、固定观察句） | **禁止** | 与「生成式个性化伙伴」分开；后者可 Premium | 本表表 0 / 表 C |
| 用钱买成长阶段 / 莲花 / 练习计入 | **禁止** | 钱可以买美，不能买成长 | PRINCIPLES |

---

## 差距摘要（文档已定收费 / 占位 ≠ 代码真拦）

优先对照排期用（非完整 Backlog）：

1. **Ambient Deep 15s 试听** — Gate #251 已合。  
2. **`content.advanced.daily-unlock`** — **PO 2026-12-18 同意废止**；**已从 catalog 删除**（无消费者）。  
3. **自定义 Ritual / My Practices（F-020）** — PO 2026-12-18 定必须收费；现网未上锁（见「现网差距」第 6 条）。  
4. **Yin Membership 订阅 Checkout** — create/confirm/OTP verify + Unlock UI Manage + cloud provider/Portal（**#240 已合 tip `755d465`**）；生产 redeploy 待 Resend/OTP secrets。  
5. **统一 `isEntitled` 全面替换散落 gate** — 地基有；进阶仪式 + Ambient 深库 + Seasonal 已用。  
6. **Daily Wisdom → Reflection + 静默印花** — Brief `task-daily-wisdom-reflection-mount.md`（Phase A/B 拆分）。  
7. **Journey Daily Card（Save image）** — Brief `task-journey-daily-card.md`；**Log 上限免费/付费统一 30（有意）**。  
8. **Sanctuary Enso Mark（页面左下角）** — **已接线** `#yin-sanctuary-enso-mark`（Brief `task-sanctuary-enso-mark.md`）。  
9. **付费转化路径梳理（获客向）** — Backlog：试听后 Unlock、锁项价值展示时刻等——勿让「经济可持续」只剩老用户彩蛋。  
10. **节日主题引擎 `theme.seasonal.access`** — Phase 3 UI **已合 #238**（wash/whisper）；仍无独立锁项菜单；**未购不应用**。  
11. **付费 · 意愿漏斗本地统计** — **已合**（#255；`MONETIZATION_INTENT_FUNNEL.md`；实验室面板）。**2026-08-20** 加 `layout=tea-first|sanctuary-first`。
12. **付费 · 意愿漏斗 opt-in 回传** — **已合**（#262 tip `582e79f`；Privacy 明示同意；默认关；`POST /api/monetization-funnel-ingest`）。layout 上云须 ingest 白名单 + **生产 Worker Redeploy**；**不是**练习备份。Brief `task-support-funnel-layout.md`。
13. **练习记忆 · 云端快照备份 / 恢复（免费 A）** — #266 政策；**#272 已合** tip `a195584`（6 key 整包；关闭=删云端）；生产 Worker 已 redeploy（`f9755950-…`）；**OTP secrets 已补**（2026-08-13 用户书面绑邮箱收码 + Enable 成功；非关单）。TRACKER 仍待空库恢复 / 关备份。
14. **练习记忆 · 多端无缝同步（B · 可后排）** — 文档已合（#266）；运行时未接线；勿与免费快照兜底混为一谈。
15. **寅币（C · 练习货币）** — 方向锁 2026-08-20（清供 8 + 铁律）；L0–L3 已合。抽屉 = 清供器物卡。**禁止**用点满足 `isEntitled`。**禁止**改/盖序列帧。
16. **Focus Tiger Pro（将来第四卡）** — Stripe Price 已记；**Checkout 未接**。Pro **包含** Base（B 轨）+ 本地智能体。L2 fallback 已接线，关单能聊未过。禁止现在改 Support 三卡。接线时须与第五卡同批。  
17. **`companion.addon.lifetime`（将来第五卡）** — 政策 SKU + Stripe Price **`price_1U6GnXFuIhgJPGLiNlXs0IKe`** 已记；**Checkout / storage 未接**。Lifetime 主 SKU 仍不含本地智能体。禁止把该 id 写入 `FEATURE_CATALOG`。接线时须与第四卡 Pro 同批。
18. **Mind Fitness 映射（2026-11-26）** — 表 0 / 表 C / 表 D 已写入；**无 catalog 改动**。情绪复位文案、引导冥想分层、深度回顾立项见「现网差距」。

**已相对对齐的 B 面**：三进阶仪式菜单锁 + 完成 claimOwned；Sanctuary Unlock UI；尊贵徽章授予；tip↔Sanctuary 零耦合；**Ambient 深度曲 `isEntitled('ambient.deep.play')`（免费 5 首温暖子集）**。

**阶段原则（2026-08-11）**：产品已非「只验证 MVP」心态；经济可持续见 `PRINCIPLES.md`——假收费与无付费动机设计须优先避免。

---

## 维护约定

1. 改「谁免费 / 谁进 B」→ 先 `MVP` / Brief，再改本表，最后改 `FEATURE_CATALOG` 与消费者。  
2. 接线状态随合入 PR 更新「代码落地」「差距说明」；禁止只改代码不改表。  
3. **本表已为方向锁 / SSOT**（2026-08-10 书面确认升格）；改档位或接线口径须同步本表，不得只改代码或旁注。  
4. 价格、具体曲目/动画分层名单：**不**写入本表价目列。A6 已拍板的 Stripe / 政策价写在「付费方式备注」，改价先改 Brief + 本表 A6，再改代码常量。

## 相关索引

- `MVP_PRODUCT_DEFINITION.md` §五  
- `user-journey/功能盘点表.md`（表 C 来源）  
- `SCENARIO_TESTS.md`（表 D 来源）  
- `task-briefs/task-tech-direction-v1-shell-monetization.md`  
- `YIN_SANCTUARY.md` / `YIN_TIP_JAR.md`  
- `SHARED_RESOURCES.md`（entitlement / sanctuary / tip keys）  
- `TEST_TRACKER.md`（RitualFlow / entitlement / Sanctuary / Daily Wisdom 行）  
- `FOCUS_COINS.md`（寅币 / Yin's Collections）· `task-briefs/task-focus-coins.md`  
- `task-briefs/task-desktop-on-device-companion.md` · `src/core/entitlement/companionAddonSku.js`（`companion.addon.lifetime`）  
