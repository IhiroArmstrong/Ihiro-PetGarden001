# assemble-tasks --guard 误报：应按 merge-base 对比 TASKS.md

- 日期：2026-12-21
- 分支：`fix/assemble-tasks-guard-merge-base`
- 范围：仅 CI 守卫脚本 `scripts/assemble-tasks.js` 与其单测；零产品运行时代码改动。

## 背景
`pre-merge with develop` 工作流里的「Refuse edits to the shared task list」步骤运行 `node focus-tiger/scripts/assemble-tasks.js --guard`。#2370–#2379 等 PR 并未改动 `focus-tiger/docs/TASKS.md`，却被该步骤拦下（`机器块须由 npm run tasks:assemble 生成，不要手改`）。

## 根因
`runTasksFragmentCheck` 用 `git show <TASKS_GUARD_BASE>:focus-tiger/docs/TASKS.md`（即最新 `origin/develop` 顶端）与 PR head 的 TASKS.md 对比。只要 develop 在分支切出之后合入过一次 TASKS.md 拼装（如 `2a211c452 docs(eod): assemble TASKS.md from task-entries (2026-12-21)`），所有基于旧 develop 的 PR 的 TASKS.md 都会与 develop 顶端不同，于是被误判为「改了总表」。改动路径列表本身用的是三点 `baseRef...headRev`（已是 merge-base 语义），只有正文对比没有。

## 改动
- `scripts/assemble-tasks.js`：新增 `resolveGuardBaseRev(baseRef, headRev)`，用 `git merge-base <baseRef> <headRev|HEAD>` 求分支点；失败（浅克隆、无共同祖先、未知 rev）时回退到原 `baseRef`，保持旧行为。TASKS.md 正文对比改为读取分支点版本。分支自身相对分支点改了 TASKS.md 仍照常拒绝。
- `scripts/assemble-tasks.test.js`：新增临时 git 仓回归用例——develop 在分支切出后拼装 TASKS.md、PR 分支只改别的文件 → `--guard` 通过；另一分支自己改 TASKS.md → `--guard` 以 1 退出并给出拒绝文案。该用例在旧脚本下失败、修复后通过。

## 验证
- `node --test scripts/assemble-tasks.test.js`：10/10 通过。
- 取 develop 上 `2a211c452` 之前的旧提交（07659a6ce、abb5efae8、f65705eb4）按 CI 方式 `TASKS_GUARD_BASE=origin/develop TASKS_GUARD_HEAD=<旧提交>` 运行：修复前 FAILED，修复后 OK。
- 本地模式 `node scripts/assemble-tasks.js --guard` 与 `npm run docs:check` 通过。

## 状态
待 CI 与人工确认；未标已验。
