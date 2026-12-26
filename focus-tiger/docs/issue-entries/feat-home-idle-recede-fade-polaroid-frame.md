---
ledger: T120-K2b 首页静置淡隐拍立得外框与灰底内框
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/home-idle-recede-fade-polaroid-frame

分支 `feat/home-idle-recede-fade-polaroid-frame`，基线 `origin/develop` @ `28fe40baf`。承接 #2729（T120-K2）。Armstrong 看 T21 静置截图后指出：静置全隐时画面只留「小老虎坐在蒲团上 + 全屏统一背景」两层，拍立得外框与灰底圆角内框要一起淡隐。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## DOM 关系核对

- `#app` 的子节点顺序：`#poster`、`#scene-canvas`、`#ft-home-v2-center-stage`（`mountCenterStage` 用 `insertBefore(stage, overlay)` 插在 `#sprite-overlay` 之前）、`#sprite-overlay`（`SpriteSequencePlayer` 以 `container: app` 挂入）。
- `#ft-home-v2-center-stage` 的子节点：`.ft-home-v2-center-stage__face` 与 `.ft-home-v2-center-stage__dock`（桌面/平板 `height: 0` 的空槽，已在淡隐列表）。
- `.ft-home-v2-zen-lighting` 挂在 face 内（`syncHomeLayoutV2ZenLighting` 插入 face 第一个子节点），其 `::after` 是呼吸光晕。
- `#sprite-stage` 是 `#sprite-overlay` 的子节点。
- 结论：`#sprite-overlay` / `#sprite-stage` 是中央舞台的**兄弟**，不是后代，因此对 `#ft-home-v2-center-stage` 设 `opacity: 0` 不会影响阿寅。

## 框的绘制来源

- 外框 `#ft-home-v2-center-stage`：`background: linear-gradient(180deg, #FCF9F2, #ECE6D8)`、`border: 1px solid rgba(139,115,85,.16)`、`box-shadow: 0 10px 32px rgba(44,31,20,.04)`、`border-radius: 28px`。
- 内框 `.ft-home-v2-center-stage__face`：灰底横向渐变 `#D9D0BE → #E7E0CF → #D9D0BE`、`border: 1px solid rgba(139,115,85,.22)`、内外阴影、`border-radius: 20px`，桌面/平板绝对定位内缩 `0.032 × 中央宽`，露出外框边。
- 两者均无 `::before` / `::after`，无 `backdrop-filter`。`#sprite-stage` 自身背景透明、无边框。

## 落地

- `home-idle-recede.css`：在 `>=900px` 的基础规则（`opacity: 1`，`transition: opacity 160ms ease-out`）、`ft-home-idle-receded` 规则（`opacity: 0`，`850ms ease-out`）与 `prefers-reduced-motion: reduce` 规则（强制 `opacity: 1`、`transition: none`）中加入 `#ft-home-v2-center-stage`。父级透明度连带 face、zen-lighting 及其 `::after` 一起淡出。
- 舞台 `pointer-events: none`，不会命中 `:hover` / `:focus-within`，因此不写这两条恢复规则；鼠标/键盘活动移除 `ft-home-idle-receded` 后由基础 `160ms ease-out` 恢复。
- 只用 opacity，不用 `display: none` / `visibility: hidden`。5 类硬锁与 reduced-motion 状态机不变。
- 单测：原先断言中央舞台不在淡隐选择器中的两条改为断言舞台在基础、淡隐、reduced-motion 三段规则中；继续断言不单独选 face / zen-lighting，且 `#sprite-overlay`、`#sprite-stage`、`#scene-canvas`、`#app` 永不被选中。

## 改动文件

- `focus-tiger/src/styles/home-idle-recede.css`
- `focus-tiger/src/ui/homeLayoutV2IdleRecede.js`（仅注释）
- `focus-tiger/src/ui/homeLayoutV2IdleRecede.test.js`
- `focus-tiger/docs/issue-entries/feat-home-idle-recede-fade-polaroid-frame.md`

未改 `en.json` / `zh.json` / `ja.json` / `localeSliceModules.js` / `ISSUE_LEDGER.md`。

## 本地验证

- `src/ui/homeLayoutV2*.test.js`：Node 24.24.0 与 Node 20.20.2 均 171/171。
- 未做浏览器模拟点击；单测不等于人工已验。
