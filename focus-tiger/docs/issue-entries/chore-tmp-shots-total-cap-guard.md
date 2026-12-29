---
ledger: "临时截图总量上限出包门禁"
kind: progress
status: 跟进中
updated: 2026-12-29
---

# 临时截图总量上限出包门禁（2026-12-29，Asia/Shanghai）

分支 chore/tmp-shots-total-cap-guard，基线 origin/develop @ 5882ab184a2f82add103419f0c0fdedd531f1df6。未 push、未开 PR、未标已验。

## 原始需求

在保留现有「单任务子目录最多 2 张图」检查的基础上，增加 /workspace/_tmp-shots/ 总量上限检查：总子目录数 > 30 或总图片数 > 60 时报错拦截，并清晰提示「请先清理已合入任务的旧截图目录（合入即清）」。

原有出包门禁只限制每个任务目录最多 2 张截图，多个已合入任务留下的截图目录仍会持续累积。

## 改动

- scripts/check-bundle-prepush.mjs 的 check:tmp-shots-clean 增加总量检查：任务子目录超过 30 个，或图片总数超过 60 张，即以非零状态拦截出包，并输出实际数量、上限和清理提示。等于上限时通过。
- 任务子目录指 /workspace/_tmp-shots/ 下的直接子目录，包括空目录；嵌套子目录归属于所在任务。图片总数包括嵌套图片和直接放在根目录的图片，格式沿用 .png/.jpg/.jpeg/.webp。非图片文件不计入。
- 单任务目录最多 2 张图的原有检查保持不变。目录为空或不存在时通过。门禁只检查，不自动删除任何文件。
- 默认扫描和显式指定临时目录的扫描都执行总量检查；默认扫描中的 review-shots、docs-backfill 额外目录仍沿用原来的单目录检查。
- scripts/check-bundle-prepush.test.js 新增边界单测：30/31 个子目录、60/61 张图片、空目录、缺失目录，以及单目录超过 2 张图。Node v24.24.0 与 v20.20.2 定向单测均为 59/59。

## 状态

待 CI 与人工确认；未标已验。
