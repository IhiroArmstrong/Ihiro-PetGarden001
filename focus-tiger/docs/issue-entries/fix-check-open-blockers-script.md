# check-open-blockers：修复 `Fixes: <id>` 识别失效

- 日期：2026-12-21
- 分支：`fix/check-open-blockers-script`
- 基线：`origin/develop` `16e75567f`
- 范围：仅门禁脚本 + 单测 + 本记录；零产品运行时代码改动；未改 `ISSUE_LEDGER.md` 已有行，未改台账锚点。

## 根因
`focus-tiger/scripts/check-open-blockers.js` 的 `findFixesInFixBranches` 把 **argv 数组**传给 `execSync`（`execSync` 只接受字符串）。数组被 `toString()` 拼成 `git,log,--all,…` 这样的逗号连接命令，执行必然失败，异常被 `catch` 吞掉后恒返回 `{ found: false }`。结果：提交信息里带 `Fixes: <id>` 的修复永远识别不到，对应锚点超过 7 天一律算 OVERDUE。

## 改动
- `scripts/check-open-blockers.js`
  - `execSync([...])` 改为 `execFileSync('git', [...])`（不经 shell，argv 原样传给 git）；去掉与 `--format=%h %s` 重复的 `--oneline`。
  - 导出 `findFixesInFixBranches(id, opts)`，新增可选 `opts.cwd` 便于单测指向临时仓库。
  - 顶层执行逻辑包进 `main()`，仅在 `node scripts/check-open-blockers.js` 直接调用时执行（`isMain` 判断，沿用仓内其它脚本写法），`import` 时不跑检查、不 `process.exit`。CLI 输出与退出码行为不变。
- `scripts/check-open-blockers.test.js`（新增，`node --test`）：用真实的临时小 git 仓库端到端验证单个 `Fixes:`、逗号分隔列表、大小写不敏感、其它分支上的提交（`--all`）、无匹配、空 id、正则元字符按字面处理；并验证直接调用仍跑 CLI、被 import 时不跑。

## 验证
- `node --test scripts/check-open-blockers.test.js`：9/9 通过。
- `npm run check:open-blockers`（inventory）：`with Fixes: progress: 5`，5 条锚点显示 `[IN_PROGRESS] … via <commit>`，说明 `Fixes:` 识别已生效。
- `npm run check:open-blockers -- --release-gate`：在**未合入** `fix/release-gate-stale-blockers`（`09dba4914`）的 `origin/develop` `16e75567f` 上 **exit 1**，唯一 OVERDUE 为 `RB-20260904-L614`。该条的修复提交 `0f5fc0bca` / `0c7818318` / `09bb19a48` / `ec576ed67` 本身没有 `Fixes:` 尾注，所以脚本修好后它仍算无 Fixes；上一支台账技术性补正已将它（及其余 5 条）`closed=2026-12-21`。因此本脚本修复应与 `fix-release-gate-stale-blockers.bundle` 一起合入（或在其之后合入），否则 develop 上 release-gate 会因 L614 变红。

## 状态
待 CI 与人工确认；未标已验。是否调整合入顺序 / 是否给 L614 另作处理，由 Grokie / Armstrong 决定。
