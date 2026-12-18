# Task Brief · 主广告语「What Makes Us Human Is Still Within Us.」四处落位（刀 0 · 定稿）

> **状态（2026-12-19 00:1x 上海时间）**：**PO（Armstrong）已审阅并拍板**（2026-12-19 00:06 上海时间：「按推荐，封面不在重看时出现」）。本刀只入库本 Brief，不改产品代码。
> **类**：**B**（官网首页、冷启动第一幕、? 用途卡、Help Center 首页都会改变用户所见文案与首屏路由）。后续实现刀须等本 Brief 合入，并由 PO 书面开工。
> **系列**：刀 0 / 4（本刀 = Brief 定稿入库）。
> **调研基线**：GitHub 远端 `IhiroArmstrong/Ihiro-PetGarden001` `origin/develop` @ `ce764c9ad`（2026-12-18 20:09 上海时间，Merge #2275）。
> **拍板原句**：`What Makes Us Human Is Still Within Us.`（英文原句一字不改，含句末句号；承接 D1 数字极简与深度专注、D2 节奏切换与神经系统复位、D3 世俗正念与深度静观、D4 后 AI 时代情绪安顿与内在依托、D5 反焦虑式真实成长）。

---

## 0. 大白话

这句主广告语会放在四个地方，但分量不一样。**主推两处「耀眼位置」**：宣传官网首屏，和新用户第一次打开 App 时看到的 Why Samatia 小册封面页。问号「?」简介卡和帮助中心首页各只加一行很小、很克制的静态文字，放在最后一刀做。

官网首屏把这句放在品牌名「Samatia™」下面做主宣言，下面紧跟一句具体的落地副句「A quiet tiger. A few minutes. Back to yourself.」，原来的「Walking the Yin Way?」保留并缩小。App 第一次打开时，不另弹新卡，而是在现有 5 页小册最前面加一页封面，只放这句大字；封面渐显约 1.5 秒后「Continue」才可点，右上角 Skip 从一开始就能点。用户之后从问号卡「Why Samatia」主动重看时，直接从原来的第 1 页开始，不再放封面。中文、日文界面也统一显示英文原句，不加翻译小字。

---

## 1. PO 拍板结论（2026-12-19）

| # | 事项 | 结论 |
|---|---|---|
| 1 | 句子定位 | 这句适合 D3 / D4 / D5，语气克制、不说教；D1 / D2 用户可能觉得偏「大叙事」。因此它是**品牌宣言，不是功能卖点**，露面的地方要配一句具体副句落地。 |
| 2 | 撞车核查 | PO 确认：**已查过，`What Makes Us Human Is Still Within Us.` 在欧美没有被其它品牌或书名占用**，无撞车。 |
| 3 | 冷启动展示 | 在现有 Why Samatia 小册前加封面页。**封面只在首次冷启动自动弹出时出现**；从 ? 卡「Why Samatia」重看时**直接从原第 1 页开始，不显示封面**。封面渐显约 **1.5 秒后 Continue 才可点**；**Skip 从 0 秒起始终可用**。 |
| 4 | 三语 | en / zh / ja 四处统一**只显示英文原句**，不加翻译小字。 |
| 5 | 官网首屏 | 新句做主宣言；「Walking the Yin Way?」**保留并缩小**作身份副句。不采用首屏之后单独一屏的方案（会改契约测试锁定的区块顺序）。 |
| 6 | 官网源码 | 以本仓 **`marketing-site/`** 为准；私有备份仓 `IhiroArmstrong/focus-tiger-marketing-site` 不动。 |
| 7 | 曝光层级 | 主推 **官网首屏** 与 **冷启动封面页**；? 卡与 Help Center 保持很小的一行静态文案，排在拆刀最后。 |
| 8 | 官网落地副句 | 采用 **`A quiet tiger. A few minutes. Back to yourself.`**（PO 给出的推荐项 A，最贴 D1–D5 的共同点）。 |
| 9 | 拆刀顺序 | 刀 0（本 Brief）→ 刀 1（官网）→ 刀 2（冷启动封面页 + 更新锁 5 页的单测）→ 刀 3（? 卡 + Help Center）。 |

---

## 2. 四处入口的仓库核查结果（真实路径）

| # | 落点 | 真实位置 | 现有结构与文案（develop 现状） |
|---|---|---|---|
| 1 | 产品宣传官网首页 | 本仓 **`marketing-site/index.html`**（英文）与 **`marketing-site/ja.html`**（日文首屏），样式 `marketing-site/styles.css`，契约测试 `marketing-site/slice0-contract.test.js` | 首屏 `<header class="hero">` 自上而下：Twinsology 小字 → 语言切换 → 阿寅静坐图 `hero-yin` → `<h1>Samatia™</h1>` → `pronounce`「Pronounced sa-MAH-tee-ah」→ `<p class="tagline">Walking the Yin Way?</p>`（斜体、强调色、`clamp(1.05rem, 3.5vw, 1.2rem)`）→ `with Yin · 阿寅` → `lead`「A calm mindfulness companion that helps you cultivate focus, presence, and the conditions for flow through regular practice, at your own pace.」→ `mind-training-hook`「Wellness isn't only about the gym…」（仅英文页）→ `quiet` → `trust` → 两个 CTA。首屏之后依次是 `#why-samatia`（Why Samatia? 七条）、`#companion`、`#growth-journey`、`#community`、`#zen-cinema`、页脚。日文页也保留英文「Walking the Yin Way?」。 |
| 1 备注 | 另有官网仓库 | `IhiroArmstrong/focus-tiger-marketing-site`（main） | 描述为「Private code backup only」。PO 已确认不动它。 |
| 2 | 新用户冷启动后的第一个醒目提示 | **`focus-tiger/src/ui/WhySamatiaDeckUI.js`**（5 页玻璃卡小册，`createGlassCard({ deck: true })`），启动接线 `focus-tiger/src/ui/whySamatiaDeckBootstrap.js` 与 `focus-tiger/src/main.js`（约 L3025 创建、L6974 自动打开、L5212 ? 卡手动重开 `open({ manual: true })`）；页数常量 `focus-tiger/src/core/whySamatiaDeckActions.js` `WHY_SAMATIA_DECK_PAGE_COUNT = 5`；文案 `focus-tiger/src/locales/slices/why-samatia-deck.json` | 首卡排队顺序（`overlaySlotContractRegistry.js` `FIRST_CARD_DEFER_PRIORITY`）：吹花白玉气泡 → **冷启动目标（现由 Why Samatia 小册承接，`maybeOfferColdStartGoalCard()` 调 `whySamatiaDeckUI.open()`）** → Five Moments Compass → Wellness 免责首卡（默认不自动弹）。小册右上角已有 `Skip`（日文「とばす」、中文「跳过」），Skip 或看完即写已读标记 `focus-tiger.cold-start-goal-seen.v1`（`coldStartGoalGate.js`）；手动重开不改这个标记。第 5 页并入现有四选一「How would you like to begin?」，行为仍走 `resolveColdStartGoalAction`。小册支持 Esc 关闭、左右方向键翻页。 |
| 2 备注 | F-062 / #638 开场提问 | Issue **#638**「[线] Onboarding 提问」仍 **open**，状态「待细化」，正文写「方向采纳、现在不实现」 | 更深的多题开场问卷尚未做；现有冷启动问答就是小册第 5 页的四选一。 |
| 3 | 问号按钮「?」内容首页 | **`focus-tiger/src/ui/OnboardingHintsUI.js`** 的用途简介卡 `#onboarding-app-purpose`（`_showPurposeCard` / `_refreshPurposeCardCopy`）；按钮 `#onboarding-hint-help` | 卡片宽 `min(320px, 100vw - 32px)`。顺序：品牌块 `__brand`（标题 `h2.__title`「What Samatia is」→ 读音行（仅英文界面）→ 正文 `__body`）→ 桌面内存 / 语音 / 网页访问说明块 → 入口行 `__links`（Help Center、Why Samatia、Wellness、Privacy、Today direction）→ 版权落款 `__colophon` → 关闭按钮。落款三语保持英文，`jaCopyGuards.js` 已把落款列入「各语言保持英文」白名单。 |
| 4 | Help Center 首页 | **`focus-tiger/src/ui/HelpCenterUI.js`**；文案 `focus-tiger/src/locales/slices/help-center.json` | 顺序：`__header`（返回、标题「Help Center」、关闭）→ `__ask`（提问框、语音输入、操作确认、搜索结果）→ `__situation`（七枚情境芯片 KB-EDU-0007–0013）→ `__intro` → `__index` → `__article` → `__confide-note`。打开文章时 `__intro`、情境芯片、目录、底部说明都会隐藏。 |

**现有品牌句关系**：「Walking the Yin Way?」是 2026-08-27 拍板的身份认同句（`task-brand-yin-way-tagline.md`、`PRODUCT_POSITIONING.md` §品牌精神句）。本系列**不替换、不删除**它。

---

## 3. 四处落位设计（按 PO 定稿）

### 3.1 官网首页 · 耀眼位置之一（刀 1）

首屏 `<header class="hero">` 内，自上而下改为：

| 顺序 | 元素 | 处理 |
|---|---|---|
| 1 | 阿寅静坐图、`<h1>Samatia™</h1>`、读音行 | 不变 |
| 2 | **主宣言** `<p class="hero-manifesto">What Makes Us Human Is Still Within Us.</p>` | 新增。正体、字重 500、`clamp(1.45rem, 4.6vw, 2rem)`、行高约 1.25、上下留白约 0.9–1.2rem；375px 自然折两行并居中 |
| 3 | **落地副句** `<p class="hero-manifesto-sub">A quiet tiger. A few minutes. Back to yourself.</p>` | 新增。紧贴主宣言下方，字号约 `1.05rem`、正体、墨色或柔和墨色，与主宣言间距约 0.5–0.7rem |
| 4 | **身份副句** `<p class="tagline">Walking the Yin Way?</p>` | 保留原斜体与强调色，字号降到约 `0.95rem` |
| 5 | `with Yin · 阿寅` → `lead` → `mind-training-hook` → `quiet` → `trust` → CTA | 文案与顺序都不变 |

**避免冗余**：
- 落地副句只在主宣言正下方出现一次，不再放进 `lead` 或其它区块。
- 现有 `lead` 讲的是「平静的正念陪伴、按自己的节奏」，`quiet` 讲的是「不是虚拟宠物、没有连胜压力」，与副句「A quiet tiger. A few minutes. Back to yourself.」意思相近但不重复。刀 1 **不删、不改**这几段；如果 PO 看了实现截图觉得首屏文字偏多，再单独决定是否精简，不在刀 1 里顺手删。
- 日文页 `ja.html` 同样放英文主宣言与英文落地副句（与该页保留英文「Walking the Yin Way?」一致）。
- `<title>`、meta description、OG 标题本系列不改。
- 契约测试：现有断言「Walking the Yin Way?」存在仍会通过；新增断言主宣言与落地副句存在，顺序为 `h1` → 主宣言 → 落地副句 → `.tagline`，并断言首屏之后的区块顺序不变。

### 3.2 冷启动封面页 · 耀眼位置之二（刀 2）

**形态**：在现有 Why Samatia 小册最前面加一页「封面页」，**不另弹第二层冷启动卡**（Why Samatia 系列 Brief 已硬锁「禁止叠第二层冷启动卡」）。

- **内容**：封面页居中只放英文大字 `What Makes Us Human Is Still Within Us.`（建议约 `1.5rem`，字重 500，行高 1.3，大留白），下方一个轻的文字按钮「Continue / 続ける / 继续」进入原第 1 页「A quieter desk」。不加装饰与音效。
- **出现条件（PO 修改）**：
  - **首次冷启动自动弹出**（`whySamatiaDeckUI.open()`，非 manual）：从封面页开始。
  - **从 ? 卡「Why Samatia」手动重看**（`open({ manual: true })`）：**直接从原第 1 页开始，不显示封面页**。理由：用户主动重看是为了看内容，而且 ? 卡里本来就有这句。
- **Continue 延迟（PO 新增）**：封面页出现后，主宣言约 **1.5 秒**柔和渐显；渐显期间 Continue 不可点（视觉上为弱化或尚未出现，但不造成布局跳动），约 1.5 秒后变为可点。`prefers-reduced-motion` 时文字可直接显示，但 Continue 仍在约 1.5 秒后才可点，保持「读到这句」的节奏。
- **Skip（PO 确认）**：沿用小册右上角现有 `Skip`，**从封面页出现的第 0 秒起始终可点**，不等渐显结束；点后 0–1 秒内关闭回 Idle，写已读标记。Esc 沿用现状。
- **先后顺序**：启动精灵画面 → 吹花白玉气泡（当天有的话）→ **小册封面页** → Continue → 原第 1–5 页 → 第 5 页四选一；任意页 Skip → Idle。第二次启动不再自动出现。
- **与 #638 的关系**：封面页排在现有开场之前；将来 #638 若落地更深的开场提问，应接在四选一之后或并入第 5 页，**不得插到封面页之前**，也不得再叠一层。
- **持久化**：**不新增 localStorage key**，继续复用 `focus-tiger.cold-start-goal-seen.v1`。
- **实现注意**：
  - 自动打开时共 6 页（封面 + 原 5 页），手动重看仍是原 5 页。建议圆点只对应原 5 页内容，封面页不计入圆点，这样重看时圆点与今天一致。
  - `WHY_SAMATIA_DECK_PAGE_COUNT`、`PAGE_COPY_KEYS`、按页索引取 CTA 的 `whySamatiaLiveCtaIdForPage`、键盘与滑动翻页要区分「有封面」与「无封面」两种打开方式；封面页没有练习 CTA。
  - 锁了页数 = 5 的单测 `whySamatiaDeckActions.test.js` 要同步更新。
  - 小册「别的面板打开时让位、关闭后恢复」逻辑必须保持。
  - Continue 的 1.5 秒延迟计时器在 Skip、关闭、让位时要清掉，避免关闭后仍改状态。

### 3.3 问号按钮「?」内容首页 · 克制的一行（刀 3）

在品牌块 `__brand` 内，**标题「What Samatia is」与读音行之后、正文 `__body` 之前**，新增一行 `<p class="onboarding-app-purpose__manifesto">What Makes Us Human Is Still Within Us.</p>`。
- 样式：斜体、约 12.5–13px（比标题 15px 小，保持克制）、行高 1.35、柔和墨色，上下间距约 6px。320px 宽会折成两行，与标题同样居左。
- 不新增按钮，不改入口行顺序，不碰版权落款，不顺手改宽屏 More 菜单相关的提示映射。

### 3.4 Help Center 首页 · 克制的一行（刀 3）

在 `__header` 之后、`__ask` 提问框之前，新增一行 `<p class="help-center__manifesto" data-testid="help-center-manifesto">What Makes Us Human Is Still Within Us.</p>`。
- 只在目录首页显示；打开文章时与 `__intro` 一起隐藏（跟随 `introEl.hidden` 的同一处逻辑）。
- 样式：居中、斜体、约 0.85–0.9rem、柔和墨色，上下留白约 6–8px；不可点。
- 不改提问框、七枚情境芯片、目录与文章内容，不新增 KB 条目。

---

## 4. 三语文案（PO 已定：只显示英文原句）

四处、en / zh / ja 三种界面都显示英文原句，不加翻译小字。官网落地副句同样在英文页与日文页都用英文。

产品内新增文案键全部进新切片 `focus-tiger/src/locales/slices/brand-human-within-tagline.json`，并在 `localeSliceModules.js` 登记；**不改** `en.json` / `zh.json` / `ja.json`：

| 键 | en | ja | zh | 用途 |
|---|---|---|---|---|
| `BRAND_HUMAN_WITHIN_TAGLINE` | What Makes Us Human Is Still Within Us. | What Makes Us Human Is Still Within Us. | What Makes Us Human Is Still Within Us. | 封面页、? 卡、Help Center |
| `WHY_SAMATIA_DECK_COVER_CONTINUE` | Continue | 続ける | 继续 | 仅封面页按钮（操作按钮，跟界面语言） |

`jaCopyGuards.js` 要求日文值不得与英文相同（专有名词白名单除外），所以 `BRAND_HUMAN_WITHIN_TAGLINE` 需按落款的做法加入白名单（在使用它的那一刀内完成）。官网是静态 HTML，直接写英文，不走 locale 切片。

---

## 5. 共享文件红线与枢纽检查

- **共享文件**：各刀不改 `TASKS.md` 已有段、`ISSUE_LEDGER.md` 已有行、`TEST_TRACKER` 已有行、`PROCESS.md`、`en/zh/ja.json`、`GLOSSARY`、`SCHEDULING_GLOSSARY`。本刀 0 只新增本文件。
- **枢纽（N18）**：本设计不需要改 `glassCardDeck.js`、宽屏 More 菜单、Preferences 嵌页、音符面板、菜单行入口。刀 2 改 `WhySamatiaDeckUI.js`，它调用 `createGlassCard({ deck: true })`，但不在枢纽清单内；只要不改 `glassCardDeck.js` 就不算命中玻璃卡叠层枢纽。
- **OPEN PR（2026-12-18 深夜查）**：#2276、#2271、#2269、#2220、#2197、#2194、#2171（Dependabot）、#1898。只有 #1898 改了枢纽文件；本系列各刀都不碰这些文件。每刀开工时须重新查一次 OPEN PR。

---

## 6. 拆刀计划（一 PR 一事 · PO 已同意）

| 刀 | 内容 | 主要文件 | 依赖 |
|---|---|---|---|
| **刀 0** | 本 Brief 定稿入库（纯文档） | `focus-tiger/docs/task-briefs/task-brand-human-within-tagline.md` | — |
| **刀 1** | 官网首屏：主宣言 + 落地副句 + 缩小的身份副句（EN + JA） | `marketing-site/index.html`、`ja.html`、`styles.css`、`slice0-contract.test.js` | 刀 0 合入 |
| **刀 2** | 冷启动封面页：仅首次自动出现、重看不出现、Continue 约 1.5 秒后可点、Skip 始终可用；同步更新锁 5 页的单测 | `WhySamatiaDeckUI.js`、`whySamatiaDeckActions.js`、新切片、`localeSliceModules.js`、`jaCopyGuards.js`（如需）、相关单测 / e2e | 刀 0 合入 |
| **刀 3** | ? 卡一行 + Help Center 首页一行（克制小字） | `OnboardingHintsUI.js`、`HelpCenterUI.js`、同一新切片 | 刀 0 合入；若刀 2 已建切片则基于其后 |

每刀按轻量 worktree 规矩开目录；合并由 Armstrong 本人做。

---

## 7. 验证清单

**通用**：`cd focus-tiger && npm run docs:check`；实现刀另跑 `npm test`；官网 `node --test marketing-site/slice0-contract.test.js marketing-site/www-redirect.test.js`。

**刀 1 · 官网**（本地 `python3 -m http.server 4173 --directory marketing-site`）：
- [ ] `/` 与 `/ja.html` 首屏顺序：Samatia™ → 主宣言 → 「A quiet tiger. A few minutes. Back to yourself.」 → 缩小的「Walking the Yin Way?」。
- [ ] 主宣言字号明显大于副句与身份副句；375px 与桌面宽度下折行居中、不溢出、不压住阿寅图或 CTA。
- [ ] 首屏之后区块顺序不变；`lead` 等原有段落未被删除。

**刀 2 / 刀 3 · App 内（必须带小写 `/?product=1`）模拟人工点击**，每项都要给出明确结论（有无 bug、体验问题、排版问题、是否可接受）：
- [ ] 清空本地存储后首次打开：第一页是封面页，大字为英文原句。
- [ ] 封面页出现后立刻点 Skip：0–1 秒内关闭回 Idle；刷新后不再自动出现。
- [ ] 封面页出现后 1.5 秒内点 Continue：无反应、不翻页；约 1.5 秒后 Continue 可点，进入原第 1 页。
- [ ] 翻到第 5 页四选一，选项行为与现在一致。
- [ ] 点 ? →「Why Samatia」重看：直接从原第 1 页开始，没有封面页；已读标记不变。
- [ ] 刀 3：? 卡标题与正文之间出现一行小字英文原句，入口行齐全、关闭按钮可见。
- [ ] 刀 3：Help Center 首页标题下、提问框上出现一行小字；打开文章后隐藏，返回目录后恢复；搜索正常。
- [ ] 切换 en / zh / ja：都显示英文原句。
- [ ] 375px、768px、宽屏各截一张：无遮挡、无截断、无重叠。
- [ ] 当天有吹花白玉气泡时：气泡先出，之后小册从封面页出现，不叠两层。

---

## 8. 拍板状态

第 1 节所列事项均已由 PO 拍板，本 Brief 无剩余待决项。刀 1 实现后如首屏文字显得偏多，是否精简 `lead` 等原有段落，届时再请 PO 看截图决定。
