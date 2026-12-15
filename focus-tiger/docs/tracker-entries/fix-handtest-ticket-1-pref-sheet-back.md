# fix/handtest-ticket-1-pref-sheet-back

| 功能 | 类型 | 状态 | 测试步骤 | 用户反馈 | 严重度 | 处理承诺 | 本地访问路径 | 最后更新日期 |
|---|---|---|---|---|---|---|---|---|
| 单 1 设置壳返回栈合入闸（11/27 原话 15、16、22） | UI/交互 | 待人工测试 | **主路径（宽 1280×900 · `?product=1`）**：Idle → ⋯ → Preferences → How Yin may speak。壳顶栏左侧是图标返回（`ft-pref-sheet-back`），可见文案不是整句 Back to preferences；点返回只关子页、列表回来、菜单仍开。嵌入后再点 Preferences 组标题，1 秒内退出嵌入。注册表里网页能点到的嵌入页同一位置都有返回。**自动化**：`e2e/handtest-ticket-1-pref-sheet-back.spec.js`（进 `test:e2e:smoke`）。**本条验收的是合入闸会红，不代表 12/8 你已点过。** | 11/27 手测原话（见 issue-entries/docs-handtest-2026-11-27-po-2026-12-02.md 行 15/16/22） | — | — | `http://127.0.0.1:5173/?product=1` · `#ft-wide-more-menu` · `[data-testid=ft-pref-sheet-back]` | 2026-12-04 |
