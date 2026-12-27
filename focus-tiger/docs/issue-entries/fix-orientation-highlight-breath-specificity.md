---
ledger: Testie T27 P2-1 · #2747 首页取向微高亮被 Home v2 骨架样式压掉
kind: progress
status: 待合入
updated: 2026-12-27
---

# fix/orientation-highlight-breath-specificity（2026-12-27，Asia/Shanghai）

分支 `fix/orientation-highlight-breath-specificity`，基线 `origin/develop` `b89b065e4`。修复 Testie 批次 T27（1440×900）报出的 #2747 P2-1。未 push、未开 PR、未标已验。

## 根因

#2747 的高亮选择器权重低于 Home v2 设计冻结骨架（`homeLayoutV2DesignFreezeSkeleton.js` 注入的样式）：

| 目标 | #2747 选择器（权重） | 骨架选择器（权重） | 被压掉的属性 |
|---|---|---|---|
| Begin Practice（breath） | `#ft-home-begin-practice[data-orientation-highlight='true']`（1,1,0） | `body.ft-home-v2-design-freeze #ft-home-begin-practice`（1,1,1） | `box-shadow` |
| 右栏入口（study-work / mindfulness / confide） | `.ft-home-v2-right-row[data-orientation-highlight='true']`（0,2,0） | `body.ft-home-v2-design-freeze .ft-home-v2-right-row`（0,2,1） | `border` 简写里的 `border-color`（外光晕 `box-shadow` 骨架未设，仍生效） |

属性 `data-orientation-highlight="true"` 已正确打上，但样式没有画出来。

## 改动

- `src/styles/home-orientation-subtle-highlight.css`：两条高亮规则各追加一个骨架作用域选择器，不用 `!important`：
  - `body.ft-home-v2-design-freeze #ft-home-begin-practice[data-orientation-highlight='true']`（1,2,1）
  - `body.ft-home-v2-design-freeze .ft-home-v2-right-row[data-orientation-highlight='true']`（0,3,1）
  - 原有普通选择器保留，供没有骨架 class 的 Home 使用。所有高亮选择器都要求 `[data-orientation-highlight='true']`，默认（未高亮）样式、骨架尺寸与间距完全不变。`prefers-reduced-motion` 块同步列出新选择器。
- `src/ui/homeOrientationSubtleHighlight.test.js`：新增 4 条断言，锁定骨架作用域选择器存在、权重高于骨架规则、普通选择器保留、高亮绘制不依赖 `!important`、所有绘制规则都带高亮属性。

## 验证

- 双 Node（v24.24.0 / v20.20.2）：`homeOrientationSubtleHighlight.test.js` + `homeLayoutV2*.test.js` 均 183/183 通过。
- 1440×900 `/?product=1` Playwright（自起自停 Vite，端口 5299）：
  - 无取向基线 Begin Practice `box-shadow`：`rgba(211, 199, 169, 0.58) 0px 5px 16px 0px, rgba(163, 140, 95, 0.22) 0px 3px 8px 0px`
  - breath：同一按钮 `data-orientation-highlight="true"`，`box-shadow` 追加 `rgba(255, 252, 245, 0.7) 0px 0px 0px 2px, rgba(196, 122, 78, 0.32) 0px 0px 0px 4px`，按钮尺寸位置与基线一致。
  - mindfulness：右栏 Guided meditation `border-color` 由 `rgba(139, 115, 85, 0.12)` 变为 `rgba(181, 98, 58, 0.34)`，`box-shadow` 为内描边 + 3px 金色微光环；其余右栏入口保持基线。
- 模拟验证不等于人工验收，未标已验。
