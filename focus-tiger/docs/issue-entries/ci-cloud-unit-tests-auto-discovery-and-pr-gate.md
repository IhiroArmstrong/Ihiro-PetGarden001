# cloud 单测自动发现 + 接入 PR 必跑门禁

- 日期：2026-12-22
- 分支：`ci/cloud-unit-tests-auto-discovery-and-pr-gate`
- 基线：`origin/develop` `06e4f096a`
- 范围：仅测试运行器 / `cloud/package.json` 的 `test` 脚本 / `.github/workflows/pr-smoke.yml` + 本记录；零产品运行时代码改动，零 Chromium。

## 背景

`focus-tiger/cloud/package.json` 的 `test` 是硬编码文件清单（50 个文件），`origin/develop` 上 `cloud/src/**/*.test.ts` 实际有 57 个，以下 7 个从未被 `npm test` 跑到：

- `src/membershipCompanionAddonRoutesEdge.test.ts`
- `src/practiceBackupOtpRestoreNewsletterEdge.test.ts`
- `src/customRitualShareMembershipWebhookEdge.test.ts`
- `src/lib/focusCircleWasHereKv.test.ts`
- `src/lib/siteAnalytics.test.ts`
- `src/routes/confirmArtCollectionSession.test.ts`
- `src/routes/confirmProSession.test.ts`

另外 cloud `npm test` 此前没有接入任何 PR 必跑 workflow（`pr-smoke.yml` 只跑 `focus-tiger` 的 `test:smoke`）。

## 改动

- 新增 `focus-tiger/cloud/scripts/run-cloud-unit-tests.mjs`：递归收集 `cloud/src/**/*.test.ts`，按路径排序后以相对路径传给 `node --test`；0 个文件时退出 1；额外 CLI 参数放在 `--test` 之前透传（Node 20 会把文件列表之后的 flag 当成文件路径）。
- 新增 `focus-tiger/cloud/scripts/cloud-ts-loader.mjs` + `cloud-ts-loader-register.mjs`：Node < 22.6（CI 的 Node 20 没有 `--experimental-strip-types`）时的回退 loader。resolve 钩子为无扩展名相对导入补 `.ts`；load 钩子用 `focus-tiger` 已有 devDependency `vite` 的 `transformWithOxc` 去掉类型语法，不新增依赖。Node 22.6+/24 仍走原生 `--experimental-strip-types`，与原命令一致。
- 修改 `focus-tiger/cloud/package.json`：`"test": "node scripts/run-cloud-unit-tests.mjs"`。
- 修改 `.github/workflows/pr-smoke.yml`：在必跑 job `pr-smoke`（check 名 `test:pr-smoke`）的 `Logic smoke` 之后、`Install Playwright Chromium` 之前新增步骤 `Cloud unit tests (cloud/src/**/*.test.ts)`，`working-directory: focus-tiger/cloud`，`run: npm test`，条件同其它产品步骤 `steps.paths.outputs.product == 'true'`。沿用 job 已有的 Node 20 与 `focus-tiger` 的 `npm ci`（npm 缓存），不另装 cloud 依赖。放在既有必跑 job 内，无需改分支保护规则即自动成为必跑项。

## 验证

- 自动发现 57 个测试文件（含上述 7 个此前漏跑文件）。
- Node v24.24.0：323/323 通过（原清单 228 + 漏跑文件 95）。
- Node v20.20.2（模拟 CI）：323/323 通过，走 vite transformWithOxc 回退 loader。
- 7 个此前漏跑文件在 `origin/develop` 上单独运行 95/95 通过，未发现需要修复的失败。
- `npm run check:bundle-prepush -- --base 06e4f096a` 结果见交付回报。

## 状态

待 CI 与人工确认；未标已验。未改 `ISSUE_LEDGER.md`。
