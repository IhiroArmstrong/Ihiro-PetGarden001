---
ledger: 日文官网 ja.html 补齐英文页的四条需求取向标签区 #orientations
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/marketing-ja-four-orientations · 日文官网四条需求取向标签

状态：**跟进中**（未标已验）。基线 `origin/develop` `433bea6f143a0f7b670590a6708017fad9d8dca5`。分支 `feat/marketing-ja-four-orientations`。只出本地 bundle，未 push、未开 PR、未合。不改 ISSUE_LEDGER.md 已有行。

## 问题

英文官网 `marketing-site/index.html` 在 Why Samatia 之后有四条需求取向交互标签区（`#orientations`，`data-orientation-tabs`，`orient-tab-d1`–`d4` / `orient-panel-d1`–`d4`），并在 `</body>` 前加载 `./orientation-tabs.js`。日文官网 `marketing-site/ja.html` 还没有这一区。

## 改动

- `marketing-site/ja.html`：在 `#why-samatia` 之后、`#growth-journey` 之前补上同样结构的 `#orientations`。日文页在 Why Samatia 与 Inside the practice 之间本来就有 Growth Journey，所以取向区放在 Why Samatia 正后方，与英文页「紧接 Why Samatia」一致，且不打乱既有「why-samatia 在 growth-journey 之前」的顺序契约。
- 标题、四个标签和副标题对齐 App 内 `focus-tiger/src/locales/slices/cold-start-goal-orientation.json` 的日文：
  - 今日は、ここでどう過ごしますか？
  - 雑音から離れて集中する / 始めたいときに、そのまま。
  - 合間に気持ちを整える / 会議のあとや、一日の終わりに。
  - 静けさをもう少し深める / マインドフルネスを、一歩奥へ。
  - 思いを静かに置いておく場所 / 非公開で、穏やかに、あなただけのもの。
- 面板说明按英文页对应句译成同一套 App 日文口径。引导句：「Mac で Samatia をはじめて開いたときに並ぶ、同じ四つの入り口です。」
- 在 `analytics.js` 之前加入 `<script defer src="./orientation-tabs.js"></script>`。
- 静态标记与英文页一样不写 `hidden`：没有脚本时四个面板仍按卡片叠放；脚本增强后才隐藏未选中的面板。
- 新增 `marketing-site/ja-orientations.test.js`。
- 未改 `styles.css`、`responsive-contract.test.js`、`index.html`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。未加入 `.dmg` 链接。

## 未做

- 未做浏览器截图走查。本记录不等于人工已验。
