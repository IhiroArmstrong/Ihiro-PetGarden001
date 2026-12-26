---
ledger: 官网与云端路由旧定价/旧 add-on 口径清理
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/site-and-cloud-sanctuary-99-copy

状态：**跟进中**（未标已验）。分支 `fix/site-and-cloud-sanctuary-99-copy`，基线 `origin/develop` `dd0460f4f`。未改 `ISSUE_LEDGER.md` 已有行，未推远端、未开 PR。

## 扫描范围

- `marketing-site/` 官网页面（`index.html`、`ja.html`、`privacy.html`、`wellness.html`、`404.html`、商店文案 `store-listing-*.txt`）。仓库内没有单独的 download/landing 目录；官网本身不承诺 DMG 下载。
- `focus-tiger/cloud/**`，含结账回跳页、newsletter HTML 与路由 JSON `detail`。

## 结论

官网可见文案已是 Samatia，没有 `$89.99`、`$29.99`、`lifetime companion add-on`、`Focus Tiger Pro`。`marketing-site/favicon.svg` 的 `aria-label="Focus Tiger"` 是既有契约锁定的图标无障碍名，不是 `Focus Tiger Pro`，本刀不改。

云端有 3 处路由 `detail` 仍写退役的 companion add-on（产品 UI 按错误码映射温和文案，不直接展示这些句子，但它们仍是路由返回文案）：

- `focus-tiger/cloud/src/lib/planAOption1NewCheckoutDisabled.ts`：`New Pro and companion add-on checkout are not open right now.` → `New checkout is not open right now.`
- `focus-tiger/cloud/src/routes/createCompanionAddonCheckoutSession.ts`：`Companion add-on Checkout is not configured (missing price or URLs)` → `Checkout is not configured (missing price or URLs)`
- `focus-tiger/cloud/src/routes/confirmCompanionAddonSession.ts`：`Session is not a Companion add-on purchase` → `Session is not a matching one-time purchase`

错误码未改。`focus-tiger/cloud/wrangler.jsonc` 的 Sanctuary Lifetime Price ID 已是 `price_1UqkpVFuIhgJPGLia3HjRy1w`，未改。

有意保留：`cloud/README.md`、`cloud/.env.example`、`wrangler.jsonc` 注释、`types.ts` 注释里的历史 Price 说明；以及 cloud 单测里用于断言「不要出现 Focus Tiger Pro」的字符串。这些不是线上用户可见页面。

## 护栏

新增 `focus-tiger/src/core/siteAndCloudSanctuary99CopyGuard.test.js`：扫描 `marketing-site/` 与 `focus-tiger/cloud/` 的非测试文本（去掉注释，跳过 README / `.env.example`），锁定不得再出现 `$89.99`、`$29.99`、`lifetime companion add-on`、`Focus Tiger Pro`；并锁定上述 3 条路由 detail 不再写 companion add-on，以及 wrangler 的 `$99.99` Price ID。
