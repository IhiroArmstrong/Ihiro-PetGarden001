---
ledger: marketing-site 首页 Mindful Theater 后三张海报脱离列表、显示项目符号且撑满整行
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/marketing-zen-cinema-list-structure

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `87faf838`。Wave 10-D 官网三端摸底发现。

## 根因

`marketing-site/index.html` 的 `#zen-cinema` 中，`</ul>` 被提前写在第 3 张海报之后，后 3 张（Yuan Blue-and-White、Porcelain & Piano、Deep Flow）的 `<li>` 落在 `<ul class="zen-cinema-list">` 之外，成为 `section` 的直接子元素；第 2 张的 `<li>` 也缺少 `</li>`。结果后 3 张脱离两列网格、按浏览器默认列表样式显示圆点项目符号，并撑满整行，三端（375×812 / 768×1024 / 1280×800）均可见。

## 改动

- `marketing-site/index.html`：补上第 2 张的 `</li>`，把 `</ul>` 移到第 6 张之后，6 张海报全部回到 `zen-cinema-list` 网格内。只动标签位置，不改文案、链接、样式。
- `marketing-site/slice0-contract.test.js`：新增用例，断言 `#zen-cinema` 内 6 个 `<li>` 全部位于唯一的 `zen-cinema-list` 内且 `</li>` 数量一致。修复前该用例失败，修复后通过。
- 未改 `focus-tiger/src/`、`ISSUE_LEDGER.md`、`TASKS.md`、`TEST_TRACKER*`、`package.json`。

## 验证

- `node --test marketing-site/slice0-contract.test.js marketing-site/www-redirect.test.js`
- `focus-tiger`：`audit:entry-signal-lint`、`docs:check`
- 三端 Playwright 模拟浏览与点击，截图在 `/workspace/verify-wave10d/`（`before-*` / `after-*`）。
