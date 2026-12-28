---
ledger: 官网日文定价卡宽屏自然断行（Testie T50 P2-1）
kind: progress
status: 待合入
updated: 2026-12-28
---

# fix/marketing-site-ja-pricing-card-line-wrap

分支 `fix/marketing-site-ja-pricing-card-line-wrap`，基线 `origin/develop` @ `46e266695`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未部署 Cloudflare、未标已验。

## 问题

Testie T50 在独立官网日文版 `marketing-site/ja.html` 1440×900 宽屏下看到三张定价卡出现日文孤字或词中断行，例如「使えま / す。」「Local AI コ / ンパニオン」「対応デ / スクトップ」。原因是 `marketing-site/styles.css` 里 `word-break: auto-phrase` 只写在 `@media (max-width: 480px)` 内，而且选择器没有覆盖 `.pricing-card`、`.pricing-points`。

## 本支修法

- 在媒体查询之外新增一组 `:lang(ja)` 规则，覆盖 `.pricing-heading`、`.pricing-lead`、`.pricing-card`、`.pricing-card h3`、`.pricing-card p`、`.pricing-name`、`.pricing-points`、`.pricing-points li`、`.pricing-note`。
- 声明：`word-break: auto-phrase;`、`overflow-wrap: anywhere;`、`line-break: strict;`。
- 规则只匹配 `lang="ja"` 的页面，英文页 `lang="en"` 不受影响。
- 保留原有 `<= 480px` 的日文正文 `auto-phrase` 规则，不改既有响应式契约。

## 范围

只改 `marketing-site/styles.css`，新增 `marketing-site/ja-pricing-line-wrap.test.js` 与本记录。未碰 `focus-tiger/src/*`、`desktop/*`、`ja.json`、`localeSliceModules.js`。

## 测试

新增单测锁定：顶层（非 `@media` 内）存在 `:lang(ja)` 断行规则，覆盖定价卡与 `.pricing-points` / `.pricing-points li`，含三项声明，且选择器都限定在 `:lang(ja)` 与定价区；同时确认移动端既有规则仍在。宽屏实际断行效果待浏览器或人工走查确认，本记录不标已验。
