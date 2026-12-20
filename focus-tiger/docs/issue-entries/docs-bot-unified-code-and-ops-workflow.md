# docs：归档全员 Bot 代码修改统一归口与 Mac 本机运维单次执行规范

- 日期：2026-12-20
- 分支：docs/bot-unified-code-and-ops-workflow
- 基线：origin/develop ab56dab9d
- 范围：仅新增文档；未改动任何既有文档，未碰 focus-tiger/src/、ISSUE_LEDGER.md、TEST_TRACKER.md。

## 背景
Armstrong 2026-12-20 拍板的全员 Bot 工作流规范，原文产出在共享电脑 /workspace/uncommitted-outputs-2026-12-20/bot-unified-code-and-ops-workflow-2026-12-20.md，建议入库路径为 focus-tiger/docs/BOT_UNIFIED_CODE_AND_OPS_WORKFLOW.md。

## 改动
- 新增 docs/BOT_UNIFIED_CODE_AND_OPS_WORKFLOW.md：原样归档（52 行），内容含规范 1（所有代码修改统一归口与零冲突攒包）、规范 2（Mac 本机登录态运维操作「共享电脑先静检 + 单次合成执行」）、第四节多 Bot 协作与共享环境 4 条降本提效补充规范。
- 新增本过程记录片。

## 冲突评估
- 本刀仅新增文件，与 docs/principles-zen-philosophy-and-kb-expansion、KB-EDU、T79 v2 等并行线无同文件交集。

## 校验
- npm run docs:check：exit 0；npm run docs:consistency-check：exit 0。

## 状态
待 CI 与人工确认；未标已验。
