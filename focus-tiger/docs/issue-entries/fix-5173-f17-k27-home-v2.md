---
ledger: fix-5173-f17-k27-home-v2
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/5173-f17-k27-home-v2 · F-17 Rise 反思卡 + K-27 Where 左栏分层

基线 `origin/develop` `25600808`（`2560080863cbaec9d61c7d80ffbc1df0812c418d`）。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。模拟测试 ≠ 人工已验。

## 逐项（推荐项 A）

| 项 | 基线现状 | 本支处理 |
|---|---|---|
| **F-17** Rise 后反思卡半透明，底下问候语与 Begin Practice 透出；卡片偏高挡住伸懒腰 | `#tiger-reflection-moment` 使用 Arrival 式玻璃，`#ft-home-idle-greeting` / `#ft-home-begin-practice` 仍显示；`max-height: min(72vh, …)` 与舞台重叠约 57% | 1) `homeLayoutV2DesignFreezeSkeleton.js`：`body…:has(#tiger-reflection-moment)` 高优先级隐藏 `#ft-wide-home-ctas` / greeting / Begin Practice。2) `TigerReflectionMoment.js`：首页 v2 下 `dataset.homeV2Dock=lower`，`max-height: min(36vh, calc(100dvh - 300px))`，内边距略收紧。 |
| **K-27** 左栏 Where 进度线已藏但 track-hint 仍在；`Come practice once today` 与顶句重复；目标/练习纸挤在同一滚动区 | `mountIntoHomeV2Where` 隐藏 track，但 skeleton 仍 `display:block` 画 track-hint；`nextEl` 与 `.ft-home-v2-where-copy` 同文案；分区标题对比弱 | 1) skeleton 隐藏 `.growth-journey-detail__track-hint`，并补 `.growth-journey-detail__next[hidden]{display:none!important}`（避免 `display:block` 压过 `[hidden]`）。2) `GrowthJourneyDetailUI._refresh`：v2 嵌入时若 `nextEl` 与顶句相同则 `hidden`。3) v2 强化 goals/notebook/paper 分隔线与加粗小标题；嵌入态练习纸补 `PRACTICE_PAPER_TITLE` 节标题（既有 locale，未改 en/zh/ja.json）。 |

## 未改 / 避碰确认

- `main.js` 零改动。
- 未碰 `WideIdleMoreMenu.js`、`ArrivalPracticeUI.js`、`DailyNoticingUI.js`、`SeasonalThemeChromeUI.js`、`ISSUE_LEDGER.md`、`TASKS.md`、`en.json`/`zh.json`/`ja.json`。
- 375 窄屏闲置态 Begin Practice / Sit with Yin / 右栏预览条叠压属既有响应式范围，本刀未扩修。

## 验证

- 相关单测（含新增 `fix-5173-f17-k27-home-v2.test.js`）+ 既有 skeleton / leftLive / TigerReflection / GrowthJourney 相关用例通过。
- `npm run audit:entry-signal-lint` / `docs:check` / `build`（收尾时跑）。
- 模拟点击 `http://127.0.0.1:5182/?product=1`（F-17 Rise 路径另加 `&sessionMinutes=1` 以便跳过时长芯片），截图 `/workspace/retest-5173-f17-k27/`。

## 模拟鼠标点击 4 维度结论（必须）

测试链接：`http://127.0.0.1:5182/?product=1`（小写；无实验室动画按钮）。宽屏 1280×800，窄屏 375×812。路径：冷启动点 Just looking → 观察 Where；F-17 再走 Sit（`#btn-focus` 代理）→ `__arrivalPractice.skipToBegin` → Rise → 反思卡 → Skip all / Continue 回到闲置。

### F-17

| 维度 | 1280×800 | 375×812 |
|---|---|---|
| **Bug** | 未发现：反思打开时 greeting / Begin Practice `display:none` 且不可见；关闭后两者恢复可见可点。 | 未发现本刀回归：反思打开时 greeting / Begin Practice 被 `:has` 规则隐藏；关闭后 DOM 显示规则恢复。 |
| **体验** | Rise→反思→Skip all→Continue 路径顺畅；卡片 `homeV2Dock=lower`、`max-height≈288px`，与舞台重叠约 0.40（基线约 0.57），阿寅上半身/伸懒腰区域更空。 | 同路径可达；窄屏反思卡宽约 199px、靠下停靠。关闭后闲置 CTA 是否「看见」仍受既有窄屏 park/叠层影响（非本刀引入）。 |
| **UI 排版** | 反思卡压低靠下、可滚动；无问候语/Begin Practice 透字。仍为暖米半透明玻璃（产品既有风格），可读。 | 反思卡可见且 CTA 隐藏契约成立；窄屏整体叠层嘈杂属既有问题。 |
| **是否可接受** | **可接受**（本刀范围内）。 | **本刀 F-17 契约可接受**；窄屏整体闲置排版另案。 |

### K-27

| 维度 | 1280×800 | 375×812 |
|---|---|---|
| **Bug** | 未发现：`track-hint` `display:none`；`Come practice once today` 在 Where 卡内仅 1 次；`What you want to practice` / `Practice Paper` 节标题可见。 | 同：hint 隐藏、next 去重、两节标题存在（probe：`comeCount=1`）。 |
| **体验** | 顶句与滚动区内 next 不再重复；目标与练习纸有分隔线与加粗小标题，不再像一整坨 10 段。 | 逻辑契约成立；窄屏 Where 可视区仍可能被其它 chrome 挤占（既有）。 |
| **UI 排版** | 7 天点 + Fr–Th 标签仍在；分区 border-top + 标题对比更清晰。 | 同契约；视觉干净度受窄屏整体布局限制。 |
| **是否可接受** | **可接受**。 | **本刀 K-27 契约可接受**。 |

### 截图路径

- `/workspace/retest-5173-f17-k27/1280x800-where-settled.png`
- `/workspace/retest-5173-f17-k27/1280x800-where-closeup.png`
- `/workspace/retest-5173-f17-k27/1280x800-f17-reflection.png`
- `/workspace/retest-5173-f17-k27/1280x800-after-reflection-dismiss.png`
- `/workspace/retest-5173-f17-k27/375x812-settled.png`
- `/workspace/retest-5173-f17-k27/375x812-where-settled.png`
- `/workspace/retest-5173-f17-k27/375x812-f17-reflection.png`
- `/workspace/retest-5173-f17-k27/375x812-after-reflection-dismiss.png`
- `/workspace/retest-5173-f17-k27/report.json`

## 复核补刀（2026-12-17 晚，父代理核图后）

首轮 1280 反思截图被冷启动卡「What would you like to do today?」遮住，关闭后截图被「Five moments with Yin」遮住；375 反思卡被 `calc(100vw - 176px)` 挤到约 199px 宽，引言「Progress is rarely a…」被截断。复核后在 `TigerReflectionMoment.js` 仅改窄屏 v2（≤479px）：

- 窄屏 v2 卡片宽度改为 `min(460px, calc(100vw - 32px))`（实测约 343px）。
- 窄屏 v2 `max-height` 改为 `min(52vh, calc(100dvh - 330px))`；底部改为 `max(96px, …)`，并以 inline `!important` 覆盖 `NarrowIdleShell` 对 `#tiger-reflection-moment` 的闲置底部 `!important` 固定（Rise 后该闲置 chrome 已隐藏）。
- 窄屏 v2 反思挂载期间把 `#ui-overlay` 从 z10 提到 `Z.PANEL`（15），高于左右栏 z12（与 Messages 面板同一做法），关闭时恢复原 inline 值。
- 1280 桌面停靠不变（宽 460、top≈416、bottom 665、max-height 288）。

复截前先等冷启动卡出现并点 Just looking；反思关闭后若出现 Five moments 则点 Got it。最终一趟截图（后缀 final3）已复制到下列规范文件名。

### 最终测量（final3）

| 视口 | 反思卡 | 裁切 | 遮挡 |
|---|---|---|---|
| 1280×800 | x410 y416 w460 h249，bottom 665 | scrollH=clientH=249，无被裁子元素 | 无冷启动 / Five moments；greeting、Begin Practice `display:none` |
| 375×812 | x16 y467 w343 h249，bottom 716，bottom 计算值 96px | scrollH=clientH=249，无被裁子元素 | 左栏底约 344，卡片顶 467，间距约 123px；`#ui-overlay` z=15 |

### 复核后 4 维度结论

| 维度 | 1280×800 | 375×812 |
|---|---|---|
| **Bug** | 未发现：无引导弹窗遮挡；反思期间问候语与 Begin Practice 隐藏；关闭后恢复（`1280x800-after-reflection-dismiss.png`）。 | 未发现反思卡本身的裁切：引言整句可见，标题、输入框、Skip / Continue 完整。 |
| **体验** | Rise→反思→关闭顺畅；阿寅脸和上半身、茶杯可见，卡片只压在下半身/坐垫附近。 | 卡片下移后不再与 WHERE YOU ARE 卡片叠在一起，阅读顺序清楚。 |
| **UI 排版** | 卡片靠下、内容完整、无透字，排版干净。 | 卡片宽约 343px，底部贴近底部进度条上方，未压住进度条文字。关闭反思后的 375 闲置页仍有右栏预览条（含 Five moments with Yin）与 Begin Practice / 底部图标叠压，属既有窄屏布局问题，本刀未扩修。 |
| **是否可接受** | **可接受**（本刀范围内，仍待 Armstrong 人工确认）。 | **反思卡本身可接受**；关闭后的 375 闲置叠压另案，不作为本刀通过依据。 |
