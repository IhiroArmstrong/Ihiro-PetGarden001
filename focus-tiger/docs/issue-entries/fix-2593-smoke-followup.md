---
ledger: 修复 #2593 CI：focus-tiger.cold-start-stepped-hints.v1 未登记进 DEV 重置白名单，test:pr-smoke 的 localStateKeyLiteralScan 守卫失败；登记进重置白名单与练习备份 reset-only 分类
kind: progress
status: 待合入
updated: 2026-12-25
---

# 修复 #2593 重置白名单 smoke 失败（2026-12-25，Asia/Shanghai）

分支 `feat/cold-start-stepped-hints-and-just-looking`，在远端 head `4f076b8860e1` 上追加提交。本记录不改 `ISSUE_LEDGER.md`。未 push、未开新 PR、未标已验。

## 问题

`src/core/localStateKeyLiteralScan.test.js` 的用例「every focus-tiger.*.v1 literal in src is on reset whitelist or shrink-only exceptions」报未登记字面量 `focus-tiger.cold-start-stepped-hints.v1`。该键由 `src/core/coldStartSteppedHintsState.js` 定义，存 localStorage（已静音 id、已见情境 id、落地进度、justLookingSeen），但没有加入 `FOCUS_TIGER_LOCAL_STORAGE_KEYS`，所以 DEV 一键重置也不会清掉逐步轻提示状态。

## 修改

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/localStateKeys.js` | 把 `focus-tiger.cold-start-stepped-hints.v1` 加入 `FOCUS_TIGER_LOCAL_STORAGE_KEYS`，DEV 重置会清掉轻提示状态 |
| `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js` | 把该键加入 `LOCAL_BACKUP_RESET_ONLY_KEYS`（提示类已读状态，不进练习备份），满足 `audit:local-backup-coverage` 的分类要求 |
| `focus-tiger/src/core/localStateKeys.test.js` | 在 `MODULE_LOCAL_STORAGE_KEYS` 登记模块导出 `COLD_START_STEPPED_HINTS_KEY`，满足「白名单与模块 STORAGE_KEY 一致」的双向核对 |
| `focus-tiger/docs/SHARED_RESOURCES.md` | §1 补一行该键说明 |
| `focus-tiger/docs/issue-entries/fix-2593-smoke-followup.md` | 本记录 |

守卫测试未删、未放宽；shrink-only 例外表 `FOCUS_TIGER_LOCAL_STORAGE_KEY_LITERAL_EXCEPTIONS` 仍为 12 条，没有新增行。

## 验证（2026-12-25 22:25，Asia/Shanghai）

- `test:smoke`（`test:pr-smoke` 的单测部分）：9261/9261 通过，0 fail，0 skip。
- `localStateKeyLiteralScan` + `localStateKeys` 定向：18/18 通过。
- `audit:local-backup-coverage`：OK（37 export / 132 reset / 95 exclude）。
- `test:e2e:smoke`（在共享锁 `/tmp/ft-e2e-5199.lock` 下单独跑）：23 passed，1 skipped（lab shell 用例，产品壳下按设计跳过），2 failed：`handtest-ticket-1-pref-sheet-back.spec.js:130` 与 `wide-sign-in-pin.spec.js:23`，均为 `page.goto` 45s 超时（`FT_OPEN_STAGE=goto_timeout`）。同一时间 `#2589`、`#2590` 的 smoke 也在这两个用例上以同样方式超时，与本修复无关；按指示未重跑。
- `docs:check` / `rules:doc-check` / `queue:check`：OK。
- `check:bundle-prepush -- --base 1f5f9f1bc3bfaf6535e9218f003ab9d7a1f38184`：8/8 通过。
- 构建/单测会重新生成 `src/locales/localeSliceModules.js`，提交前已还原，未纳入提交。
