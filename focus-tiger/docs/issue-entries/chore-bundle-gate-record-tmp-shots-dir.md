---
ledger: 打包门禁：.gate.json 记录实际扫描的 tmpShotsDir，bundle:verify 拒收改向截图目录的回执
kind: progress
status: 跟进中
updated: 2026-12-28
---

# chore/bundle-gate-record-tmp-shots-dir

状态：**跟进中**（未标已验）。基线 `origin/develop` `dc14170fcb25e6555a8abd9fd7fdf059a0392e07`。分支 `chore/bundle-gate-record-tmp-shots-dir`。只改 `focus-tiger/scripts/pack-bundle.mjs`、`focus-tiger/scripts/bundlePackGateHardening.test.js`，并新增本过程记录片。未改产品代码、`check-bundle-prepush.mjs`、`ISSUE_LEDGER.md` 已有行。只出本地 bundle，未 push、未开 PR。

## 背景

此前有出包用 `--tmp-shots-dir` 或 `BUNDLE_PREPUSH_TMP_SHOTS_DIR` 把截图门禁改指临时目录，回执里看不出实际扫的是哪个目录，共享出包可能绕过默认 `/workspace/_tmp-shots/` 的清理检查。

## 改动

### 1. `bundle:pack` 回执新增两个字段
- `tmpShotsDir`：本次 `check:tmp-shots-clean` 实际扫描目录的绝对路径（解析优先级与预推门禁一致：CLI `--tmp-shots-dir` > 环境变量 `BUNDLE_PREPUSH_TMP_SHOTS_DIR` > 默认 `/workspace/_tmp-shots`）。
- `tmpShotsDirOverridden`：只要 CLI 或环境变量显式指定了目录就为 `true`（显式指定时只扫该目录、不再扫默认扩扫根，即使指定的就是默认路径）；默认扫描时为 `false`。

### 2. `bundle:verify` 强校
- `tmpShotsDirOverridden === true`：拒收，并在诊断里写出被改向的 `tmpShotsDir`。
- `tmpShotsDir` 规范化（`path.resolve`）后不等于 `/workspace/_tmp-shots`：拒收。
- 两个字段都不存在的历史旧回执：只打 `WARNING`，照常通过，不误杀已有绿包。

### 3. 单测
`bundlePackGateHardening.test.js` 新增 `tmpShotsDir recorded and verified`：解析优先级、默认目录打包记录并通过 verify、`--tmp-shots-dir` 打包被 verify 拒收、`BUNDLE_PREPUSH_TMP_SHOTS_DIR` 打包被 verify 拒收、路径不同但未标记 overridden 被拒收、旧回执仅 warning 并通过。

## 自测
- Node v24.24.0 与 v20.20.2：`pack-bundle.test.js` 29/29、`bundlePackGateHardening.test.js` 22/22、`check-bundle-prepush.test.js` 29/29。
- 本包出包时未传 `--tmp-shots-dir`、未设置 `BUNDLE_PREPUSH_TMP_SHOTS_DIR`，直接扫描默认 `/workspace/_tmp-shots/`。

## 状态
待 CI 与人工确认；未标已验。
