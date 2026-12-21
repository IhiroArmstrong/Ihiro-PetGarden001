# 官网 analytics 契约测试 viewport 断言漂移

- 日期：2026-12-21
- 分支：`fix/marketing-analytics-viewport-contract`
- 基线：`origin/develop` `592c9302f`
- 范围：仅测试 + 过程记录；零页面/运行时代码改动。

## 背景
Marketing B1（`047b6de48`）把五张静态页（`index.html`、`ja.html`、`wellness.html`、`privacy.html`、`404.html`）的 `<meta name="viewport">` 改为 `width=device-width, initial-scale=1, viewport-fit=cover`，并由 `responsive-contract.test.js` 锁定。之后合入的 B2 analytics（`536312e66`）在 `analytics-contract.test.js` 里仍断言旧写法 `width=device-width, initial-scale=1"`，导致该用例失败（`all 5 pages load ./analytics.js before </body> and keep viewport meta`）。

## 改动
- `marketing-site/analytics-contract.test.js:82`：viewport 断言对齐 B1 的 `viewport-fit=cover` 写法。页面本身未改。

## 验证
- `node --test marketing-site/*.test.js`：46/46 通过（analytics 6、responsive 6、slice0 29、www-redirect 5）。派单写的「55 条」与实际用例数不符，以实际 46 条为准。
- `npm run docs:check`：见提交说明/回报。

## 状态
本地验证通过；未 push、未开 PR、未标已验。
