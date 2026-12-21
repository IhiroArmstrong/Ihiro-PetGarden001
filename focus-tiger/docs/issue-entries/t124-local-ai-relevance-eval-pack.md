---
ledger: T124 Local AI 相关性与防「所答非所问」评测包（Relates to #639）
kind: progress
status: 跟进中
updated: 2026-12-21
---

Step 1 已在分支 `feat/t124-local-ai-relevance-eval-pack` 完成代码与文档落盘：新增 72 条高信号样本库（复用现有 4 份 fixtures，覆盖 Thought Drop EN/JA/ZH 边界与 Reflection Companion EN/JA）、4 类自动红灯判定器、Mac 真机一键脚本 `audit:local-ai-relevance-pack`（支持逐条 flush、硬超时与 `finally` 释放）、完整 mock 单测，并将 F-048/F-091 Mac 验收清单挂接准出门槛后入仓。

A/B 双轨升级（同分支，Armstrong 2026-12-21 拍板）：A 轨实跑 `node --test desktop/companion/*.test.js`（12 文件 80 项全绿，约 8.2 秒，不依赖真模型），结论为不并入 `test:smoke`、列入验收清单 Step 2 必跑回归，并把 5 条真模型分流 / 安全回归命令挂入清单；B 轨样本由 72 条补平到 80 条（该生成 / 该贴题 64 + 该安全兜底 14 + ZH 边界不生成 2），评测脚本新增 `--trials <N>`（多轮 `pass^k` 稳定性）与 `--blind-file <外部路径>`（缺失 / 非法直接非零退出、不回退开发集，输出仅聚合统计、不含盲测原句）；任务条目写入「严禁单句打补丁」「选项 A · 实用防污染版盲测」「回归集与能力集分离等」三条硬纪律。

待后续步骤：在 Armstrong 本机 Mac Apple Silicon 真机跑通全量 80 条 Metal 评测并结合 `report.md` 人工复核。
