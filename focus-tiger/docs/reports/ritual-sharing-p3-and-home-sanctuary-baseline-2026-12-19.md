# 自定义 Ritual 分享（P3）与首页静修空间现状核查及头脑风暴基线

- **产出日期**：2026-12-19（导出归档：2026-12-20）
- **产出角色**：Ledgie-账本盯盘员（基于 GitHub `IhiroArmstrong/Ihiro-PetGarden001` `develop` 分支只读核查）
- **对应决策**：Armstrong 已于 2026-12-19/20 明确拍板启动方向（见第 3 节）

---

## 核心结论

经核查 `develop` 分支仓库与 `focus-tiger/docs/ISSUE_LEDGER.md`，**「自定义 Ritual 分享」与「首页鼠标移入显隐周边 / 中央宁静修行空间」这两项确实均未进入问题账本，也没有当前排期。**

---

## 1. 自定义 Ritual 分享（P3）

### 1.1 仓库现状（`develop`）
- **自定义 Ritual P1 已全量合入 `develop`**：
  - 文档：P0 审计 `#2100`、P1 Brief `#2101`（12-16 合入）。
  - 实现：P1a 存储 `#2103`、P1b 菜单/列表/编辑器 `#2106`、P1c 按序执行 `#2109`、P1d 完成计入 `#2116`、P1e 备份与三条起步模板 `#2119`、P1f 叠层源与 E2E `#2127`（12-16 至 12-17 合入），以及后续会员锁 `#2221`（F-020）和界面修复 `#2255`、`#2272`（12-18 合入）。
  - 核心代码：`focus-tiger/src/core/customRitual/`（schema、store、playback、backup、starters、access 等）与 `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`。
  - 产品入口：`⋯ → Practice → 我的练习 / My Practices`。
  - 数据结构（`focus-tiger/docs/custom-rituals-p0-audit.md` §G）：存储键 `focus-tiger.custom-rituals.v1`，`schemaVersion: 1`，单条最多 12 步，步骤类型为 `breath / silence / bell / prompt`，环境音为整场设置。
- **分享功能现状**：代码层无分享、分享码或深链实现（现有导出仅为整包练习备份）；`ISSUE_LEDGER.md` 与 `focus-tiger/docs/issue-entries/` 均无条目。

### 1.2 历史规划与可复用方案
1. **最直接对口的规划（P3）**：`focus-tiger/docs/task-briefs/task-custom-rituals-p0-audit.md` §7 预留了：
   - **P3**：模板分享（配置、不带音频）
   - **P4**：公开广场（等账号 / 审核）
   - P1 Brief（`task-custom-rituals-p1.md`）明确排除分享深链与公开广场，但 P0 审计 §G2 已为将来导入预留 ID 重新生成逻辑。
2. **历史 issue `#628` / `#650` 口径差异提醒**：
   - `#628`「[线] Rituals + 自定义 Ritual + 分享至 Circle」与 `#650`「[切片] Ritual 分享到 Circle」虽仍 open，但 `#650` 依赖的 `#649` 已在 `focus-tiger/docs/task-briefs/task-circle-share-infrastructure.md`（2026-09-30，PR `#1030`/`#1031`）中被重新定义为「仪式做完留一句痕迹」，并非分享 Ritual 配置内容本身。
3. **现成可借鉴设计（配方 A3）**：
   - 姊妹能力 `focus-tiger/docs/RITUAL_RECIPE_A1_SPEC.md` §8「导出与分享链接（A3）」及 `task-ritual-recipe-phase1.md` 已给出完整轻量设计：
     - JSON 文件导入/导出（A3a）；
     - Worker 短链 `POST /api/recipes`、`GET /api/recipes/:id`（随机 base62，≥10 位，上限 8 KB，TTL 90 天，打开续期，`editToken` 撤销，限速 POST 10/min/IP、GET 60/min/IP）（A3b）；
     - 分享界面与「任何外来配置必先预览再采用」安全原则（A3c）。
4. **音频边界**：自定义 Ritual 允许引用本机上传的 `user-*` 音频（不进备份），P3 分享默认仅分享步骤与配置、不带本机音频。

---

## 2. 首页「鼠标移入显隐周边」与中央宁静修行空间

### 2.1 仓库现状与历史线索（`develop`）
- **未找到 Idle 首页默认藏周边的原设计**（注：核心布局文档与代码已核对，部分非核心旧文档因检索期间 GitHub 限流未全量穷尽）：
  - **最接近的既有设计是 T47「专注中收控件」**（`focus-tiger/docs/task-briefs/task-recede-chrome-while-focusing.md`、2026-10-23，实现 `#1404`，边缘唤出 `d875f2e8`，代码 `focus-tiger/src/core/idleChromeOrchestration.js` 的 `'edge-recall'`）：仅在 **focusing 专注进行中**收起周边，鼠标移到 `⋯` 边缘 24px 热区 0–1 秒内唤出；当时明确写了「不做 Idle 默认极简藏 `⋯`」。
  - `SANCTUARY_UI_ART_DIRECTION.md`（A.7 / A.9）强调「第一眼 Yin → 第二眼可坐下主交互 → 接近『有只小老虎在等我的安静空间』」，但未定义鼠标移动显隐机制。
- **当前 Mac 宽屏首页 v2 现状**（`focus-tiger/docs/HOME_LAYOUT.md`、`focus-tiger/src/ui/homeLayoutV2TopBar.js`）：
  - 左栏 3 张卡（Calm / Today / Where）、右栏 5 个入口、底部旅程条、顶栏常驻组（Sign in、音符、齿轮、`⋯`）均常显；顶栏收放是点击箭头而非鼠标移动。
  - 若改为 Idle 首页鼠标静止自动退隐周边，需覆盖 T47「Idle 不藏死按钮」与 `HOME_LAYOUT.md`「每颗图标常显短字」两条旧口径（当前首包聚焦 Mac 宽屏、且无老用户兼容包袱，调整口径成本很低）。
  - `ISSUE_LEDGER.md` 与 `issue-entries/` 中无相关条目。

### 2.2 中央大块静修空间头脑风暴方向（基线提案）
围绕「让用户每次回来感觉回到一个宁静的修行空间，而不仅是打开一个软件 App」，整理 3 个备选方向：
- **方向 A（推荐，已获拍板为脑暴基准）—— 会呼吸的「禅室光影 + 活的阿寅」**：
  - 进首页短暂停留或鼠标静止几秒后，左右栏与底条温柔退到极低存在感（鼠标一动或移向边缘即柔和浮现）；
  - 中央大面积留给随真实昼夜/季节微变光影的庭院禅室与安静陪伴的阿寅（呼吸、打盹、听雨、落叶、一缕香烟），画面下方只留极轻的当刻问候与 `Begin Practice`。
- **方向 B —— 「今日一息」极简题签空间**：
  - 中央留白围绕阿寅，每次回来轻浮一句随晨昏或上次练习回响生成的短语，增加私人记忆感而不打扰视线。
- **方向 C —— 无字「空间小物」轻交互**：
  - 在中央禅室放置 1–2 件不带文字标签的自然静物（如铜磬、线香、清茶），平时为纯风景，轻点可触发一声余韵或一缕青烟。

---

## 3. Armstrong 拍板结论（2026-12-19 / 2026-12-20）
1. **自定义 Ritual 分享（P3）**：同意推荐的 P3 轻量配置分享方案（分享链接 / JSON 导入导出、不含本机 `user-*` 音频、先预览再保存、公开广场留 P4），**立即转 `@Coordie-协调员&总管` 立项**（分配 T 号，刀 1 纯文档规格与入账，刀 2 实现）。
2. **首页静修空间**：同意以方向 A 为基准，由 **Grokie + Coordie + Checkerie 三方精简阵容**启动一轮头脑风暴，汇总完整方案给 Armstrong 定稿。
3. **与 Mac 宽屏首包收官的优先级**：留待进一步讨论后再敲定。
