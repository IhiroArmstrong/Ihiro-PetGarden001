---
ledger: 出包门禁补 dist/ 残留拦截与代码改动包强制 test:smoke 回执（Armstrong 2026-12-25 22:05 在 Ledgie 处拍板方案 A）
kind: progress
status: 跟进中
updated: 2026-12-25
---

# chore/bundle-pack-dist-and-smoke-gates

状态：**跟进中**（未标已验）。基线 `origin/develop` `7d11c3b1d5ffa5d8f161e0930bf800bf5ac9dfd3`。分支 `chore/bundle-pack-dist-and-smoke-gates`。只改 `scripts/check-bundle-prepush.mjs`、`scripts/pack-bundle.mjs` 及两者定向单测，并新增本过程记录片；未改 `package.json`、产品代码、`ISSUE_LEDGER.md` 已有行。只出本地 bundle，未 push、未开 PR。

## 拍板

Armstrong 2026-12-25 22:05 在 Ledgie 处拍板方案 A：给 `bundle:pack` / `check:bundle-prepush` 补 2 条轻门禁。

## 改动

### 1. `check:dist-clean`（`check-bundle-prepush.mjs` 第 11 步）
- 纯本地、零网络。检查当前 `focus-tiger/dist`（脚本自身的 `focus-tiger/` 根；测试可用 `--dist-root <dir>` 指定该根，或 `--cwd <dir>`：若 `<dir>/focus-tiger` 存在则取其下 `dist`，否则取 `<dir>/dist`），以及扫描根下所有 `wt-*/focus-tiger/dist`。
- 扫描根默认 `/workspace`；可用 `--dist-scan-root <dir>`（也支持 `=<dir>`）或环境变量 `BUNDLE_PREPUSH_DIST_SCAN_ROOT` 覆盖，CLI 优先。扫描根不存在时跳过扫描，不报错。
- 任一 `dist/` 存在即该项非零退出，逐条打印路径，并提示「请先删除残留的 dist/ 目录后再出包」。内部以 `--dist-clean` 重新调用本脚本。
- `bundle:pack` 若收到 `--dist-scan-root`，原样透传给 `check-bundle-prepush.mjs`。

### 2. 代码改动包强制 `npm run test:smoke`（`pack-bundle.mjs`）
- `requiresSmokeCheck(changedFiles)`：`base..HEAD` 任一路径以 `focus-tiger/src/`、`focus-tiger/desktop/` 或 `focus-tiger/cloud/` 开头即为代码改动包。
- 代码改动包在零冲突预检之后、创建 `.bundle` 之前运行不开浏览器的 `npm run test:smoke`。失败立即非零退出，不产出 `.bundle` / `.gate.json`；通过则回执写 `smoke: "pass"`。
- 其余（纯文档 / 纯脚本 / marketing-site 等）跳过 smoke，回执写 `smoke: "skipped-docs-only"`。
- 单测可用 `--smoke-cmd <cmd>` 或环境变量 `BUNDLE_PACK_SMOKE_CMD` 注入替身命令（经 shell 执行）。
- sparse 轻量 worktree 兼容：运行前若 `focus-tiger/public/` 存在但 `sprites` / `audio` / `ui` 缺失，用 `git rev-parse --git-common-dir` 找到共享主仓，只把缺失的素材目录临时软链过来，并在 `finally` 中只删除本次新建的软链。主仓也没有该素材时直接失败并给出提示，不会卡住。`public/` 整个不存在的仓库不按 sparse 处理。

### 3. `bundle:verify` 校验 `smoke`
- 回执 `smoke` 必须严格为 `"pass"` 或 `"skipped-docs-only"`，缺失或其它值拒收（exit 1）。
- 以包内实际改动文件判断：若 `requiresSmokeCheck` 为真而回执是 `"skipped-docs-only"`，拒收。

### 4. `changedFiles` 改用三点 diff（跟进修复）
- 缺陷：分支基线落后于 `origin/develop` 时，`pack-bundle.mjs` 用两点 `base..HEAD` 计算回执 `changedFiles`，会把 `develop` 在分叉后新合入的文件也算进来；而 `bundle:verify` 按包内前置提交（merge-base）读取实际改动文件，两者不一致导致校验失败，且 `develop` 侧若碰了 `focus-tiger/src/` 等目录还会误触发 `test:smoke`。
- 修复：改为三点 `base...HEAD`（即 `merge-base(base, HEAD)` 到 `HEAD` 的改动），与 `bundle:verify` 读取的包内改动一致；`base` 是 `HEAD` 祖先时两者结果相同。
- 回归单测：`pack-bundle.test.js` 新增「base 在分叉后前进并改动 `focus-tiger/src/`，分支只改文档」场景，断言回执 `changedFiles` 只含分支自身文件、`smoke: "skipped-docs-only"` 且未运行 smoke、`bundle:verify` 通过。
- 基线更新：分支已 rebase 到 `origin/develop` `9da4057ae52b93c542c89389106831bb395f9e69` 并保持单提交。

## 验证
- `node --test scripts/check-bundle-prepush.test.js scripts/pack-bundle.test.js`：见回报（Node 24 与 Node 20）。

## 状态
待 CI 与人工确认；未标已验。
