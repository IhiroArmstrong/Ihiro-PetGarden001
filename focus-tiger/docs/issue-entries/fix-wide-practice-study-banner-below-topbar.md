---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/wide-practice-study-banner-below-topbar · 宽屏 1280 首页 v2 Practice Study 顶部横幅被顶栏裁切 + 375 窄屏横幅被 Calm / TODAY 卡压住

基线：已 rebase 到最新 `origin/develop` `87faf838`（含 `#2165`）。一刀一事，只处理 Practice Study 首次练习邀请横幅（`#practice-study-first-sit-invite`）：① 1280 宽屏首页 v2 下在顶栏下方的纵向位置；② 375 窄屏首页 v2 下被左列 Calm / TODAY 卡压住的层级。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md` 已有行。

## 根因

- 横幅挂在 `#ui-overlay`（`position: fixed; z-index: 10`）里，自身 `z-index: Z.OVERLAY_DIM(17)` 只在 overlay 层叠上下文内比较；首页 v2 顶栏 `#ft-home-v2-skeleton-topbar` 在 body 上 `z-index: CLUSTER+2 = 14`，高 48px，因此压在 overlay 内容之上。
- 横幅 `tryShow()` 时内联 `top = homeClearanceTopCss()`，宽屏返回 `max(12px, calc(env(safe-area-inset-top) + 10px))` ≈ 12px，横幅上沿落在 48px 顶栏之下，上沿被顶栏盖住/裁切。
- 375 窄屏：`#ui-overlay`（z10）低于 v2 左列 `#ft-home-v2-left`（body，z CLUSTER 12），左列上的 Calm / TODAY 卡压住横幅中段与 `Learn about Practice Study` 按钮。
- 与此前花瓣欢迎气泡、375 Honesty 面板、`#2165` 邮件提示卡的同类问题同一根因。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/PracticeStudyFirstSitInviteUI.js` | ① 仅在本组件自己的样式里追加 `body.ft-home-layout-v2 #practice-study-first-sit-invite` 规则：宽屏 `top: max(max(12px, safe-area+10px), calc(safe-area + var(--ft-v2-topbar-height, 48px) + var(--ft-v2-topbar-gap, 8px))) !important`（= 56px），覆盖内联 top；窄屏（`max-width: 479px`）取 `max(窄屏 ActionBar 让位 66px, 顶栏 48px + 8px)`，即保持原 66px。② 续修：追加 `@media (max-width: 479px) { body.ft-home-layout-v2.ft-home-v2-phone:has(#practice-study-first-sit-invite) #ui-overlay { z-index: Z.JOURNEY_LOG_DIM(31) } }`，横幅挂载期间把 overlay 抬到 31（高于左列 12 与窄屏 idle shell 30，低于手机顶栏 32）；`:has()` 在横幅移出 DOM 后不再匹配，overlay 自动回到 10。层级只用 `Z.*` 常量。 |
| `focus-tiger/src/ui/practiceStudyFirstSitInviteV2TopBar.test.js` | 回归单测：原 4 条（顶栏让位）+ 续修新增 4 条（375 抬升选择器与 `Z.JOURNEY_LOG_DIM`、层级关系 12 < 31 < 32、`:has()` 释放、抬升只在窄屏媒体查询内且宽屏顶栏让位规则仍在）。 |
| `focus-tiger/docs/issue-entries/fix-wide-practice-study-banner-below-topbar.md` | 本旁路记录。 |

说明：`#2165` 的 `EmailJourneySitCompletePromptUI.js` 用的是同一选择器写法 `body.ft-home-layout-v2.ft-home-v2-phone:has(#<root>) #ui-overlay`，但抬到 `Z.PANEL(15)`；本刀按派单要求抬到 `Z.JOURNEY_LOG_DIM(31)`，与 375 Honesty 面板（`HonestyCheckInUI.js`）一致，可同时越过窄屏 idle shell（30）。

未触碰 `homeLayoutV2ResponsiveZIndexFix.js`、`HonestyCheckInUI.js`、`HonestyBridgeCtaUI.js`、`EmailJourneySitCompletePromptUI.js`、`OnboardingHintsUI.js`、`ISSUE_LEDGER.md`。

## 闸门（rebase 到 `87faf838` 并续修后重跑）

- `node --test`：`practiceStudyFirstSitInviteV2TopBar.test.js`、`homeLayoutV2DesignFreezeSkeleton.test.js`、`homeLayoutV2ResponsiveZIndexFix.test.js`、`practiceStudyConsentPanel.test.js`、`EmailJourneySitCompletePromptUI.test.js` → 22/22 通过。
- `check:z-index` OK；`check:z-index-literals` OK（raw hits 0）；`check:z-index-tokens` OK；`audit:entry-signal-lint` OK；`docs:check` OK；`npm run build` 成功（随后已删 `dist`）。

## 模拟鼠标点击实测（`http://127.0.0.1:5201/?product=1`，Playwright，rebase + 375 续修后）

流程：关掉冷启动 Why Samatia 卡片（Skip / Got it）→ 1280 点 `⋯` → Honesty Check-in（375 直接点 Honesty 球）→ `A brief moment` → 等 bridge CTA → `No` → Practice Study 横幅出现。
注：本机负载高，截图单张耗时 35–44s，超过横幅 10s 自动消失时间；因此在横幅出现、完成探测后临时清掉页面定时器以保住横幅，再截图、点 `Not now`。探测数据均在冻结前取得。

| 截图 | 观察 |
|---|---|
| `/workspace/retest-wide-practice-study-banner-below-topbar/v2-1280x800-01-banner-open.png` | 横幅完整位于顶栏下方：计算 `top: 56px`，rect = [480, 56.6, 320, 171.5]，顶栏 [0,0,1280,48]（z14），间距约 8px；上沿圆角完整。`#ui-overlay` 仍为 10（宽屏不抬升）。`elementFromPoint`：上沿、左上、右上、正文、中部、底部、`Learn about Practice Study`、`Not now` 全部命中横幅自身。Begin Practice 与 `⋯` 命中自身。 |
| `/workspace/retest-wide-practice-study-banner-below-topbar/v2-1280x800-02-banner-closed.png` | 点 `Not now`（日志 `clicked Not now`）后横幅消失，首页恢复正常，overlay 10，Begin Practice 与 `⋯` 命中自身。 |
| `/workspace/retest-wide-practice-study-banner-below-topbar/v2-375x812-01-banner-open.png` | 横幅 `top: 66px`，rect = [93.8, 66.6, 187.5, 310.7]，顶栏 bottom 48（z32）。`#ui-overlay` = **31**，左列 12。`elementFromPoint`：上沿、左上、右上、正文、中部、底部、`Learn about Practice Study`、`Not now` **全部命中横幅自身**，不再命中 Calm / TODAY 卡。截图中横幅完整浮在 Calm / TODAY 卡之上，正文与两个按钮完整可见。 |
| `/workspace/retest-wide-practice-study-banner-below-topbar/v2-375x812-02-banner-closed.png` | 点 `Not now` 后横幅消失，`#ui-overlay` 回到 **10**。Calm / TODAY 卡恢复可见。该截图来自未冻结定时器的一次运行：截图期间 Why Samatia 冷启动卡（"A quieter desk"）开始淡入，画面下半部 Begin Practice 与三枚首页球被其淡入遮罩盖住/变淡；探测时三枚首页球命中的是 `why-samatia-deck-card`。这是冷启动引导卡的出现时机，与本刀层级改动无关（冻结定时器的同流程运行中，关闭后三枚首页球均命中自身）。 |

全程 0 console/page error，`/?product=1` 下无 Lab 面板。
关闭横幅后的 "Want a way back if this device forgets?"（`#email-journey-sit-complete-prompt`）提示卡：本次几轮运行中均未出现（冻结定时器会阻止其弹出；未冻结的一轮被冷启动卡打断），因此**本轮未能复核**它在 375 上的层级；它由 `#2165` 自身规则处理，本刀未改该组件。

## 4 维度模拟测试结论（模拟测试 ≠ 人工已验）

1. **Bug**：1280 顶栏裁切已修复——横幅 `top: 56px`，完整在 48px 顶栏下方，上沿不裁切。375 被 Calm / TODAY 卡压住的问题已修复——横幅打开时 overlay 抬到 31，8 个探测点全部命中横幅，关闭后回到 10。
2. **体验**：`Not now` 在 1280 与 375 均能点中并关闭横幅；375 的 `Learn about Practice Study` 现在可见且可点（修复前被 TODAY 卡吞掉点击）。未发现新的体验问题。
3. **UI 排版**：1280 横幅居中、圆角完整、与顶栏间距约 8px，排版可接受。375 横幅位于顶栏下方 66px，完整浮在左列卡片上方，文字换行正常、按钮完整，排版可接受。375 关闭截图下半部被冷启动 Why Samatia 卡淡入遮住，属测试时机，不是排版回归。
4. **结论**：就本刀两项目标（1280 不被顶栏裁切、375 不被 Calm / TODAY 压住）而言**可以接受**；关闭后邮件提示卡的 375 层级本轮未能复核，建议人工验收时顺带看一眼。模拟测试 ≠ 人工已验。
