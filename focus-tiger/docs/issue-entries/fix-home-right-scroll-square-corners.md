---
ledger: 宽屏首页右侧挂轴外框四角为圆角，与上下木轴之间露出灰暗缺口
kind: progress
status: 跟进中
updated: 2026-12-31
---

# fix/home-right-scroll-square-corners

状态：**跟进中**（未标已验）。基线 `origin/develop` `7ef965a8f`。

## 改动

- 右侧挂轴的和纸画幅由 `#ft-home-v2-right` 内的 `#ft-home-v2-skeleton-right-list` 绘制，原圆角为 18px。在 `src/ui/homeWashiWoodVisualPolish.js` 中改为 `border-radius: 0`，日间与夜间共用此规则。
- 外层 `#ft-home-v2-right` 原本已是透明直角容器，保持不变。
- 上下木轴（`::before` / `::after`）左右各伸出画幅，并与画幅上下边缘重叠，保持原位置；木轴自身两端的圆头仅作为木轴造型。
- 内部五张卡片 `.ft-home-v2-right-row` 保持原有 14px 柔和圆角。
- 在 `src/ui/homeWashiWoodVisualPolish.test.js` 补充直角画幅、木轴衔接和内部卡片圆角的回归断言。
