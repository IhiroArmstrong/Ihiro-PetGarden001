# fix/thought-drop-inner-mirror-actions-visibility

- **日期**：2026-12-28
- **分支**：`fix/thought-drop-inner-mirror-actions-visibility`（基线 `origin/develop` `df954ce007c575e27f0f143a1cf962df67cafc60`）
- **背景**：Testie T35 / T35b 观察项 P2-1。1440×900 下 EN / JA 连续发送 3 条 Thought Drop 后，Inner Mirror 的「Leave this line」/「残す」已完整可见，但其下方换行堆叠的「Look at this week」/「この一週間を見る」中心点落在底部 `DIV.confide-to-yin__actions`（Share / Close 栏）区域，首屏不可见；「Look at this month」/「この一か月を見る」更在内容区底边之下。把卡片内容滚到底后三者均可见可点，属首屏可发现问题。
- **根因**：T28 P2-1（#2777）新增的 `_scrollInnerMirrorLeaveIntoView()` 只测量 `innerMirrorLeaveBtn` 的底边，只保证 Leave 按钮本身露出；「Look at this week」是 Leave 所在行之后的独立按钮，「Look at this month」由 `innerMirrorMonthlyReviewUI.js` 另行挂到 Inner Mirror 区块内，二者在窄卡片里各自换到下一行，因此仍落在可滚动 `.__body` 的底边之下。底部操作栏本身在文档流中位于 `.__body` 之下（非 sticky / absolute），遮挡来自内容超出滚动区底边。
- **改动**（仅 `src/ui/ConfideToYinUI.js`）：
  - `_scrollInnerMirrorLeaveIntoView()` 改为测量整组可见入口按钮的最低底边：Leave、可见的 `innerMirrorWeeklyOpenBtn`、以及 Inner Mirror 区块内可见的 `inner-mirror-monthly-open`；按最低底边 + 8px 间距对齐到 `.__body` 可视底边之上。只有 Leave 时行为与 T28 P2-1 完全一致。
  - 若整组高度超过 body 可视高度，不把 Leave 推到 body 顶边之上。
  - 新增 `_watchInnerMirrorActionRowLayout()`：首次滚动时在 Inner Mirror 区块上挂 MutationObserver，月回顾入口稍后挂载或入口按钮显隐时重新执行对齐；周回顾 / 月回顾面板展开时不介入，保留各自既有滚动处理。`destroy()` 断开观察。
  - `.__body` 的 `padding-bottom: 8px` 与底部操作栏文档流布局保持不变。
- **保留**：T129「Let it go / 手放す / 直接放下」接线与行为未改；T28 P2-1 既有用例不变且继续通过。
- **测试**：新增 `src/ui/confideInnerMirrorActionsVisibility.test.js`（9 条）：EN / JA 第 3 条后的实测坐标下三枚按钮均在底栏之上并留 8px 间距、整组已可见时不滚动、隐藏的月入口与缺失的周入口不计入、仅 Leave 时与 T28 相同（28px）、整组高于 body 时不推出 Leave、稍后挂载时重算的观察守卫、底栏文档流与 body 底部内边距守卫、T129 接线守卫。
- **边界**：未改 `src/core/confide/*`、`innerMirrorMonthlyReviewUI.js`、`main.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`FocusCoinsPanelUI.js`、Focus Circle、`desktop/*`、`marketing-site/*`、`ISSUE_LEDGER.md`、`en/zh/ja.json`、`localeSliceModules.js`。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。
