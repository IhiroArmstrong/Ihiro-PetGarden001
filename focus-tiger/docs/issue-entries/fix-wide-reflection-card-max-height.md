---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/wide-reflection-card-max-height · 宽屏 Reflection 卡片 36vh 限高导致结束打卡 / next-practice chip 落入折线下方

基线：任务指定 `origin/develop` `b353c3a0`，但开工时 `origin/develop` 已前进到 `5835bb6b`（其后合入 #2139 m35 音乐总开关、#2142 文档归档），本分支按「最新 origin/develop」基于 `5835bb6b` 建立。一 PR 一事，只改 Reflection 卡片高度/布局。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md`。

## 根因

`TigerReflectionMoment._buildDom()` 在首页 v2 且非窄屏（>479px）时给 `#tiger-reflection-moment` 写内联 `max-height: min(36vh, calc(100dvh - 300px))`（F-17「dock lower/compact 让 Yin 可见」），卡片 `bottom` 取宽屏 `homeClearanceBottomCss()`（135px，为首页 CTA 留位）。1280×800 下 36vh = 288px：修复前卡片 rect `[410, 377, 460, 288]`，结束打卡按钮 `Ease / Restless / Tired / Skip` 位于 y≈668，落在卡片底边（665）之下，被 `overflow-y:auto` 折进卡内滚动区，需要卡内滚动才能点到；点不到 Ease 也就到不了 "If you like, a small next step:" chip。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/TigerReflectionMoment.js` | 首页 v2 宽屏（非 narrowV2）构建卡片时注入样式 `#tiger-reflection-wide-v2-max-height`：`@media (min-width: 900px) and (min-height: 640px)` 下 `body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock])` 设 `bottom: 76px !important` 与 `max-height: min(52vh, calc(100dvh - 76px - 300px)) !important`（800 高时 = 416px）。卡片向下贴近底部进度条，增高部分主要向下生长，Yin 面部仍完整露在卡片上方。内联 36vh 字符串保留（`fix-5173-f17-k27-home-v2.test.js` 断言不变），`overflow-y:auto` 作为超长内容兜底保留。 |
| `focus-tiger/src/ui/wideReflectionCardMaxHeight.test.js` | 新增回归单测 3 条：宽屏上限 > 36vh、宽屏 bottom 下移 76px、窄屏 52vh 与 overflow 兜底不变。 |

未改 `homeLayoutV2ResponsiveZIndexFix.js`、`homeLayoutV2DesignFreezeSkeleton.js`、首页 CTA 隐藏规则、Sign in、悬停 `?`。

## 闸门

- `node --test`：`wideReflectionCardMaxHeight.test.js`、`TigerReflectionMoment.test.js`、`retestF139F109Fixes.test.js`、`homeLayoutV2DesignFreezeSkeleton.test.js`、`fix-5173-f17-k27-home-v2.test.js`、`homeLayoutV2ResponsiveZIndexFix.test.js`、`SessionEndFlow.test.js`、`sessionChromeSync.test.js` → 58/58 通过。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 成功。

## 模拟鼠标点击实测（`http://127.0.0.1:5182/?product=1`，Playwright）

修复前对照：`/workspace/retest-wide-reflection-hide-home-ctas/1280x800-02-reflection-checkin.png`（卡片 288px，打卡按钮在折线下方）。

| 截图 | 观察 / 测量 |
|---|---|
| `/workspace/retest-wide-reflection-card-max-height/1280x800-01-reflection-checkin.png` | 卡片 rect `[410, 343, 460, 381]`，`scrollHeight 381 = clientHeight 381`，`scrollTop 0`；"Right now, which feels closer?" 与 Ease / Restless / Tired / Skip 及底部 "You are building more than today's result." 全部在卡片内、视口内，四个按钮 `elementFromPoint` 均命中自身。Yin 面部完整可见。 |
| `/workspace/retest-wide-reflection-card-max-height/1280x800-02-reflection-next-chip.png` | 不滚动卡片，直接鼠标点击 Ease 后出现 "If you like, a small next step:" + "Same length as last time" + "Not now"。卡片 rect `[410, 345, 460, 379]`，`scrollHeight 379 = clientHeight 379`；prompt / chip / Not now 均在卡片内且命中自身。 |
| `/workspace/retest-wide-reflection-card-max-height/1280x800-03-home-after-exit.png` | Skip all → Continue 退出后回首页，"Whenever you are ready." 与 Begin Practice 恢复。 |
| `/workspace/retest-wide-reflection-card-max-height/375x812-01-reflection.png` | 窄屏 Reflection 卡片布局与修复前一致，Skip all / Skip / Continue 与底部文案完整可见，无裁切。 |

备注：结束打卡 10 秒（`AWAKEN_AUTO_DISMISS_MS`）后自动收起；CDP 截图耗时较长，异步截图曾拍到打卡已收起的状态，已保留打卡仍显示时拍下的 01 图。全程 0 console/page error，无 Lab 面板。

## 4 维度模拟测试结论（模拟测试 ≠ 人工已验）

1. **Bug**：宽屏 1280×800 Reflection 结束打卡（Ease / Restless / Tired / Skip）与 next-practice chip（If you like, a small next step: / Same length as last time / Not now）现在无需卡内滚动即可完整看到并直接点击，`scrollHeight = clientHeight`。原问题未再出现。
2. **体验**：点 Ease 直接进入 chip，不必先在卡内滚动；退出流程正常。注意打卡只有约 10 秒停留时间，超时会自动收起（既有行为，非本刀引入）。
3. **UI 排版**：宽屏卡片下移到距底 76px，底边与底部进度条约留 20px 间距，不重叠；卡片顶部仍在 Yin 下巴下方，Yin 面部完整可见，只有身体/尾巴部分被卡片遮住（与修复前同类）。375 窄屏 Reflection 无回归；窄屏顶栏 "Samat" 裁切、窄屏退出后提示气泡与问候语重叠属于本基线既有现象（375 顶栏修复尚未合入 develop），非本刀范围。宽屏退出后首页问候语两侧隐约可见底层阶段文字，属既有现象。
4. **结论**：就本刀目标而言**可接受**。模拟测试 ≠ 人工已验。
