# 夜间全量 e2e 5 个待确认 spec 排查（FIX-58）

- 日期：2026-12-21
- 分支：`fix/nightly-e2e-real-bugs`
- 基线：`origin/develop` `592c9302f`
- 夜间日志来源：`focus-tiger full e2e` schedule 运行 2026-12-17 ~ 2026-12-20

## 结论

| spec | 夜间失败现象 | 判定 |
| --- | --- | --- |
| `in-app-reminder` | 鹦鹉信使用例 emotion key 停在 `idle`；z-index 用例点 Preferences 分组头被测试夹具 hint bubble 拦截 | 旧断言/测试前置问题为主；鹦鹉未播原因未完全定位，未改 |
| `focusing-edge-recall-more` | `#ft-wide-more-btn` 期望 not visible，实际 visible | 失败断言本身过时（按钮以 opacity:0 隐藏，Playwright 仍算 visible）；但同一流程下发现真产品 bug：v2 顶栏把边缘热区 `display:none`，专注中 ⋯ 无法悬停唤出 |
| `health-shortcut-log` | 偏好开关 `toHaveCount(0)` 实得 1；第二条 ⋯ 被 `why-samatia-deck-backdrop` 拦截 | 旧断言/测试前置问题 |
| `home-layout-m5-closeout` | 夜间：Begin Practice hidden；菜单壳未出现 | 未完全定位；当前 develop 本地探针中 Begin Practice 可见，留给 v2 对齐刀 |
| `noticing-g2-help-resources` | `wide-ab: help click blocked by none` | 真产品回归：回复后自动滚动仍滚 root，而滚动容器已改为 `.confide-to-yin__body`，帮助入口落在视口外 |

## 修复

- `src/ui/homeLayoutV2TopBar.js`：仅在 `#ft-wide-more.is-edge-recall` 时恢复边缘热区显示，并把 wrap 恢复为 `position: relative`，使热区以 wrap 为定位参照。Idle 下热区仍隐藏。
- `src/ui/ConfideToYinUI.js`：`_scrollReplyIntoView` 在 body 溢出时滚 `bodyEl`，否则沿用 root。
- 新增单测 `src/ui/homeV2TopbarFocusingEdgeRecall.test.js`、`src/ui/confideReplyScrollBody.test.js`。

## 验证

- 修复前探针：专注中 ⋯ opacity 0，悬停后仍 0，边缘热区 display none。
- 修复后探针：悬停后 `is-edge-recall-revealed`、opacity 1，点击后菜单可见；Idle 热区仍 display none。
- `noticing-g2-help-resources.spec.js --project=chromium` 修复后通过。
- `focusing-edge-recall-more.spec.js` 仍在第 20 行 `not.toBeVisible()` 失败（opacity:0 被 Playwright 视为 visible），属旧断言，留给 v2 对齐刀。

## 状态

待 CI 与人工确认；未标已验。
