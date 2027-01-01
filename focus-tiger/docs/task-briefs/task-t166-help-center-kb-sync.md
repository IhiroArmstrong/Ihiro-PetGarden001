# T166 · Help Center 与知识库短答（KB）全量同步更新规格（2027-01-02）

> **核查基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）
> **类别**：B 类（首包发布前必补用户体验文档与知识库闭环；无外部基础设施依赖，可由 Fixie 在共享 Linux 电脑单分支 1 刀完成）
> **建议入仓路径**：`focus-tiger/docs/task-briefs/task-t166-help-center-kb-sync.md`（正式立项后同步归档）
> **关联 Epic**：`Relates to #630` / `#641`（Help Center & Local AI 知识库短答口径同步）

---

## 1. 上次全面更新基线核实（真实 `git log` 查证）

| 核心文件 | 最近一次点状修改 | 最近一次**全面批量更新** | 现状统计 |
|---|---|---|---|
| `focus-tiger/src/locales/slices/help-center.json` | `2e61cb77c`（2027-01-01 23:57 UTC+8，仅增 `KB_FUNC_0069` Quiet Practice Notes） | `2026-12-20` / `2026-12-19`（`KB-FUNC-0066–0068` & `KB-EDU-0014–0028`） | EN 237 词条（含 66 篇 `KB-FUNC` + 28 篇 `KB-EDU`），**大量 T145–T165 新功能缺失或正文过期** |
| `focus-tiger/src/core/confide/productKnowledgeCatalog.json` | `2e61cb77c`（2027-01-01 23:57 UTC+8，仅增 `KB-FUNC-0069`） | `edb6a4200`（2026-12-20 21:07 UTC+8，`KB-EDU-0014–0028`） | 共 **100 条**（66 `KB-FUNC` + 28 `KB-EDU` + 6 其它），最大功能编号 `KB-FUNC-0069` |
| `focus-tiger/docs/product-knowledge-base.md` | `eace2ba12`（2026-12-31 13:28 UTC+8，`T165-K1` 清理 Slack 外链） | `edb6a4200`（2026-12-20 21:07 UTC+8） | 知识库源文档，需与上方 JSON 同步刷新 |

*(注：经 `git grep` 实查，`help-center.json` 与 `productKnowledgeCatalog.json` 中**已无**残余 Slack 邀请链接、`twinsology.com`、`$29.99` 或 `⌃⌘⇧S`/`⌥⇧S` 旧文案——`KB_EDU_0008` 中的 "not slacking" 为英文单词"懈怠"，非 Slack 软件。主要缺口是**旧词条正文未随新功能刷新** + **T145–T165 约 14 项核心新功能完全缺席**。)*

---

## 2. 必须刷新的既有过期词条（共 6 项，覆盖 `help-center.json` + `productKnowledgeCatalog.json` + `product-knowledge-base.md`）

| 词条 ID | 当前过期点 | 需更新为最新主干真相（EN / JA / ZH 三语） |
|---|---|---|
| **`KB-FUNC-0068`**（App 快捷键） | 正文仍只写 `Space` 与 `⌘E`，且仍指引去 `Preferences → Sit shortcut` | 完整更新为 **7 项真实快捷键** + **`Preferences → Hot Keys`**（`⌘/` 速查）：Global on Mac（**`⌘⇧Y`** 随时语音指令、**`⌘⇧M`** 一键静坐，备选 **`⌃⌥S`**）；Inside Samatia（`⌘K` 全局指令条、`Space`、`⌘E`、`⌘,`、`⌘/`、`Esc`） |
| **`KB-FUNC-0051`**（Sit shortcut） | 仍指向旧 `Preferences → Sit shortcut` 口径 | 同步指向 **`Preferences → Hot Keys`**，写明默认 3 键 **`⌘⇧M`**（备选 **`⌃⌥S`**）及自定义改键/防冲突校验 |
| **`KB-FUNC-0055`**（邮箱登录与备份） | 仅写旧版「邮箱恢复/保存练习天」 | 同步更新为 **`T160` 统一 Account Hub（账号中心）**：顶栏 `Sign in` / 账号头像打开唯一面板，集中管理「邮箱 OTP 登录与会员权益」「本机/iCloud Drive/加密云备份（`T159`）」「Focus Circle 成员身份换机绑定」；明示私人倾诉纯本机留存 |
| **`KB-FUNC-0003` & `KB-FUNC-0015`**（备份与恢复） | 仅写手动导出/导入 JSON 文件 | 补充 **`T159` 一键本地安全备份 + 可选 iCloud Drive 自动同步备份**，以及 Account Hub 内统一查看备份状态 |
| **`KB-FUNC-0031`**（加入社群） | 仍泛泛写 `Join our community` | 明确说明已彻底去 Slack 化，社群入口收口为 **App 内 `The Quiet Circle`（实时共修 + `Quiet Practice Notes` 异步手记板）+ `samatia.app` 自建邮件通讯（Newsletter）** |
| **`KB-FUNC-0052`**（首页 Today 卡片） | 未说明零分钟柔和状态 | 补充 **`T158`** 口径：未练习时以温和 `quiet days` 呈现（零压力、零红字催促），并同步官网主域名 **`samatia.app`** |

---

## 3. 必须新增的 Help Center 文章与 KB 短答（建议编号 `KB-FUNC-0070` – `KB-FUNC-0083`，共 14 项）

| 建议 ID | 对应任务 / PR | 主题（EN / JA / ZH 三语） | 核心内容要点（严格按主干真实实现） |
|---|---|---|---|
| **`KB-FUNC-0070`** | `T162` + `T163` + `#2986` | **Samatia Voice OS · 全局语音与文字指令（`⌘K` / `⌘⇧Y`）** | 任意界面点顶栏轻麦、按 `⌘K` 或系统级全局热键 `⌘⇧Y` 直接向阿寅提要求（如「做 10 分钟呼吸」「打开日记」「备份数据」）；与 Thought Drop 严格隔离；安全操作直接执行并语音反馈，备份/恢复等敏感操作跳转并柔光高亮按钮等待用户点击确认；支持顶栏搜索入口 |
| **`KB-FUNC-0071`** | `T164` | **Preferences → `Hot Keys` 快捷键总览与 `⌘/` 速查** | 说明如何通过 `⌘/`、`Preferences → Hot Keys` 或语音说 "Show hot keys" 查看全部 7 个全局/应用内快捷键并开关/改键 |
| **`KB-FUNC-0072`** | `T160` | **Unified Account Hub（统一账号中心与小圈子身份绑定）** | 邮箱 OTP 登录后自动整合会员权益、备份状态与 Focus Circle 成员 ID 绑定（换新 Mac 自动找回小圈子身份）；私人倾诉绝不上传云端 |
| **`KB-FUNC-0073`** | `T159` | **一键本机备份与可选 iCloud Drive 自动备份** | 在 Account Hub / Backup 中一键导出安全备份，或开启 macOS iCloud Drive 自动备份文件夹，换机零痛迁移 |
| **`KB-FUNC-0074`** | `T154` | **The Quiet Circle · 实时同步共修、4 态陪伴与共同纪念** | 实时感知同伴同坐（4 种安静在场状态）、低压力新人欢迎层、无声致意（Silent Bow）与共同纪念留痕，零聊天刷屏、零排名；弱网自动本地快照静默重连 |
| **`KB-FUNC-0075`** | `T155` | **AI Reflection Companion & Reflection Moments（反思陪伴与觉察时刻）** | 本地运行的温和反思陪伴：基于近期练习轨迹给出有证据锚点的短回顾，用户确认后可珍藏为 Reflection Moments（纯本机存储，含危机安全门控） |
| **`KB-FUNC-0076`** | `T145` + `T146` + `T147` | **Inner Capability Timeline、Clarity Moments 与成长作品集（Growth Portfolio）** | 不打分、不设连胜红线：在「Where you are」里按时间轴看见内在能力成长、呼吸/静坐/接地后记录的 Clarity Moments 与个人成长作品集 |
| **`KB-FUNC-0077`** | `T152` | **Personal Ritual Builder（自定义个人仪式与 5 套 `My ××` 预设）** | 自由编排包含呼吸、静坐、`grounding`（接地）、`reflection`（反思）的个人仪式，开箱提供 5 套 `My ××` 模板，并支持生成直接分享链接 |
| **`KB-FUNC-0078`** | `T153` | **Quiet Wisdom Cards（静心感悟卡与桌面壁纸）** | 收集与珍藏属于自己的静心短句卡（纯本机留存），并可在 Wallpapers 中设为桌面静心壁纸 |
| **`KB-FUNC-0079`** | `T148` | **macOS Menu Bar Popover（顶部菜单栏轻量静坐与静音同步）** | 从 Mac 顶部菜单栏阿寅图标一键开启后台静坐、查看倒计时，并与主窗口共享单一练习账本与 `T139` 办公室真静音开关 |
| **`KB-FUNC-0080`** | `T149` + `T150` + `T151` | **macOS 原生联动：Apple Shortcuts、Apple Focus 与桌面小组件（Widgets）** | 支持 `samatia://` 安全校验的 Apple Shortcuts 预设、与 Apple Focus（专注模式）联动减少打扰，以及在 macOS 桌面添加 Samatia Widgets 查看今日静坐 |
| **`KB-FUNC-0081`** | `T156` + `T157` + `T161` + `#2991` | **和纸木质禅室、日夜同源窗光与 9 款白天禅室背景预设** | 无框禅室舞台支持 9 款白天 `0101V` 禅室背景预设、随昼夜时段平滑过渡与柔和自动夜暗，以及与背景光源同源的阿寅光影 |
| **`KB-FUNC-0082`** | `T139` + `#2967` | **办公室真静音模式（True Mute）与正版授权背景音景** | 随时一键开启全局办公室真静音（彻底静默阿寅语音、钵音与背景音，冷启动亦可选 Silent / With Yin's voice），并内置正版授权自然与禅室背景音景 |
| **`KB-FUNC-0083`** | `T141` + `T158` | **官网 `samatia.app`、会员三档定价与免费体验说明** | 明确官方站点 `samatia.app`、免费核心静坐/呼吸与每项进阶能力 3 次体验机会，以及三档清晰会员方案（月付 / 年付 / Sanctuary Lifetime 终身版，已彻底移除旧 Companion Add-on） |

---

## 4. 给 Grokie / Fixie 的 `T166` 实现与验收边界

- **改动文件范围**：
  1. `focus-tiger/src/locales/slices/help-center.json`（EN / JA / ZH 三语刷新 6 条旧文 + 新增 14 条 `KB_FUNC_0070`–`0083`）
  2. `focus-tiger/src/core/confide/productKnowledgeCatalog.json`（同步刷新 6 条 + 新增 14 条，配齐 EN/JA/ZH `keywords`、`factKeyEn`、`helpSectionId` 与 `helpCenterOrder`）
  3. `focus-tiger/docs/product-knowledge-base.md`（同步 SSOT 源文档）
  4. 对应校验与单测：`productKnowledgeCatalogGate.test.js`、`productKnowledgeCatalogBrandGuard.test.js`、`jaCopyGuards` 与 `npm run check:bundle-prepush` 全绿。
- **不许碰**：不动 `desktop/companion/` 模型权重与提示词架构、不动 `cloud/` Worker 路由、不改业务 UI 代码。
- **验收标准**：
  - Help Center 搜索 `⌘⇧Y` / `⌘⇧M` / `Account Hub` / `iCloud` / `Reflection Companion` / `Wisdom` / `Widget` / `samatia.app` 均能精准命中；
  - `voiceOsIntentRouter` Tier 3 知识兜底可准确返回上述新增短答；
  - EN/JA/ZH 零漏翻、零旧域名 `twinsology.com`、零旧快捷键 `⌃⌘⇧S`/`⌥⇧S`、零 Slack 邀请残留。
