---
ledger: T49 P2-1 首页 Your Focus 展开五方向面板时 WHERE YOU ARE 下方露出摘要句尾 “anytime.”
kind: fix
status: 跟进中
updated: 2026-12-28
---

# fix/your-focus-expanded-panel-no-summary-overlap

基线：`origin/develop` `46e266695`。分支 `fix/your-focus-expanded-panel-no-summary-overlap`。

## 根因

- 首页左栏 Your Focus 摘要按钮文案为 “Where would you like to begin? Change anytime.”（两行）。
- 点击展开五方向面板后，面板高度加上摘要超过左栏 WHERE YOU ARE 卡片的滚动视口（`.ft-home-v2-design-card__body`，`overflow-y: auto`）。
- `revealYourFocusPicker` 为让面板底部（Steady / Integrated）可见，调用 `scrollIntoView({ block: 'nearest' })`，把卡片滚动约 142px（1440×900 实测 `scrollTop` 0 → 142）。
- 滚动后摘要按钮被推到滚动视口上沿之上，视口边缘正好切在摘要第二行，只剩句尾 “anytime.” 露在 WHERE YOU ARE 标题正下方。Playwright 1440×900 复现：摘要矩形 top 273.7 / bottom 329.7，滚动视口 top 312.5，可见约 17px，即第二行。

## 修复

- 仅在 `focus-tiger/src/ui/homeLayoutV2YourFocusPicker.js` 注入样式中新增一条规则：`.ft-your-focus-root.is-open .ft-your-focus-summary { visibility: hidden; }`。
- `visibility: hidden` 保留摘要占位，布局与滚动位置不变，五个方向选项仍全部可见；收起（选中、再点摘要、Escape、外部点击）后 `is-open` 移除，摘要恢复完整可见。
- 不改滚动逻辑、不改存储键、不改文案与 locale。

## 验证

- 新增 `focus-tiger/src/ui/yourFocusExpandedSummaryOverlap.test.js`：锁定展开态隐藏摘要的规则（且不用 `display: none`），并验证展开/收起时 `is-open`、`aria-expanded`、面板 `hidden` 与摘要内容保持一致。
- Playwright 1440×900 `/?product=1`（EN）：展开态摘要可见像素 0，无 “anytime.” 残留，5 个选项全部完整可见；选中 Steady 收起后摘要恢复完整（可见 86px）；已选状态下再次展开同样无残留，Escape 收起后恢复。
- 1280×800 附带观察：展开态摘要残留同样消失；第五项 Integrated 底部原本就略低于视口（既有滚动行为，本次未改动）。

未标已验，待人工确认。
