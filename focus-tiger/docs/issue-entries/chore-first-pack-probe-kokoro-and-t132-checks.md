---
ledger: 首包 Electron 验收探针补齐 Kokoro-82M 与 T132 三息热键只读检查点
kind: progress
status: 跟进中
updated: 2026-12-28
---

# chore/first-pack-probe-kokoro-and-t132-checks · 首包验收探针补齐 Kokoro-82M 与三息热键只读检查点

状态：**跟进中**（未标已验）。基线 `origin/develop` `46e266695ccb9aee591ae87dd58a820a95220c18`。分支 `chore/first-pack-probe-kokoro-and-t132-checks`。只出本地 bundle，未 push、未开 PR、未合。不改 ISSUE_LEDGER.md 已有行。

## 目的

Testie 留给 Mac Electron 真机验收的两项桌面桥能力（Kokoro-82M 神经语音状态桥、T132 Three Breaths 全局热键桥）此前不在 `first-pack-electron-acceptance-probe.js` 的检查点里。本刀补入两项纯只读检查点，方便 Mac 一回合验收直接看到结果。

## 改动（仅 3 个文件）

- `focus-tiger/desktop/scripts/first-pack-electron-acceptance-probe.js`
  - 新增检查点 `neural-tts-bridge`：只读调用 `window.desktopShell.systemTts.getNeuralTtsStatus()`（回退 `window.desktopShell.getNeuralTtsStatus()`，与 `preload.js` 实际暴露一致），5 秒上限。导出纯校验函数 `evaluateNeuralTtsBridgeReading`：`state` 必须是 `ready` / `preparing` / `offline`，`engine` 规范化后为 `Kokoro-82M`，`license` 规范化后为 `Apache-2.0`（均忽略大小写与首尾空白）；桥缺失、抛错、返回 `null`、非法状态、泄露本机路径或错误堆栈、出现 `state`/`engine`/`license` 之外字段均判 fail。
  - 新增检查点 `three-breaths-bridge`：只读调用 `window.desktopShell.getThreeBreathsHotkey()`（通道 `desktop:three-breaths-hotkey-get`），不调用 set / trigger / yield。导出纯校验函数 `evaluateThreeBreathsBridgeReading`：返回须为 `{ accelerator: string, registered: boolean, available: boolean }`；结构合法且已注册为 pass；结构合法但未注册或不可用为 warn；桥缺失、抛错、结构非法、已注册却无快捷键、泄露路径或堆栈为 fail。
  - 检查点总数 12 → 14（仍 ≤ 15）；计划截图仍为 5 张（4–6 预算内），两项新检查点不截图。
  - `--dry-run` 行为不变：不启 Electron / Vite，两项新检查点以 `planned` 出现在清单中；不点击任何下载或支付控件。
- `focus-tiger/desktop/scripts/first-pack-electron-acceptance-probe.test.js`：清单上限断言由 ≤ 12 调整为任务规定的 ≤ 15，并新增两项检查点存在、总数 14、截图仍 5 张的断言；新增两个校验函数的合法 / 非法分支单测；`--dry-run` summary 中两项检查点结构完整。
- 本记录。

## 已知前提

- `origin/develop` `46e266695` 上 `desktop/main.js` 尚未把 `getNeuralTtsStatus` 传给 `attachSystemTtsIpc`（该接线在队列包 `feat/kokoro-neural-tts-main-wiring` 中），此时 `desktop:system-tts-neural-status` 返回 `null`，`neural-tts-bridge` 会记为 fail（`status-null`）。需在主进程接线合入后再以 Mac 真机结果为准。

## 未做

- 未改 `desktop/main.js`、`desktop/preload.js`、`desktop/package.json`、`src/ui/*`、locale 文件与 ISSUE_LEDGER。
- 未在 Mac 真机运行。本记录不等于人工已验。
