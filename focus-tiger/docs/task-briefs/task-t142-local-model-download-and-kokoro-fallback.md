# T142 · 独立本地模型下载闭环与 Kokoro 冷启动静默降级 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-29`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t142-local-model-download-and-kokoro-fallback.md`
> **关联 Epic**：`Relates to #641（Local AI 与语音）`

---

## 1. 目标

独立记录本地 LLM 模型下载完成状态，并为 Kokoro 神经语音冷启动提供无阻塞的温和静默降级保护。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `eda3dfc03`（2026-12-29）：feat(t142): record independent local model download completion (#2897)
- `83c0f08ec`（2026-12-29）：feat(t142): Kokoro cold-start gentle silent fallback and sanitized retention stats export (#2859)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/docs/issue-entries/feat-t142-kokoro-cold-start-fallback-and-telemetry-export.md`
- `focus-tiger/docs/issue-entries/feat-t142-model-download-complete-flag.md`
- `focus-tiger/src/core/RetentionTelemetry.js`
- `focus-tiger/src/core/systemTtsBridge.js`
- `focus-tiger/src/core/t142KokoroFallbackAndTelemetryExport.test.js`
- `focus-tiger/src/locales/slices/t142-kokoro-fallback-telemetry-export.json`
- `focus-tiger/src/ui/LocalModelDownloadStatusBanner.js`
- `focus-tiger/src/ui/LocalPracticeDataUI.js`
- `focus-tiger/src/ui/t142ModelDownloadCompletion.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
