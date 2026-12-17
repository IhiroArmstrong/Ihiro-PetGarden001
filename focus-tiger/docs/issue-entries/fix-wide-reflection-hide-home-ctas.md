---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/wide-reflection-hide-home-ctas · 宽屏 Reflection 打开时隐藏首页 "Whenever you are ready." 与 Begin Practice

基线 `origin/develop` `b353c3a0`。一 PR 一事，只处理宽屏 Reflection 与首页 CTA 的显隐/层级。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 `ISSUE_LEDGER.md` 已有行。

## 根因

1. **层叠上下文**：`#tiger-reflection-moment` 挂在 `#ui-overlay`（`position: fixed; z-index: 10`）里。即便卡片自身 `z-index: GLASS_CARD_FRONT(19)`，它也只在 z10 的层叠上下文内比较；宽屏 `#session-start-dock` 为 `z-index: DOCK(16)`，所以首页 `#ft-wide-home-ctas`（含 `position: fixed` 的问候语与 Begin Practice）整体压在 Reflection 卡之上。
2. **`[hidden]` 在宽屏 v2 不生效**：Reflection 打开时 `WideIdleMoreMenu._sync` 会给 `#ft-wide-home-ctas` 设 `hidden`，但 `homeLayoutV2DesignFreezeSkeleton.js` 的 `body.….ft-home-v2-desktop #ft-wide-home-ctas { display: block !important }` 覆盖了 `.ft-wide-home-ctas[hidden]`。
3. 既有 F-17 规则 `body…:has(#tiger-reflection-moment) #ft-wide-home-ctas { display: none !important }` 在当前 develop 上实测已能让 CTA `display: none`；本刀补的是层级兜底与 CTA 不可交互兜底，即使将来 F-17 规则被其它 display 规则压过，CTA 也不会再透出或被点到。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/homeLayoutV2ResponsiveZIndexFix.js` | 新增：`body.ft-home-layout-v2:has(#tiger-reflection-moment) #ui-overlay { z-index: 19 !important }`，Reflection 挂载期间把 overlay 提到 dock(16) 之上；新增：同一条件下 `#ft-wide-home-ctas` 及其内 `#ft-home-begin-practice` / `#ft-home-idle-greeting` `visibility: hidden !important; pointer-events: none !important; opacity: 0 !important`。Reflection 关闭时 `_teardownDom()` 移除 `#tiger-reflection-moment`，两条规则自动失效，首页 CTA 恢复。 |
| `focus-tiger/src/ui/wideReflectionHideHomeCtas.test.js` | 新增回归单测 4 条。 |

**与修复丙 `fix/i23-wide-sit-hide-begin-practice` 的冲突规避**：未改 `homeLayoutV2DesignFreezeSkeleton.js`，丙的 `#ft-wide-home-ctas[hidden]` CSS 块不在本刀 diff 内；本刀只改 `homeLayoutV2ResponsiveZIndexFix.js`。

**范围**：规则只以 `#tiger-reflection-moment` 是否挂载为条件。Guided meditation / Thought Drop 不挂载该节点，不受影响；它们若经 `overlayActive` 抑制首页 CTA，仍走原有 `hidden` 路径（由丙的 `[hidden]` 规则负责）。

## 闸门

- `node --test` 相关单测：`wideReflectionHideHomeCtas.test.js`、`homeLayoutV2ResponsiveZIndexFix.test.js`、`homeLayoutV2DesignFreezeSkeleton.test.js`、`retestF139F109Fixes.test.js`、`fix-5173-f17-k27-home-v2.test.js`、`WideIdleMoreMenu.test.js`、`TigerReflectionMoment.test.js` → 73/73 通过。
- `npm run audit:entry-signal-lint` OK；`npm run docs:check` OK；`npm run build` 成功。
- 中途 `/workspace/wt-retest-19-bing/focus-tiger/node_modules`（本 worktree 的 node_modules 软链目标）被移除，已改链到 `/workspace/wt-wide-where-card-bottom-clip/focus-tiger/node_modules` 后重跑通过；软链不入库。

## 模拟鼠标点击实测（`http://127.0.0.1:5182/?product=1`，Playwright）

修复前对照：`/workspace/verify-pr2135/04-wide-f139-checkin.png`、`/workspace/verify-pr2135/05-wide-f139-chip.png`（Begin Practice 与问候语压在 Reflection 卡底部）。

| 截图 | 观察 |
|---|---|
| `/workspace/retest-wide-reflection-hide-home-ctas/1280x800-01-home-before-practice.png` | 首页 "Whenever you are ready." + Begin Practice 正常显示，Begin Practice 命中自身。 |
| `/workspace/retest-wide-reflection-hide-home-ctas/1280x800-02-reflection-checkin.png` | Reflection（Chosen direction: Meditation）+ 结束打卡 "Right now, which feels closer?"；问候语与 Begin Practice 完全不显示。计算样式：CTA `display:none`、`visibility:hidden`，rect 0；`#ui-overlay` z-index 19 > dock 16。 |
| `/workspace/retest-wide-reflection-hide-home-ctas/1280x800-03-reflection-chip.png` | Reflection 仍打开，底部干净，无首页 CTA。**注意**：该图里没有出现 "If you like, a small next step:" chip——打卡按钮位于 36vh 限高卡片的折线下方，脚本点击 Ease 未命中，打卡随后收起；chip 态本身**未截到**。同一时刻 CTA 计算样式仍为不显示。 |
| `/workspace/retest-wide-reflection-hide-home-ctas/1280x800-04-home-after-reflection-exit.png` | 退出 Reflection 回首页，"Whenever you are ready." + Begin Practice 恢复显示，Begin Practice 命中自身可点；`#ui-overlay` 回到 z10。 |
| `/workspace/retest-wide-reflection-hide-home-ctas/375x812-01-reflection.png` | 窄屏 Reflection 打开，窄屏首页 CTA 隐藏（visibility hidden / opacity 0），无重叠。 |
| `/workspace/retest-wide-reflection-hide-home-ctas/375x812-02-home-after-reflection-exit.png` | 窄屏回首页，Begin Practice 与三枚首页球恢复，Begin Practice 命中自身。 |

全程 0 console/page error，`/?product=1` 下无 Lab 面板。

## 4 维度模拟测试结论（模拟测试 ≠ 人工已验）

1. **Bug**：宽屏 Reflection 打开（含结束打卡阶段）时，"Whenever you are ready." 与 Begin Practice 不再透出/压盖 Reflection 卡；退出后恢复且可点。原 bug 在本刀后未再出现。
2. **体验**：进出 Reflection 的 CTA 显隐切换正常。另见既有问题：宽屏 Reflection 卡 36vh 限高使结束打卡的 Ease/Restless/Tired/Skip 在折线下方，需要在卡内滚动才看得到、点得到（非本刀引入，未改）。
3. **UI 排版**：宽屏 Reflection 卡底部干净，无首页 CTA 残留；窄屏 375 Reflection 无重叠。窄屏顶栏品牌显示为 "Samat"（既有 375 顶栏问题，非本刀范围）；窄屏回首页时问候语被缩小的 Yin 图像部分遮住，另有 "Want a way back if this…" 提示气泡压在顶部卡片上（既有现象，未改）。
4. **结论**：就本刀目标（宽屏 Reflection 期间隐藏首页 CTA、退出恢复）而言**可接受**；chip 态未截到，需人工补看。模拟测试 ≠ 人工已验。
