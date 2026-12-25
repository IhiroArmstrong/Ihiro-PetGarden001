---
ledger: 首包 Mac Electron 真机验收前置探针脚本
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/first-pack-electron-acceptance-probe · 首包 Mac Electron 验收探针

状态：**跟进中**（未标已验）。基线 `origin/develop` `433bea6f143a0f7b670590a6708017fad9d8dca5`。分支 `feat/first-pack-electron-acceptance-probe`。只出本地 bundle，未 push、未开 PR、未合。不改 ISSUE_LEDGER.md 已有行。

## 目的

为 Armstrong 的 Mac 一回合短命真机验收准备自包含脚本，避免在 Mac 上边试边改或留下 Electron / Vite 僵尸进程。

## 改动（仅新增 3 个文件）

- `focus-tiger/desktop/scripts/first-pack-electron-acceptance-probe.js`
  - `--dry-run`：Linux / macOS 均可运行，不启动 Electron / Vite；校验参数，建输出目录（默认 `/tmp/samatia-first-pack-acceptance/`，可用 `--out-dir` 覆盖），写 `summary.json`，打印 4 行回执。
  - 真机模式仅 macOS：未给 `--url` 时在独立端口（默认 5199）启动 Vite，用 Playwright `_electron.launch` 启动 `desktop/main.js`（`--dev`，临时 user-data 目录），逐项采集检查点并截图；非 macOS 且未加 `--dry-run` 时写 `mode: "skipped-non-macos"` 并正常退出。
  - 硬超时上限 `MAX_TIMEOUT_MS = 180000`：更大的 `--timeout-ms` 被夹到 180000，非法值以退出码 2 拒绝；看门狗定时器与 `SIGINT` / `SIGTERM` 处理都会走同一清理路径。
  - 清理只针对本脚本登记的子进程：先 `app.close()`，再对自有子进程 SIGTERM，短暂宽限后 SIGKILL；不使用宽泛的 `pkill`。
  - 12 个检查点：窗口尺寸、无框开场舞台（无溢出、0 console/page error）、托盘 / desktopShell 桥、全局热键（`Control+Shift+Y` 与默认坐禅热键）、System TTS 可用性（不阻塞，5 秒上限）、取向选择、60 秒起手式入口、坐禅、Rise 与旅程条间距、Reflection 面板、Thought Drop 下载状态横幅与免费试用入口可见性、待机 CPU / RSS（`ps -o %cpu=,rss=`）。
  - 5 张计划截图：开场舞台、取向卡、坐禅、Reflection、Thought Drop。
  - 下载守卫：探针从不点击 `local-model-download-start` / `resume` / `retry` / `confide-free-local-ai-trial-opt-in`，并记录模型文件请求与暂停按钮状态，写入 `silentDownloadGuard.silentDownloadTriggered`。
- `focus-tiger/desktop/scripts/first-pack-electron-acceptance-probe.test.js`：参数解析与超时夹取、清单上限、`--dry-run` CLI 端到端、非 macOS 真机模式、清理登记（抛错后 finally 仍执行、已退出 PID、只杀自有子进程）、summary 结构与错误计数。
- 本记录。

## 验证

- 新增单测 Node 24 与 Node 20 均 13/13 通过，0 skip。
- `--dry-run` 在 Linux 上退出码 0，`summary.json` 结构完整，回执 4 行。
- 真机模式尚未在 Mac 上运行；托盘菜单项本身无法从主进程外部直接枚举，托盘检查点以 desktopShell 桥存在为准。

## 未做

- 未改 `desktop/main.js`、`package.json`、产品 UI、locale 文件与 ISSUE_LEDGER。
- 未做 Mac 真机验收。本记录不等于人工已验。
