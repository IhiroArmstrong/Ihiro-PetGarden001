---
ledger: 刷新 Mac 真机合并验收操作手册，补齐 Kokoro-82M 与 T125–T132 真机检查项
kind: progress
status: 跟进中
updated: 2026-12-28
---

# docs/update-mac-acceptance-runbook-kokoro-t128-t132 · Mac 真机验收手册增补

状态：**跟进中**（未标已验）。基线 `origin/develop` `46e266695`。分支 `docs/update-mac-acceptance-runbook-kokoro-t128-t132`。只出本地 bundle，未 push、未开 PR、未合。不改 `ISSUE_LEDGER.md` 已有行。

## 改动

- `focus-tiger/docs/audit/fixie-bing-mac-acceptance-brief-08-09-2026-12-26.md`：原文一字未改，仅在末尾追加 `## 2026-12-28 增补：Kokoro-82M 离线神经语音与 T125–T132 真机验收清单`：
  - 合入状态核对：Kokoro `#2789`–`#2797` 已合入；桌面主进程接线、渲染层口型适配器、`neural-tts-mac-probe.js`、首包探针的 `neural-tts-bridge` / `three-breaths-bridge` 截至 `46e266695` 仍在待合入包，未合入前相关项记「未完成」，不判回归。
  - Kokoro-82M 真机项 K-01 ～ K-08：静默下载到 `~/Library/Application Support/Samatia/models/tts/`、未就绪回落 `macos-speech-helper`、校验后热切、EN `bf_emma` / JA `jf_alpha` 音质、24 kHz PCM + RMS 口型三帧、声音面板状态与 `Kokoro-82M · Apache-2.0` 署名、退出中止下载且不留 `.part` / 孤儿 worker、短命自检探针与两回合纪律。
  - T125–T132 真机项 T-01 ～ T-04：T131 飞行模式轻语、T132 `Command+Control+Shift+B` 热键 / 托盘 / 设置回显、≥ 2 小时毯子睡眠态、首包只读探针 14 项检查点与 5 张截图。
  - `#07` Worker 部署先于 `#28` 应用内反馈表单真机实测的先后依赖提醒。
  - 所有新增项均为 ⏳ 待 Mac 真机执行，不预填通过。
- 本记录（新增）。

未改 `ledgie-unified-architecture-task-queue-2026-12-26.md`、任何产品代码与 `localeSliceModules.js`。

## 验证

- 7 项仓库门禁：见出包回执。
- 未启动 Electron / Vite，未在 Mac 真机执行。
