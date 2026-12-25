---
ledger: 出包前轻量门禁 check:bundle-prepush 新增「共享主仓闲置本地分支数硬上限」与「临时截图残留」检查，新增公共截图助手 sim-shot-guard 与统一出包入口 bundle:pack / bundle:verify（Armstrong 2026-12-24 01:38 拍板方案 A；01:49 拍板并入其余 3 条打包/截图纪律）
kind: progress
status: 待合入
updated: 2026-12-24
---

# feat/bundle-prepush-idle-branch-cap

状态：**待合入**（未标已验）。基线 `origin/develop` `ac8afe6c8219`。只改门禁/出包脚本及其单测、在 `focus-tiger/package.json` 的 scripts 中新增 2 行，并新增本过程记录片；未改产品代码，未改依赖与 `package-lock.json`，未改 `ISSUE_LEDGER.md` 已有行，未触碰 `playwright.config.js` 与 `scripts/run-e2e-changed.js`。

## 背景
- 2026-12-24 01:38 Armstrong 拍板方案 A：在出包前轻量门禁里加一道纯本地检查，共享主仓闲置本地分支超过上限就拦住出包。
- 2026-12-24 01:49 Armstrong 拍板把其余 3 条打包/截图纪律并入同一分支：临时截图残留检查与公共截图助手、统一强制出包入口 `bundle:pack` 与 `.gate.json` 回执、零冲突与大资产 squash 检查。

## 改动

### 1. `check:idle-local-branch-cap`（`focus-tiger/scripts/check-bundle-prepush.mjs` 第 1 步）
- 纯本地、零网络：只调用 `git for-each-ref --format=%(refname:short) refs/heads/` 和 `git worktree list --porcelain`，不依赖 `gh` 登录态。
- 闲置分支 = 本地分支 − `develop` − `main` − 任意 worktree 当前检出的分支（解析 porcelain 中的 `branch refs/heads/...` 行）。
- 默认上限 5；闲置数 **> 上限** 时该项非零退出，打印闲置数/上限、闲置分支列表和提示「请先按 GitHub 已合入 PR 分支名执行 git branch -D 清理后再出包」。
- 覆盖方式：CLI `--max-idle-branches <N>`（也支持 `=<N>`）或环境变量 `BUNDLE_PREPUSH_MAX_IDLE_BRANCHES`；CLI 优先。只接受非负整数，非法值退出码 2。
- 在独立浅克隆或单分支工作区（如 CI）里闲置数为 0，直接通过。

### 2. `check:tmp-shots-clean`（`focus-tiger/scripts/check-bundle-prepush.mjs` 第 10 步）
- 纯本地：扫描 `/workspace/_tmp-shots/` 下每个任务子目录（含子目录内嵌套文件）的图片（`.png/.jpg/.jpeg/.webp`，不区分大小写），非图片文件忽略。
- 任一任务子目录图片 **> 2 张** 即非零退出，列出超标目录与图片数，并提示「请先清理多余临时截图，每个任务目录仅保留 1–2 张代表图」。
- 目录不存在直接 PASS。直接散落在 `_tmp-shots/` 根下的图片按 `(root)` 一组计数（补充规则）。
- 覆盖方式：CLI `--tmp-shots-dir <dir>`（也支持 `=<dir>`）或环境变量 `BUNDLE_PREPUSH_TMP_SHOTS_DIR`；CLI 优先。
- 至此 `check:bundle-prepush` 共 10 步。两个内部检查分别以 `--idle-branch-cap`、`--tmp-shots-clean` 重新调用本脚本。

### 3. 公共模拟测试截图助手 `focus-tiger/scripts/sim-shot-guard.mjs`
- `createShotGuard({ dir, maxShots = 8, keepOnCleanup = 2 })`：`dir` 必填；`maxShots` 须为 ≥1 的整数，`keepOnCleanup` 须为 ≥0 的整数。
- `await capture(page, name, options?)`：本轮截图数将超过 `maxShots` 时，在调用 `page.screenshot` **之前**直接抛错硬停；确保目录存在；文件名无图片扩展名时补 `.png`；拒绝路径分隔与 `..`；返回保存路径。
- `cleanup(keepNames = [])`：只处理 `dir` 顶层的图片文件，返回 `{ kept, removed }`。
  - `keepNames` 非空：超过 `keepOnCleanup` 个名字则抛错；否则按 basename（带或不带扩展名）保留匹配文件，删除其余图片。
  - `keepNames` 省略或为空：保留最近修改的 `keepOnCleanup` 张（修改时间相同按文件名降序），删除其余。

### 4. 统一出包入口 `bundle:pack` 与目录核验 `bundle:verify`（`focus-tiger/scripts/pack-bundle.mjs`）
- `focus-tiger/package.json` scripts 新增：`"bundle:pack": "node scripts/pack-bundle.mjs"`、`"bundle:verify": "node scripts/pack-bundle.mjs --verify-dir"`。
- `bundle:pack` 参数：`--base <ref>`（默认 `origin/develop`）、`--out-dir <dir>`（默认 `/workspace/next-batch-bundles`）、`--max-bundle-mb <N>`（默认 5）、`--max-idle-branches <N>` 与 `--tmp-shots-dir <dir>`（透传给 prepush）、可选 `--slug <name>`（默认分支名把 `/` 换成 `-`）。
- 流程（严格顺序）：
  1. 先跑 `check-bundle-prepush.mjs --base <base>`；失败立即非零退出，不产出也不覆盖 `.bundle` / `.gate.json`。
  2. 零冲突预检：读取 `--out-dir` 中其他 `.bundle`（排除自身同名包）的改动文件。做法是在临时 bare 仓库里用 alternates 指向当前仓库对象库，`git bundle verify` 取前置提交、`git bundle unbundle` 取包内对象，再 `git diff --name-only <前置>..<包内 HEAD>`；临时目录在 `finally` 中删除，不改动当前仓库。任一文件与当前分支 `git diff --name-only <base>..HEAD` 重叠，即列出冲突包与文件并禁止出包；某个已有包无法读取时同样拦截。
  3. `git bundle create <path> <baseSha>..<branch>`（导出 `refs/heads/<branch>`），再 `git bundle verify`。若体积 > `max-bundle-mb` 且 `git rev-list --count <base>..HEAD` > 1，立即删除该 `.bundle` 并报错，提示先 squash 为单提交。
  4. 写出 `<slug>.gate.json`：`branch`、`base`、`baseSha`、`headSha`、`bundleSha256`、`bundleBytes`、`commitCount`、`changedFiles`、`passedChecks`、`generatedAt`。
- `--verify-dir [dir]`（支持 `--verify-dir <dir>` 与 `--verify-dir=<dir>`，省略目录时默认 `/workspace/next-batch-bundles`）：逐个 `.bundle` 跑 `git bundle verify`，要求同名 `.gate.json` 存在且可解析，`headSha` 与包内 HEAD 一致，`bundleSha256` 与实际文件一致，回执 `changedFiles` 与包内实际改动一致；再检查目录内所有包两两零文件重叠。任一缺失或不一致即 exit 1。

## 验证
- 定向单测 `node --test scripts/check-bundle-prepush.test.js scripts/sim-shot-guard.test.js scripts/pack-bundle.test.js`：Node v24.24.0 43/43 通过；Node v20.20.2 43/43 通过；skipped 0；未使用 `t.skip`。
  - `check-bundle-prepush.test.js` 22：闲置分支 ≤5 放行、>5 拦截并列出、排除 develop/main/活跃 worktree 分支、linked worktree 内可读共享主仓分支、CLI/环境变量覆盖；截图目录不存在 PASS、每目录 ≤2 张 PASS、>2 张 FAIL 并列出（含嵌套）、非图片忽略、根目录散图、CLI/环境变量覆盖与优先级、10 步清单。
  - `sim-shot-guard.test.js` 9：参数校验、≤8 张正常、第 9 张在截图前抛错、自定义上限、路径穿越拒绝、cleanup 按名单保留、名单超额抛错、默认保留最近 2 张、自定义保留数。
  - `pack-bundle.test.js` 12：参数解析、正常出包与回执字段、prepush 失败不出包、与其他包文件重叠不出包、同名旧包不参与比对、超体积多提交删包拦截且 squash 后通过、`--verify-dir` 正常通过及缺失回执 / sha256 篡改 / headSha 不符 / 两包重叠 / 目录不存在时拒收。

## 状态
待 CI 与人工确认；未标已验。
