---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-reminder-pref-sheet-blank · 375 窄屏 Sit options → 提醒偏好二级页整页空白

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。不能标已验，待 Armstrong 人工确认。未 push、未开 PR。

基线：origin/develop `87faf838`。

## 现象

`375×812` `/?product=1` 点 `⚙` 打开 Sit options，再点 Preferences 里的「When should I remind you」（巡检称为 Daily sit reminder 入口），进入 `← Sit options ×` 二级页后内容区整页空白，没有提醒开关和时间设置（巡检截图 `/workspace/verify-375-sit-options-sweep/reminder.png`）。同机制的 work-end、language、co-practice-contract、presence-field、local-backup 正常。

## 零冲突预检与根因

- `NarrowIdleShell.js` L910–L915：点击可内嵌的偏好行时，`_enterPreferencePage(key)` 同步执行（加 `ft-pref-sheet-embed`、隐藏列表、显示空的 `.ft-pref-sheet-page` 槽位），但真正打开面板的 `_proxy(key)`（→ `reminderPreferenceUI.openPanel()`）和把面板搬进槽位的 `_adoptPreferencePage()` 都放在 `requestAnimationFrame` 回调里。
- 本地在 origin/develop 归档副本上复现：点击提醒行后，`#reminder-preference-panel` 仍 `hidden`、仍挂在 `document.body`，槽位 `children.length === 0`，二级页只剩标题栏 → 空白；且在部分运行中页面的 animation frame 长时间不推进（自注册的 rAF 计数为 0），直到截图等操作促使出帧后，面板才被打开并搬进槽位（例如 diag8：截图前 hidden/BODY/槽位空，截图后 in slot 且可见）。
- 即：提醒二级页的内容依赖一次 rAF 回调；该回调未执行（或延迟）时就是空白页。`queryPreferenceSheetPanel('reminder')` 选择器 `#reminder-preference-panel` 本身正确，面板也已在启动时创建。
- 结论：**Case A（零冲突）**。不必改 `NarrowIdleShell.js`，由 `ReminderPreferenceUI.js` 自己在窄屏提醒行被点击后用定时器兜底打开并搬入槽位。

## 最小修复

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/ui/ReminderPreferenceUI.js` | 新增 document `click` 监听：命中 `#ft-narrow-options-drawer [data-proxy="reminder"]`（排除收藏星标 `.ft-menu-favorite-btn`）后，在 0 / 120 / 400 ms 用 `setTimeout` 调用 `_ensureNarrowReminderSheetPanel()`。该方法仅在 `body.ft-pref-sheet-embed` 且窄抽屉 `.ft-pref-sheet-page` 可见、槽位为空或只含本面板时生效：面板未展开/隐藏则 `openPanel()`，未在槽位则 `adoptPreferencePanelIntoSheet()`。槽位已被其它偏好面板占用时不动。`dispose()` 移除监听。 |
| `focus-tiger/src/ui/reminderPrefSheetAdoption.test.js` | 新增定向单测（源码契约）：监听窄抽屉提醒行、排除收藏按钮、用定时器而非 rAF、只在空/本面板槽位打开并 adopt。 |

未触碰 `NarrowIdleShell.js`、`WideIdleMoreMenu.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`GuidedMeditationUI.js`、`GroundExerciseChoiceUI.js`、`DailyNoticingUI.js`、`QuietTogetherPanelUI.js`、`FocusCirclePanelUI.js`、`ISSUE_LEDGER.md`、`preferenceSheetEmbed.js`。宽屏 ⋯ 菜单路径不受影响（兜底只匹配窄抽屉内的提醒行）。

## 测试与门禁

- `node --test src/ui/reminderPrefSheetAdoption.test.js src/ui/ReminderPreferenceUI.test.js src/core/preferenceSheetEmbed.test.js src/core/preferenceSheetEmbed375Drawer.test.js src/ui/WorkEndPreferenceUI.test.js` → 24 tests / 24 pass / 0 fail
- `npm run check:z-index` → OK；`check:z-index-literals` → OK；`check:z-index-tokens` → OK
- `npm run audit:entry-signal-lint` → OK
- `npm run docs:check` → OK
- `npm run build` → ✓ built（随后已删 `dist/`）
- 未跑全量测试 / 全量 E2E。

## 模拟点击测试（`http://127.0.0.1:5202/?product=1`，Playwright；模拟测试 ≠ 人工已验）

截图目录：`/workspace/retest-375-reminder-pref-sheet-blank/`

- `375x812-00-sit-options.png`、`375x812-01-reminder-subpage.png`（提醒二级页完整显示开关、时间、说明、日历导出）
- `375x812-01b-reminder-toggled.png`（点「Remind me」后勾选，时间可编辑，出现保存提示）
- `375x812-02-back-to-sit-options.png`（`←` 回到 Sit options 主列表）
- `375x812-03-reminder-reopen.png`（再次进入提醒二级页仍正常）
- `375x812-04-work-end-sibling.png`（同级 Wrap-up time 正常）
- `1280x800-00-menu.png`、`1280x800-01-reminder-subpage.png`（宽屏 Preferences → When should I remind you 正常内嵌显示）、`1280x800-02-after-back.png`（`←` 回到 Preferences 列表）

### 4 维度结论

1. **Bug**：`375×812` 提醒二级页不再空白，开关、时间、说明和日历导出完整显示；开关可切换，`←` 正常返回，重复进入正常；同级 Wrap-up time 正常。`1280×800` 提醒二级页正常显示并可返回，无回归。测试过程 0 console error / pageerror。
2. **体验**：进入二级页即可看到并操作提醒设置；返回后主列表恢复。
3. **UI 排版**：375 与 1280 提醒二级页排版完整，无裁切或叠字。观察到既有范围外现象：二级页标题仍显示「Sit options」/「Preferences」而非二级页名称；375 冷启动会出现横屏建议与 Five moments 引导卡，需先关闭。
4. **结论**：就本刀范围而言**可接受**，待 Armstrong 人工确认，未标已验。
