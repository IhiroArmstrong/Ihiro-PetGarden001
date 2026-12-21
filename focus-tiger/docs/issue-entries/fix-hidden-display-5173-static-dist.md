---
ledger: develop 夜间全量 e2e：hidden-display-5173 写死 Vite :5217 并动态 import /src/ui/*.js，在 :5199 静态 dist 下必挂
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/hidden-display-5173-static-dist

状态：**跟进中**（未标已验）。基线 `origin/develop` `592c9302f`。只改测试：`e2e/hidden-display-5173.spec.js`，新增 `e2e/helpers/hidden-display-5173-fixture-entry.js` 与本旁路记录；未改产品代码、`playwright.config.js`、`ISSUE_LEDGER.md`。

## 根因

- 该 spec 原为临时另起 Vite（端口 5217）写的：`BASE = process.env.FT_HIDDEN_DISPLAY_BASE || 'http://127.0.0.1:5217'`，并在页面里 `import('/src/ui/GuidedMeditationUI.js')` 等源码模块。
- 默认 `playwright.config.js`（夜间全量 `playwright.ci-full.config.js` 继承它）用 `FT_QA_BOOT=1 npm run build && FT_E2E_PORT=5199 node scripts/ft-playwright-static-5199.js` 起静态 dist 服务，baseURL 为 :5199，没有 :5217。
- 静态服务对 `/src/ui/*.js` 返回的是 `index.html`（SPA 回退，`Content-Type: text/html`），不是 JS 模块。所以即使改端口也会失败。

## 改动

- `beforeAll` 用 Vite 的 build API（`configFile: false`、`write: false`，内存产物）把新入口 `e2e/helpers/hidden-display-5173-fixture-entry.js`（re-export 三个组件）打成 IIFE，挂到 `window.__FTHiddenDisplayFixture`；组件引入的 CSS 一并注入。
- 空白页改为 `about:blank`，不再依赖任何端口；三个用例改为从 `window.__FTHiddenDisplayFixture` 取组件。
- 36 条 `expect(` 原样保留，断言内容未改。

## 验证

| 命令 | 结果 |
|---|---|
| `npx playwright test e2e/hidden-display-5173.spec.js --project=chromium`（默认配置，webServer 构建并静态服务 dist 于 :5199） | 3/3 通过 |
| `node scripts/check-test-weakening.mjs --base origin/develop` | 通过，未发现测试弱化 |
| `npm run docs:check` | OK |
