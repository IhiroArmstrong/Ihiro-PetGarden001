# fix/reflection-t52-hint-close-links-overlap

- **日期**：2026-12-26
- **分支**：`fix/reflection-t52-hint-close-links-overlap`（基线 `origin/develop` `9b1f8e4e3`）
- **背景**：Testie T15c P2-1（证据图 `/workspace/_tmp-shots/testie-t15c/01-reflection-t52.png`，1440×900）。1 分钟静坐结束后进入 Reflection 卡，T52 结束自评下方的冷启动情境提示 `d3-awaken` 里，说明文案「This is a small awareness check-in. Answer in a word or two, or simply let it pass.」折成三行，`Close` / `Don't show again` 两个下划线链接与第二行「…or simply let it」处在同一水平线上，紧贴在「it」右侧，看起来像插进了这句话中间。
- **根因**：提示条由 `focus-tiger/src/ui/ColdStartSteppedHintStrip.js` 渲染，挂在 `#tiger-reflection-moment` 内、`#awaken-check-in` 之后。提示条是横向 flex（`flex-wrap: wrap`、`align-items: center`），说明 `p.ft-cssh-text` 为 `flex: 1 1 200px`，两个按钮是它后面的兄弟节点。卡片内提示条宽 420px，说明列只剩约 235px，文案折成三行；按钮按整块说明垂直居中，于是落在第二行的高度上。修复前实测（1440×900）：第二行文字右缘 x≈755.4，`Close` 左缘 x≈767.5，按钮纵向 721.9–743.3，第二行纵向 723.2–741.2。两者没有像素级重叠，但同一行紧邻，读起来像叠字。1280×800 与 JA 同样如此。
- **改动**：
  - `focus-tiger/src/ui/ColdStartSteppedHintStrip.js`：仅对 `[data-hint-id="d3-awaken"]` 增加两条样式：说明文字 `flex: 1 1 100%`，独占一整行；`Close` 按钮 `margin-left: auto`，使 `Close` / `Don't show again` 一起落到说明下方单独一行的右侧。不改 DOM 顺序、文案、ARIA（`role="status"`、`aria-live`、`aria-label`）、点击行为，也不改其他提示条的首页 / 坐中宽屏避让逻辑。
  - 新增 `focus-tiger/src/ui/reflectionT52HintCloseLinksOverlap.test.js`：锁定 d3-awaken 说明独占整行、链接行右对齐、DOM 顺序不变、共享提示条布局与单行避让不变、提示条仍为文档流内元素，以及 #2711 的宽屏卡片高度规则仍在。
- **修复后实测**：
  - 1440×900 EN：说明由三行变两行，第二行底 732.6，链接顶 739.5，纵向间隔约 6.9px；提示条高度 72.5 → 81.1（只增约 8.6px）。
  - 1280×800 EN、1440×900 JA、1280×800 JA：同样分行，链接整行位于说明下方。
  - ZH（草稿语言，产品内回落 EN）用同样式静态页核对：两行说明 + 下方链接行，间隔约 6.8px。
  - 卡片 `scrollHeight === clientHeight`，无滚动；Ease / Restless / Tired / Skip 完整可见，卡片底边仍为 824（1440×900）/ 724（1280×800），#2711 首屏可见性保持。
- **验证**：Reflection / AwakenCheckIn / 分步提示相关定向单测 Node 24 与 Node 20.20.2 均 121/121 通过。未推远端、未开 PR、未标人工已验。
- **状态**：代码已完成并本地验证；不能标已验。
