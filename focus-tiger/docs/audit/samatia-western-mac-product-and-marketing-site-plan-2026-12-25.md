# Samatia · 欧美 Mac 用户产品体验与官网商业化方案（只读盘点 + 建议稿）

- 日期：2026-12-25（UTC+8）
- 盘点基线：`origin/develop` @ `1f5f9f1bc`（`1f5f9f1bc3bfaf6535e9218f003ab9d7a1f38184`，2026-12-25 18:45 UTC+8）
- 作者：Coordie-协调员&总管
- 建议入仓路径：`focus-tiger/docs/audit/samatia-western-mac-product-and-marketing-site-plan-2026-12-25.md`
- 性质：只读盘点 + 方案建议，零代码修改。文中所有英文「建议稿」均为**待 PO 审定的草案**，不是现有文案；所有价格均引自仓库现有记录，未新定价。
- 关联：`Relates to #5`（苹果 DMG 发布准备 Epic，与《Mac 首发定价与转化验证 Brief》同挂靠；最终以 task-lines 对照为准）

## 大白话总结

官网现在是一张很安静、很美的品牌介绍页，但访客看完既**下载不了**，也**看不到价格**，首屏主按钮只是往下滚到介绍图。要让欧美 Mac 用户更容易买，最划算的是先把官网改成「5 秒讲清是什么、给谁用、为什么可信、怎么拿到」，并让官网说的话和软件第一次打开时看到的取向选项用同一套词。产品这边，最值钱的是让新用户前 3 分钟就完成一次安静练习，并在合适的时候亲眼看到本地 AI 的回应。所有涉及下载按钮、价格展示、本地 AI 宣传的改动，都要先过仓库里已有的几道门闩（没有公开下载地址前不承诺下载、隐私声明改稿前不说「完全私密」、价格口径以已拍板 Brief 为准）。

## 已锁定的前提（本文遵守）

1. 只发布 macOS Electron 桌面端；Web `/?product=1` 仅开发与模拟测试。
2. 首包面向 Mac 宽屏（验收主档 1280×800）与新用户；窄屏延后第二发布。
3. 默认本地模型锁定 `Gemma-4-E4B-it-UD-Q4_K_XL-unsloth.gguf`（`l0ModelProfiles.js` 默认键 `gemma4-e4b`）；模型首次下载不进 DMG。
4. 用户体验高于旧引导红线；不指望用户看帮助中心，必须开箱即懂。
5. 首个邀请 DMG 云备份关闸（`VITE_FT_PRACTICE_BACKUP_CLOUD=0`）；当前换机口径是本地导出/导入；零知识加密云备份 T121 在后。

---

## Part 1 · 欧美 Mac 用户产品体验与付费转化：5 项高 ROI 完善建议

### 1.1 前 3 分钟开箱起手式（产品体验刀）

- **现状依据**：冷启动已有取向卡，顶栏问句 `How would you like to be here today?`，新用户 5 项：D1 `Focus without the noise`、D2 `Reset between moments`、D3 `Go deeper into stillness`、D4 `A quiet place for my thoughts`、`Just looking around`；选 D1–D4 后原地展开二级功能菜单（`task-cold-start-goal-d1-d4-refresh.md`，PO 2026-12-19 定规格）。
- **建议**：在二级菜单里，每个方向的第一项都做成「现在就开始一段 1–2 分钟的短练习」，结束后自然落到一句回顾，并让阿寅回一句。D1 已有 `Start a quiet sit now`（可跳过冗长 Arrival），可作样板。起手式**可跳过**，不做遮罩式强制多步教程。
- **验收口径建议**：新用户首次打开到完成第一次坐的比例（对应定价 Brief 漏斗第 2 步 `first_sit_complete`）。

### 1.2 免费 → 付费的本地 AI 体验钩子（需 PO 拍板，不能直接做）

- **事实核对**：
  - Thought Drop 第 3 层 Local AI 回复已于 2026-12-21 重新打开，卡片内开关 `Local AI replies` **默认开**（`thoughtDropLocalAiPreference.js`）。
  - 但 `FREE_PAID_MATRIX.md` 仍写：桌面个性化生成 + 个人记忆属 **Premium · AI 成长伙伴**，走 Pro US$12.99/月或 Lifetime AI 加购 US$29.99；2026-12-18 曾因生成禁用而暂停新购；代码 `PLAN_A_OPTION1_STOP_NEW_CHECKOUT` 已于 2026-12-21 改回 `false`（恢复 Pro 与加购结账）。
  - 官网 `privacy.html`（Last updated 2026-11-19）仍写 Thought Drop「brief fixed lines — not live model generation」，与 12-21 重开后的行为**可能不一致**。
- **建议**：先请 PO 确认「免费用户现在能否看到 Local AI 回复」。若免费用户已能看到，官网和首日体验可以直接讲「本地 AI 回应」；若不能，再评估「前几次免费体验」或试用。**本文不建议在口径未确认前对外宣传。**
- **模型首次下载**：模型不在 DMG 内，首次需要下载；下载或加载期间必须有清楚的进度和预期说明，避免被当成卡死。

### 1.3 需求取向贯穿日常（产品体验刀）

- 官网场景区与软件取向卡**使用同一套英文标签**（D1–D4 原文见 1.1），不要另造 Deep Work / Overwhelmed Mind 之类新名字，保证「官网承诺 = 进软件看到的」。
- 选完取向后，首页默认突出的入口与该取向二级菜单一致；「Just looking around」保持直接进首页。
- 延续现有「No streak pressure」口径：不做断签惩罚式打卡。

### 1.4 原生 Mac 精品感与零毛刺信任底线

- 签名与公证彩排是定价 Brief 列出的前置门闩（状态「待核实」）。
- 资源约 1.1 GiB（`ARCHITECTURE.md`），下载体积大，官网应提前说明体积与系统要求，减少下载中途放弃。
- 已知待收小瑕疵：左栏练习目标粘连字 `practiceused`（Grokie 同步的 E2 走查记录；本次在 `origin/develop` 源码中未直接检索到该字符串，需另行定位）。
- 数据自主权：隐私页写明本地导出文件**未加密**，官网若讲导出，应如实说明。

### 1.5 化解订阅疲劳的定价呈现

- 仓库已记录价格（不新定价）：Yin Membership 约 **US$6.99/月**；Sanctuary Lifetime 约 **US$89.99** 一次；请茶 **US$4.99**；单件 **US$1.99**；Focus Tiger Pro **US$12.99/月**；Lifetime AI 加购 **US$29.99** 一次。
- 年订阅 **US$47.99**（备选 $49.99）是《Mac 首发定价与转化验证 Brief》的建议价，V02 记「第 8 节已书面锁（PO 2026-11-24）」，但年订阅**排在首包之后**，现网没有年订阅。
- 定价 Brief 明确：首包不收款；不涨已售买断价；不把 Pro / AI 加购与年会员捆绑。
- 「早鸟买断 / Founding 终身版」是上一轮讨论中的**建议**，仓库中没有对应 SKU，若要做须 PO 另行拍板。
- 建议：官网定价区放到**开始收款之后**再上线；上线时按 Brief 的 B 臂思路，清楚展示年订阅 + 买断，月订阅作对照。

---

## Part 2 · `marketing-site/index.html` 逐区块实测盘点与改版清单

### 2.1 当前区块全表（`origin/develop` @ `1f5f9f1bc`，共 485 行）

| # | 行号 | 元素 / ID | 当前标题（原文） | 当前 CTA / 链接（原文） |
|---|---|---|---|---|
| 0 | 32–75 | `<header class="hero">` | `Samatia™`；`What Makes Us Human Is Still Within Us.`；`A quiet tiger. A few minutes. Back to yourself.`；`Walking the Yin Way?` | 主按钮 `See the companion` → `#companion`；次按钮 `Write to Yin` → `mailto:hello@twinsology.com`；语言切换 `日本語` |
| 1 | 77–144 | `section#why-samatia` | `Why Samatia?`（`Seven quiet reasons people make room for Samatia on their desk.`） | 无 CTA。7 卡：`A quieter desk` / `Between one thing and the next` / `Sit with one honest question` / `Someone quiet to tell` / `No streak to break` / `A calm room, not another dashboard` / `On your device, on your terms` |
| 2 | 146–195 | `section#companion.showcase` | `Inside the practice` | 无 CTA。3 图卡：`Gentle companion` / `Mindful rituals & ambience` / `Quiet Line & collections` |
| 3 | 197–276 | `section#growth-journey` | `The five stages of the Growth Journey` | 无 CTA。Begin / Notice / Practice / Steady / Integrated；**每段英文下附中文段落**（`lang="zh"`） |
| 4 | 278–322 | `section#community` | `Early Yin Community` | `Join the laboratory` → Slack 邀请链接 |
| 5 | 324–470 | `section#zen-cinema` | `Mindful Theater`（`Meditation, Ancient Art & Mindful Visuals`） | 6 张海报，各自新标签打开 YouTube |
| 6 | 472–481 | `footer.colophon` | `Samatia™` / `Created by Ihiro Armstrong / Twinsology` | `Privacy` → `./privacy.html`；`Medical disclaimer` → `./wellness.html` |

**全页没有任何下载链接、价格、系统要求或安装说明。** `marketing-site/README.md` 写明「Promise App Store / download until a real public URL exists」属于不做事项；`responsive-contract.test.js` 有断言「never links straight to a DMG download」。

### 2.2 Hero 首屏

- **现状问题（源码实证）**：
  - `h1` 只有品牌名 `Samatia™`（第 47 行），访客无法从标题知道这是 Mac 上的什么软件。
  - 首屏连续 6 段文字（manifesto、sub、tagline、companion、lead、mind-training-hook、quiet、trust），信息密度高但缺少一句「给谁、解决什么」。
  - 主按钮 `See the companion` 只是页内滚动；次按钮是发邮件。没有获取产品的路径。
  - 首图是静态 `hero-yin-idle.png`，没有真实界面。
  - 信任句 `Your practice and what you tell Yin stay on this device.` 已有，是好底子。
- **建议改法（建议稿，待 PO 审定）**：
  - 保留品牌宣言 `What Makes Us Human Is Still Within Us.`（品牌资产），在其下增加一句功能定位副标题：
    - 建议稿：`A quiet mindfulness companion for your Mac. A few minutes, at your own pace.`
  - 主按钮改为获取入口；**在公开下载地址确定前**，按 README 口径不承诺下载，可先用：
    - 建议稿（无公开下载前）：`Get early access` → `mailto:hello@twinsology.com`
    - 建议稿（有公开 DMG 后）：`Download for Mac`，并绑定 `samatiaTrack('download_click')`
  - 次按钮保留页内了解：建议稿 `See how it works` → `#companion`
  - 主按钮下加 3 枚信任标签（建议稿）：`Runs on your Mac` · `No streak pressure` · `Free to start`。**不要写「100% private」「completely private」**：定价 Brief 规定隐私声明改稿完成前禁用「完全私密」，且 Quiet Together 会发送随机会话 id、更新检查会暴露 IP 与版本。
  - 静态首图可补充一段 15–25 秒静音循环的真实桌面录屏（P1）。
- **优先级**：文案与按钮层级 **P0**；下载按钮本身取决于公开下载地址，**P0（地址就绪即上）**；录屏 **P1**。

### 2.3 场景对照 Use-Case Tabs

- **现状问题**：`#why-samatia` 7 张理由卡与 `#companion` 3 张图卡是平铺叙述，访客不能按自己的当下需求快速对号；且用词与软件取向卡（D1–D4）不一致。
- **建议改法**：在 `#why-samatia` 之后（或替换其一部分）加一个按取向切换的场景区，标签直接用软件原文（建议稿）：
  - `Focus without the noise` — 配 D1 二级菜单对应界面截图（`Start a quiet sit now`）
  - `Reset between moments` — 配 `One-minute breath reset`
  - `Go deeper into stillness` — 配 `Arrival practice` / `Sit with a question`
  - `A quiet place for my thoughts` — 配 `Thought Drop (Confide)`，沿用软件副文案 `On-device only. Nothing leaves your Mac.` 前需与隐私声明口径核对
  - 无 JS 时退化为 4 张并排卡片，保证可读。
- **优先级**：P1（首包后）；若首包前有余力可先做静态 4 卡版本。

### 2.4 隐私与本地 AI 信任专块

- **现状问题**：隐私只在 hero 信任句和第 07 卡 `On your device, on your terms`（`Local-first by default, with no ads or tracking, and optional support that never locks your growth behind a paywall.`）出现，没有独立说明；本地 AI 在首页完全没有提及。`privacy.html` 对 Thought Drop 的描述停留在 2026-11-19「fixed lines」。
- **建议改法**：新增一块信任专区，内容只写隐私页已写明的事实（建议稿）：
  - 标题建议稿：`Your practice stays on your Mac`
  - 要点建议稿：`Practice records stay on your device by default.` · `Export and import your practice data as a local file.` · `No ads.`
  - 本地 AI 一句（建议稿，**须先确认 1.2 的免费/付费口径与隐私页更新**）：`Yin can reply with on-device AI that runs on your Mac.`
  - 必须如实带上的限制：Quiet Together 默认开启、只发送随机会话 id；导出文件未加密。
- **优先级**：P0（隐私声明口径核对后）。

### 2.5 定价与系统要求

- **现状问题**：全页无价格、无系统要求、无体积说明。
- **建议改法**：
  - 系统要求可先上（建议稿）：`macOS on Apple Silicon` 是否成立需桌面构建配置核实后再写；体积按实测 DMG 写，不引用「约 1.1 GiB」资源估算当安装包大小。
  - 定价区：首包不收款，**首包阶段不放价格**；开始收款后按 Part 1.5 的已记录价格展示，年订阅上线后再加年订阅。
- **优先级**：系统要求 P0（核实后）；定价 P1（收款开始后）。

### 2.6 下载后 3 步安装承接

- **现状问题**：没有下载，也就没有安装承接。DMG 安装常见流失点是下载后不知道拖进 Applications。
- **建议改法**：公开下载地址就绪后，点击下载在当前页展开 3 步卡（建议稿）：
  1. `Open the downloaded file and drag Samatia into Applications.`
  2. `Open Samatia from Applications.`
  3. `Choose how you'd like to be here today.`（与软件取向卡问句呼应）
- **优先级**：P0（与下载按钮同批）。

### 2.7 创始人信与试听

- **现状问题**：页脚只有 `Created by Ihiro Armstrong / Twinsology`，没有创始人故事；`Mindful Theater` 有 6 个 YouTube 视频，但站内没有可直接试听的环境音。
- **建议改法**：
  - 创始人短信（建议稿，内容须由 Armstrong 本人提供或审定）：`Why I made Samatia` 一小段。
  - 试听：若加入站内音频，须确认音频授权与体积；否则先用现有 Mindful Theater 作为「先静下来一分钟」的入口。
- **优先级**：P1。

### 2.8 英文页夹带中文

- **现状问题**：`#growth-journey` 英文页每段下方都有中文段落（约 207–273 行）。面向欧美英文用户，会显得像未完成的双语稿。
- **建议改法**：英文页去掉中文段落（中文首包不对外，见冷启动 Brief「zh 首包不做」）；若要保留需 PO 确认。
- **优先级**：P0（纯官网、低风险，但需 PO 点头）。

### 2.9 JA 日文站对齐

- **现状问题（复核 SC-26，基线 `1f5f9f1bc`）**：
  - `ja.html` 共 193 行，只有 hero、`#why-samatia`、`#growth-journey` 与页脚；相比英文页缺 `#companion`（Inside the practice）、`#community`（Early Yin Community）、`#zen-cinema`（Mindful Theater）3 个区块。
  - 页脚 `プライバシー`、`医療に関する注意` 仍指向英文 `./privacy.html`、`./wellness.html`，未标 `(English)`。
  - JA 主按钮 `相棒を知る` 指向 `./ja.html#growth-journey`，英文主按钮指向 `#companion`，两边落点不同。
  - JA hero 保留英文宣言与 `Walking the Yin Way?`，且没有英文页的 mind-training-hook 段。
- **建议改法**：页脚链接加 `(English)` 标注（低成本）；是否补齐 3 个区块由 PO 拍板（SC-26 已列为待 PO 确认）。
- **优先级**：P1（首包重点是欧美英文用户）。

---

## Part 3 · 官网 × 桌面端「默契闭环」与第一方埋点漏斗对齐

### 3.1 认知一致

- 官网场景标签、按钮用语与软件取向卡原文一致（见 2.3）。
- 官网信任句与应用内隐私声明、`privacy.html` 三处口径一致；Thought Drop 是否写「本地 AI 回复」以隐私页更新后的口径为准。

### 3.2 现有埋点事实

- `marketing-site/analytics.js`（27 行）：第一方、无 Cookie；白名单事件 `pageview`、`download_click`、`gate_shown`、`gate_email_submitted`、`gate_waitlist_joined`；自动只发 `pageview`。
- `download_click` 已在白名单，但**当前没有任何页面元素调用它**（仅契约测试调用）。
- 统计范围仅 `marketing-site/` 五页，**不接入 App 本体或 Electron**（`MARKETING_SITE_ANALYTICS.md`）。
- App 内付费意愿漏斗（`MONETIZATION_INTENT_FUNNEL.md`）：`support_open` → `support_cta` → `checkout_start` → `checkout_complete` / `checkout_cancel`，默认不上报，需用户同意。
- 定价 Brief 漏斗：下载/安装 → 首次完成一次坐 → 累计 3 次 → 看到付费入口 → 进入 Checkout → 付费成功 → D1/D7/D30 回访；其中匿名计数「怎么数」须先拍板。

### 3.3 五格漏斗与缺口

| 格 | 指标 | 现有 | 缺口 |
|---|---|---|---|
| 1 | 官网访问 | `pageview` 已有 | 无 |
| 2 | 下载 DMG | `download_click` 已定义未绑定 | 下载按钮就位后绑定；点击 ≠ 下载完成 |
| 3 | 首次完成一次坐（激活） | Brief 提议 `first_sit_complete`，本次未在 `focus-tiger/src` 检索到该事件名 | 需确认是否已实现；且 App 不接入官网统计，跨端只能用聚合数对比 |
| 4 | 付费意图 | `support_open` / `support_cta`（同意后上报） | 依赖同意率，样本偏小 |
| 5 | 付款成功 | `checkout_complete`（同意后）+ Stripe 成功单 | Brief 建议以 Stripe 成功单为分子 |

结论：官网侧只差「下载按钮 + 绑定 `download_click`」即可补齐第 2 格；第 3 格需要 App 侧激活事件与 PO 对「怎么数」的拍板。因为不做跨站个人追踪，漏斗各格只能按**聚合计数**相除，不能追踪同一个人。

---

## Part 4 · 首包前最高 ROI 的 Top 5 落地切刀建议

| 刀 | 类型 | 内容 | 前置条件 |
|---|---|---|---|
| 1 | 纯官网刀 | Hero 副标题 + 按钮层级调整（主按钮改为获取入口，文案按是否有公开下载地址二选一），加 3 枚信任标签 | PO 审定建议稿；确认是否已有公开下载地址 |
| 2 | 纯官网刀 | 英文页 `#growth-journey` 去掉中文段落 | PO 点头 |
| 3 | 纯官网刀 | 新增隐私信任专块，只用隐私页已写明的事实；同步核对 `privacy.html` 的 Thought Drop 描述是否需更新为 12-21 重开后的口径 | 隐私口径确认 |
| 4 | 纯官网刀 | 公开下载地址就绪后：`Download for Mac` + `download_click` 绑定 + 下载后 3 步安装卡 + 系统要求/体积说明 | 公开 DMG 地址；同步更新「never links straight to a DMG download」契约测试需 PO 同意 |
| 5 | 产品体验刀 | 取向卡二级菜单首项做成可跳过的 1–2 分钟起手式，并确认免费用户能否看到 Local AI 回复 | PO 确认 1.2 口径；另开 Brief 预检 |

纯官网刀不碰 `focus-tiger/src/**` 业务逻辑；第 5 刀属产品体验，须按派活规矩先出 Brief 给 PO 看。

## 待 PO 决定（已拍板）

Armstrong 已于 2026-12-25 在 Coordie 处确认选项 A 及以下 4 项口径。本节由「待决定」更新为「已拍板」。

1. **已拍板**：目前尚无对外公开 DMG 下载地址。官网首屏主按钮先用 `Get early access`。待公开 DMG 地址就位后，另开下一刀上 `Download for Mac` + `download_click` 埋点 + 3 步安装卡。本刀不放 `.dmg` 链接。
2. **已拍板**：同意对免费用户开放「前 3–5 次本地 AI 体验钩子」。本刀不动业务代码，留给后续独立产品 Brief。
3. **已拍板**：同意删除英文页 `#growth-journey` 下方 5 个阶段的中文段落。
4. **已拍板**：同意补齐 `ja.html` 缺失的 `#companion`、`#community`、`#zen-cinema` 3 个区块，并对齐页脚语言标识。
