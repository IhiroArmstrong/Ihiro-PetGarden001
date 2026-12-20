# Coordie 只读 UX 与代码根因排查合集（COO-6 ～ COO-13）· 2026-12-14 / 15

- 整理：Coordie-协调员&总管 · 导出日期 2026-12-20（上海时间）
- 建议入仓路径：`focus-tiger/docs/qa/ux-root-cause-audit-2026-12-14.md`
- 排查时间：2026-12-14 21:10 至 2026-12-15 03:06（上海时间）这一批 5173 批量测试期间
- 排查基线：`develop` `41c74b0cd1ec7226a0e76217448cd0b5eddd63a2`（PR #2073 合入后）
- 方式：只读代码核对 + 开发页 `/?product=1` 观察；未改产品代码
- **时点说明**：这是基线时点的排查记录。此后的 PR 可能已经处理了其中一部分，本文不代表当前 `develop` 的现状；再次派修前需按最新 `develop` 复核。
- 入账对照：这 8 次排查对应仓库批量记录 [docs-handtest-2026-12-14-5173-batch.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/issue-entries/docs-handtest-2026-12-14-5173-batch.md) 中来源为 Coordie 的条目（第 9、22、23、26、27、28、29、30、31、32、33、34、35 项），以及 [docs-handtest-2026-12-16-5173-batch-update.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/issue-entries/docs-handtest-2026-12-16-5173-batch-update.md) 的状态更新。

---

## 总览

| # | 排查 | 5173 批量编号 | 类型 | 当时建议 |
|---|---|---|---|---|
| 1 | Where you are · Add goal 点了没反应（COO-6） | 28（相邻 27） | 缺反馈 | 未勾选本机保存时给出可见提示 |
| 2 | Thought Drop 答非所问与 Keep / Not now（COO-7） | 29、9 | Bug | 修 menu 类问句路由、补身份回答、修 `[hidden]` 样式；不重开自动生成 |
| 3 | Sit with a question 坐中卡片、计时、音乐、声音面板（COO-8） | 23、35 | 样式 + 设计口径 | 先清玻璃卡残留；不回退声音面板 |
| 4 | Daily noticing 卡片样式、保存与回看（COO-9） | 22、30、31 | 样式 + 产品建议 | 两种卡片状态一起打磨；另做独立回看列表 |
| 5 | Ground exercise 节奏与朗读（COO-10） | 32 | 产品建议 | 加 Next / 暂停、句间留白、结束等用户关闭 |
| 6 | 菜单二级分组展开不记忆（COO-11） | 33 | 产品建议 | 跨打开记住展开分组 |
| 7 | 邮箱登录作用范围与 Sign out（COO-12） | 26 | 说明缺失 | 账号卡说明登录作用；Preferences 底部加登录后可见的 Sign out |
| 8 | Preferences 里重复的 My Favorites（COO-13） | 34 | 产品建议 | 只删 Preferences 列表里的 MY FAVORITES 块 |

---

## 1. Where you are · Add goal（COO-6）

- **现象**：在左栏 Where you are 的目标区点 `Add goal`，有时没有任何反应。
- **根因**：未勾选「只保存在这台设备」同意框时，保存逻辑直接静默返回，不给任何提示（#1909 的设计如此：未同意不保存）。
- **核对**：
  - 在全新打开的 `/?product=1` 上，同意勾选框本身可以正常点击，没有复现「勾选框失灵」。
  - 清空存储后重新加载时，`cold-start-goal-backdrop` 可能盖住控件。
- **相邻问题（批量第 27 项）**：#2048 把成长旅程详情嵌进左栏后，进度线藏了、解释句还在，`Come practice once today` 重复出现，目标和练习纸叠在同一滚动区，左栏分不清几块。建议整卡重做之前先定展示方式。
- **建议**：未勾选同意框时点 `Add goal`，给出可见提示（例如高亮勾选框并说明需要先勾选）。

## 2. Thought Drop（COO-7）

- **现象**：问 menu、who is Yin、your name 时答非所问；保存后 `Keep / Not now` 看起来还在。
- **根因**：
  1. **产品位置类问句漏识别**：包含 `menu` / `manual` / `this product` / `this app` 的操作类 where 问句，`hasConfideProductObject=false`，没有被识别为产品问题，落到固定的 noticing 句。
  2. **身份问句没有身份语料**：`who is Yin` 逐字匹配到知识库语音文 `HELP_CENTER_ARTICLE_KB_FUNC_0039_BODY`，回答与问题无关；全仓没有 `"My name is Yin"` 这类 `what is your name` 的回答。
  3. **Keep / Not now 隐藏失效**：保存后按钮已标隐藏，但 `.confide-to-yin__memory-consent-actions` 的样式是 `display: flex`，且没有 `[hidden]` 覆盖规则，所以按钮仍显示、点了像没反应（与批量第 7、8 项同类：hidden 被 display 盖掉）。
  4. **Share 按钮**：`Share`（`CONFIDE_PANEL_SEND`）在输入为空时由 `_syncSendEnabled` 置为禁用，属正常行为。
- **口径**：首包里暂时关掉的只是 Confide 提问时的「Local AI 自动生成回答」，这些问题不是因为关掉自动生成。
- **建议**：三处一起修——产品位置类问句路由到帮助中心 / 产品说明；补身份回答；加 `[hidden] { display: none }` 之类的覆盖规则真正藏起 Keep / Not now。**不要重新打开自动生成。**

## 3. Sit with a question（COO-8）

- **坐中提示框不像标准框**：`ContemplativeInquiryUI` 在坐中仍保留半透明玻璃卡背景。原因是 `createGlassCard` 写入了内联的背景、边框、阴影和模糊，而 `.is-sitting-picture` 的覆盖没有 `!important`，盖不住内联样式（批量第 23 项）。
- **左上角 `Focusing 00:31`**：来自 Home V2 `calm-copy` 复制的 `hud-time`，尽管 `liveClockOverlay=false`。
- **练习没有音乐**：T79-R1 在 `_startSit` 中有意没有调用 `startSittingMusic`，与用户「默认应有坐中音乐」的印象冲突（批量第 35 项）。
- **声音总开关**：没有找到覆盖所有练习的全局声音总开关，这是 Cold-Start Sound Brief 的设计，不是丢失的功能。
- **声音面板形态**：音频面板从 2 个标签页（`Ambience / Chimes`，`38f47658`）变为单列（`Music / Sitting bells / Voice`，`tabBar.hidden=true`），发生在 #1453。
- **建议**：先清理坐中玻璃卡残留；不要把声音面板回退到两个月前的形态；音乐和总开关是否调整，需要 Armstrong 重新拍板，不当成丢失功能恢复。

## 4. Daily noticing（COO-9）

- **卡片样式**：结束卡和输入卡共用同一张 `Daily noticing` 卡；外层玻璃样式合规，但没有内边距，操作区又套了一层底，`Done` 按钮占满整宽，输入框接近不透明，聚焦时是系统橙色（批量第 22 项）。
- **保存位置**：非危机文字写入 `focus-tiger.growth-journal.v1`（`source: "diary"`），与 Thought Drop / Confide 共用；目前没有查看界面，隐私页只能整批删除。
- **`focus-tiger.daily-noticing.v1`** 只保存日期、提示、跳过和危机标记，不保存正文。
- **回看**：T106 当时明确不做回看界面，并禁止挂到 `What Yin remembers`（批量第 31 项）。
- **麦克风**：Daily noticing 文字录入没有麦克风；麦克风当时只接了 4 处，Daily noticing 等 5 处自由文本没接（批量第 30 项）。
- **建议**：输入卡和结束卡两种状态一起按统一卡片规范打磨；另做一个独立的 noticing 历史列表，与 Inner Mirror 周回看分开。是否加麦克风、是否加回看，待 Armstrong 拍板。

## 5. Ground exercise（COO-10，Relates to #636）

- **现象**：练习像在赶进度，朗读偏快（批量第 32 项）。
- **节奏**：
  - Feel the Ground 最初约 20 秒自动推进；现在是 4 句，依次 7 + 7 + 7 + 6 秒，结束句 2.5 秒后自动关闭，没有 `Next` 按钮。
  - Look Around 5-4-3-2-1 每步 9 秒，结束 2.5 秒。
- **朗读**：跟随 `"Read practice guidance aloud"` 设置（默认关闭），使用系统默认语速；#1163 去掉了 `-0.08` 的放慢，因为放慢后英文听起来更沙哑。
- **声音**：练习期间会临时播放环境音乐。
- **建议**：加 `Next` / 暂停；每句之后留一段安静间隔；最后一句等用户自己关闭。不要先改全局 TTS 语速。

## 6. 菜单二级分组展开不记忆（COO-11）

- **现象**：展开 Quiet gifts、You are not alone、Preferences、Rituals 等二级分组后，关闭再打开又缩回去（批量第 33 项）。
- **根因**：分组展开状态只保存在当次打开的会话里。矮窗口重开时回到默认的 `Practice + Records`；高窗口从图标入口进入时会清空展开集合（D.3 规格）。收藏（My Favorites）会持久保存，展开状态不会。
- **建议**：跨打开记住已展开的分组集合，同时保留新用户的默认展开和新手图标深链进入时的行为。

## 7. 邮箱登录作用范围与 Sign out（COO-12）

- **现象**：不清楚登录有什么用、保存是否等于 Backup；想在 Preferences 底部找到 Sign out（批量第 26 项）。
- **核对**：
  - 邮箱登录开启的是**云端练习备份**（云端 schema v3，是本机 schema v10 的子集，`localSentences` 不上传），**不会**统一购买记录、收藏或 Focus Circle。
  - 云备份不等于本机文件 Backup & restore。
  - 登录成功后，账号卡上的验证码输入框仍保留（该输入框也用于 `Delete cloud copy`），且登录后没有清空。
  - 右上角账号按钮打开的是同一张账号卡，没有下拉菜单。
  - `Preferences` 底部没有 `Sign out`（Sign out 只在账号页）。
- **建议**：在账号卡上说明登录的作用范围；在 `Preferences` 底部加一个仅登录后显示的 `Sign out`。

## 8. Preferences 里重复的 My Favorites（COO-13）

- **现象**：单独打开的 Preferences 列表顶部出现 `MY FAVORITES`，与菜单里的收藏区重复，应删掉（批量第 34 项）。
- **根因**：齿轮图标的 `openPreferencesCatalog` 打开 `MENU_GROUP_PREFERENCES`，而 `injectMenuFavoritesSection` 对单独打开的单分组列表也会在顶部插入 `MY FAVORITES`，并把已收藏的设置项从原来的分组移走。
- **建议**：只删 Preferences 列表里的 `MY FAVORITES` 块，并让已收藏的设置留在原来的分组里；其它菜单里的收藏区不动。

---

## 当时状态
- 排查完成时，这批问题都还没有修复 PR，也没有写成已拍板。
- 2026-12-16 汇总核对时，上述 Coordie 条目仍标为「未修」或「未修（待拍板）」。
- 之后是否已有修复，请以最新 `develop` 与账本为准。
