---
ledger: 打包门禁加固：动态 worktree dist 扫描、截图目录扩扫、smokeCommand 回执、同步基础语言文件直改拦截
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/bundle-pack-gate-hardening-worktree-shots-smoke

状态：**跟进中**（未标已验）。基线 `origin/develop` `775a85dcb2308c51be76291b7773e3e0ed111a86`。分支 `fix/bundle-pack-gate-hardening-worktree-shots-smoke`。只改打包/预推脚本、对应单测，并新增本过程记录片。未改产品代码、`.github/workflows/**`、`ISSUE_LEDGER.md` 已有行。只出本地 bundle，未 push、未开 PR。

## 改动

### 1. `check:dist-clean` 动态枚举全部 worktree
- 默认不再只扫 `/workspace/wt-*`。改为 `git worktree list --porcelain`，读取每一行 `worktree <path>`，检查 `<worktree>/focus-tiger/dist` 与 `<worktree>/dist`，覆盖 `/tmp/wt-*`、`/workspace/wt-*` 和主仓。
- 显式传入 `--dist-scan-root` 或设置 `BUNDLE_PREPUSH_DIST_SCAN_ROOT` 时，保留原来的 `<scanRoot>/wt-*/focus-tiger/dist` 扫描，既有隔离单测不受本机真实 worktree 影响。

### 2. 截图门禁扩扫
- 默认同时检查 `/workspace/_tmp-shots/`、`/workspace/review-shots/`，以及 `/workspace/docs-backfill-*/` 下任意 `*-shots` 目录。
- 目录不存在视为干净。任一任务子目录或根目录图片超过 2 张则失败，并提示临时截图统一放到 `/workspace/_tmp-shots/<task>/`，出包前清理。
- 显式 `--tmp-shots-dir` 或 `BUNDLE_PREPUSH_TMP_SHOTS_DIR` 只扫该目录，避免单测扫到共享机器上的其它目录。

### 3. `.gate.json` 记录 `smokeCommand`
- smoke 实际跑标准命令时写入 `"npm run test:smoke"`。
- 使用 `--smoke-cmd` 或 `BUNDLE_PACK_SMOKE_CMD` 时写入实际替身命令。
- smoke 为 `skipped-docs-only` 时写入 `null`。
- `bundle:verify` 在 `smoke === "pass"` 时：若存在 `smokeCommand`，必须严格等于 `"npm run test:smoke"`，否则拒收。
- 兼容：旧回执没有 `smokeCommand` 字段时只打 WARNING，不失败，避免误杀今天已产出的旧绿包。

### 4. 同步 CI 基础语言文件直改拦截
- CI 在 `.github/workflows/pr-merge-conflict-check.yml` 的 “Refuse edits to the shared locale dictionaries” 步骤运行 `node focus-tiger/scripts/check-locale-slices.js`（`LOCALE_GUARD_BASE=origin/develop`）。
- `check:bundle-prepush` 新增同名步骤 `check:locale-slices`，直接调用该脚本；若传入 `--base`，通过 `LOCALE_GUARD_BASE` 转发。这样本地出包也会拦住直改 `en.json` / `zh.json` / `ja.json`。

## #2614 只读核查
- `origin/develop` 基础字典仍是旧标题：`en.json` / `zh.json` 的 `SUPPORT_PRO_TITLE` 为 `Focus Tiger Pro`，`ja.json` 为 `フォーカス・タイガー Pro`。
- 用户可见合并结果已是 `Samatia Pro`：`focus-tiger/src/locales/slices/samatia-display-name.json` 三语均覆盖为 `Samatia Pro`，`i18n.js` 通过 `mergeLocalePack` 使用合并字典。`samatia-display-name.test.js` 与 `samatiaUserFacingResidualScan.test.js` 都断言合并后的 `SUPPORT_PRO_TITLE` 为 `Samatia Pro`。
- 待推包 `chore-locale-base-samatia-pro-title` 的提交 `d67c29ed7` 直接改三份基础字典，正是 CI 禁止的直改。
- 结论：用户可见标题已经由切片提供，`#2614` 应直接关闭，不必再按 `locale:slices` 重做。基础字典里的旧稿是冻结热点，残留扫描明确豁免并以合并结果为准。

## 状态
待 CI 与人工确认；未标已验。
