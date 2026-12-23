---
ledger: 出包前轻量门禁 check:bundle-prepush 新增「共享主仓闲置本地分支数硬上限」检查（Armstrong 2026-12-24 01:38 拍板方案 A）
kind: progress
status: 待合入
updated: 2026-12-24
---

# feat/bundle-prepush-idle-branch-cap

状态：**待合入**（未标已验）。基线 `origin/develop` `ac8afe6c8219`。只改门禁脚本与其单测，并新增本过程记录片；未改产品代码，未改 `ISSUE_LEDGER.md` 已有行。

## 背景
共享主仓的本地分支在 PR 合入后容易堆积。Armstrong 于 2026-12-24 01:38 拍板方案 A：在出包前轻量门禁里加一道纯本地检查，闲置本地分支超过上限就拦住出包。

## 改动
- `focus-tiger/scripts/check-bundle-prepush.mjs`：在原有 8 项之前新增第 1 项 `check:idle-local-branch-cap`，门禁由 8 项变为 9 项。
  - 纯本地、零网络：只调用 `git for-each-ref --format=%(refname:short) refs/heads/` 和 `git worktree list --porcelain`，不依赖 `gh` 登录态。
  - 闲置分支 = 本地分支 − `develop` − `main` − 任意 worktree 当前检出的分支（解析 porcelain 中的 `branch refs/heads/...` 行）。
  - 默认上限 5；闲置数 **> 上限** 时该项非零退出，打印闲置数/上限、闲置分支列表和提示「请先按 GitHub 已合入 PR 分支名执行 git branch -D 清理后再出包」。
  - 覆盖方式：CLI `--max-idle-branches <N>`（也支持 `--max-idle-branches=<N>`）或环境变量 `BUNDLE_PREPUSH_MAX_IDLE_BRANCHES`；CLI 优先于环境变量。只接受非负整数，非法值退出码 2。
  - 内部以 `--idle-branch-cap` 重新调用本脚本，只跑这一项检查；git 读取失败时按失败处理（fail closed）。
  - 在独立浅克隆或单分支工作区（如 CI）里闲置数为 0，直接通过。
- `focus-tiger/scripts/check-bundle-prepush.test.js`：更新门禁清单为 9 项，新增闲置分支上限相关用例。用例使用真实的临时 git 仓库和临时 linked worktree，不使用 `t.skip`。
- 新增本过程记录片。

## 验证
- 定向单测 `node --test scripts/check-bundle-prepush.test.js`：Node v24.24.0 15/15 通过；Node v20.20.2 15/15 通过；skipped 0。
- 覆盖：≤5 放行、>5 拦截并列出闲置分支和清理提示、排除 develop/main/活跃 worktree 分支、在 linked worktree 内执行仍能读到共享主仓分支、CLI 与环境变量覆盖及优先级、单分支仓库通过、非 git 目录失败。

## 状态
待 CI 与人工确认；未标已验。
