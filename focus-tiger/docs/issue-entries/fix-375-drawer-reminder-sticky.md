---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/375-drawer-reminder-sticky · 375 窄屏 Sit options 抽屉：提醒二级页高度塌陷叠字 + 标题栏 sticky

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。不能标已验，待 Armstrong 人工确认。未 push、未开 PR。

基线：origin/develop `8dab183c`。

## 现象

`375×812` `/?product=1` 打开底部 Sit options 抽屉，点 Preferences 里的「When should I remind you」后，抽屉从约 580px 塌到约 221px；提醒面板以浮层形式压在抽屉上，「Sit options」标题、`←`、`×`、静修周条（A quiet week…）和 Messages 与提醒内容互相叠字。

## 根因

- 窄屏 park 态打开提醒时，body 会带 `ft-narrow-stage-reminder`。`NarrowIdleShell.js` 里
  `body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-reminder .reminder-pref__panel { position: fixed !important; … }`
  是给「抽屉选完后把面板摆到画面上」的旧舞台规则，特异性 (0,5,0)。
- 抽屉内嵌二级页的展平规则 `[data-pref-sheet-embed="1"] { position: relative !important; … }` 只有 (0,1,0)，被舞台规则压过。
- 结果：面板仍是 `position: fixed`，脱离文档流 → 二级页容器 `.ft-pref-sheet-page` 高度为 0 → 抽屉只剩标题栏 + 静修周条 + Messages 的高度（≈221px），而 fixed 面板画在它们上面。
- 「Wrap-up time」有同样的 `ft-narrow-stage-work-end .work-end-pref__panel { position: fixed !important }`，同一机制。
- 另外，进入二级页时只隐藏了列表，静修周条 `.ft-narrow-sheet__heatmap` 与 Messages 入口 `.ft-narrow-notifications-entry-slot` 仍显示。

## 最小修复

| 文件 | 改动 |
|---|---|
| `src/core/preferenceSheetEmbed.js` | 在共享的 `preferenceSheetEmbedCss()` 末尾追加：仅在 `body.ft-narrow-shell.ft-narrow-park.ft-pref-sheet-embed` 下，用 `[data-pref-sheet-embed="1"][data-pref-sheet-embed="1"]`（(0,6,0)）把内嵌面板恢复为 `position: relative`、`width: 100%`、`transform/translate: none`；二级页打开时隐藏抽屉的静修周条和 Messages 入口；二级页容器 `min-height: min(60vh, 420px)` 保证可用高度。 |
| `src/ui/NarrowIdleShell.js` | `.ft-narrow-sheet__head` 改为 `position: sticky; top: -8px`，近实底背景 `rgba(255,252,245,0.97)` + blur，左右拉满抽屉宽度，`z-index: ${Z.SCENE}`。标题、「Sit options」/二级页 `←`、`×` 都在这个 head 里，滚动时一起固定。 |
| `src/core/preferenceSheetEmbed375Drawer.test.js` | 新增定向单测：内嵌覆盖规则特异性高于舞台规则且恢复 relative；二级页隐藏周条/Messages；标题栏 sticky + 实底。 |

未触碰 `homeLayoutV2TopBar.js`、`main.js`、`ISSUE_LEDGER.md`、`TASKS.md`、语言包。宽屏 ⋯ 菜单不受影响（覆盖规则限定 `.ft-narrow-sheet`）。

过程中 `docs:check` 曾报两处：head 里裸写 `z-index: 4`（改为 `Z.SCENE`），以及注释里的 `position:fixed` 字样被 z-index 登记检查当成声明（改写注释）。修后通过。

## 测试与门禁

- `node --test src/core/preferenceSheetEmbed375Drawer.test.js src/core/preferenceSheetEmbed.test.js src/ui/NarrowIdleShell.test.js src/ui/ReminderPreferenceUI.test.js src/ui/WorkEndPreferenceUI.test.js src/ui/releaseFocusBeforeAriaHide.test.js` → 36 tests / 36 pass / 0 fail
- `npm run audit:entry-signal-lint` → OK
- `npm run docs:check` → OK
- `npm run build` → ✓ built
- 未跑全量 E2E，未用 5199。

## 模拟点击测试（`http://127.0.0.1:5182/?product=1`，Playwright；模拟测试 ≠ 人工已验）

截图与 `report.json`：`/workspace/retest-375-drawer-reminder/`

- 修复前复现：`375x812-before-reminder-subpage.png`（抽屉 ≈221px，面板 fixed，叠字）
- `375x812-drawer-open-top.png`、`375x812-drawer-scrolled-prefs.png`（scrollTop 1804，标题栏 y=233 贴抽屉顶 y=232，`×` 命中测试通过）
- `375x812-reminder-subpage.png`（抽屉高 525px，面板 relative 345×422，与主列表/标题栏文字重叠计数均为 0）
- `375x812-after-back.png`（回到主抽屉，列表/周条/Messages 恢复）、`375x812-after-close.png`（抽屉关闭，aria-hidden=true）
- 同级二级页：`375x812-subpage-work-end.png`、`-language`、`-presence-field`、`-health-shortcut-log`、`-co-practice-contract`、`-notifications`、`-local-backup`（抽屉高 523–580px，全部 relative，重叠计数 0）
- 宽屏：`1280x800-settled.png`、`1280x800-more-open.png`、`1280x800-more-reminder.png`、`1280x800-more-after-back.png`

### 4 维度结论

1. **Bug**：修复前的塌陷叠字已复现并修复。「When should I remind you」二级页抽屉高 525px，内容完整可读，`←`/`×` 可见；`←` 正常回到 Sit options 主列表，`×` 正常关闭。Wrap-up time 与其它 6 个同级二级页同样正常，无叠字。滚动到 Preferences 时标题栏与 `×` 固定在抽屉顶部且可点。375 与 1280 均无 console error / pageerror，无 Lab 面板。
2. **体验**：二级页打开后只显示该页内容，从顶部开始；返回后主列表、周条、Messages 恢复。向下滚动时关闭按钮一直在手边。
3. **UI 排版**：375 二级页排版干净，标题栏实底不透字。观察到既有问题（本刀未改）：主抽屉里「PRACTICE & MOMENTS」分组标题重复出现两次；二级页标题仍显示「Sit options」而不是二级页名称；Backup & restore 二级页底部自带一个 Close 按钮。1280 宽屏首页与 ⋯ 菜单提醒二级页正常，无回归。
4. **结论**：就模拟测试效果而言**可接受**，待 Armstrong 人工确认，未标已验。

测试备注：冷启动约 10 秒后会出现「What would you like to do today?」目标选择卡并盖住页面，测试时先点「Just looking」再操作抽屉。

