# fix-local-ai-model-download-resilience-and-gentle-errors

- 分支：fix/local-ai-model-download-resilience-and-gentle-errors
- 基线：origin/develop 839f6e0d8
- 类型：桌面端本机 Local AI（Gemma-4-E4B，约 4.22 GB）模型下载 / 校验 / 断点续传 / 错误上报链路审计 + 最小加固 + 防回归单测
- 状态：待人工验收（未标已验）

## 审计范围

| 模块 | 结论 |
| --- | --- |
| desktop/companion/l0Download.js | 发现 1 处真实重试死循环隐患（见修复 1）：带 meta 的超长 `.part` 遇 HTTP 416 后每次重试、每次重启都再次 416；源端多吐字节时超长 `.part` 同样会在后续 Range 续传时落入 416。其余路径稳健：SHA-256 不符会丢弃 `.part` / 损坏缓存；`source_no_range` 会丢弃陈旧 `.part` 并从 0 重启一次；中途断流保留 `.part` 供 Range 续传；目录 / 符号链接占位已清理。 |
| desktop/companion/l0DiskSpace.js | 下载前空间预检正常：不足时抛 `L0DiskSpaceError`（`INSUFFICIENT_DISK_SPACE`），不泄漏 ENOSPC。 |
| desktop/companion/l0DownloadController.js | 快照只输出受控状态与受控错误码，不透传原始 message / 路径 / 堆栈；失败后进入 `error` / `insufficient_space` 且 `canRetry: true`，不会卡在 `downloading`。发现 1 处分类不够温和（见修复 2）：中途断流的 `read ECONNRESET`、`terminated`、超时被归为笼统的 `DOWNLOAD_FAILED`。 |
| desktop/companion/l1Ipc.js（只读） | 下载状态 IPC 直接返回控制器快照，形状未变。 |
| src/ui/LocalModelDownloadStatusBanner.js / settingsLocalModelDownloadBanner.js（只读） | 按 `state` 取固定三语文案，不展示 `code` 原文；状态集合与快照字段保持 100% 兼容。 |

## 修复明细

1. 超长 `.part` 死循环：HTTP 416 且 `.part` 大于已知模型大小（meta / HEAD / expectedBytes）时，丢弃该 `.part` 与 meta，同一轮后续重试从 0 开始并完成下载。较短的 `.part` 遇 416 仍按既有契约保留（既有单测「HTTP 416 with an incomplete .part … keeps the .part」不变）。下载结束时若 `.part` 字节数超过期望大小，同样丢弃超长 `.part`，避免下次续传再次 416。未改动「observation: oversized .part … mirror_length_mismatch and keeps the partial」所覆盖的无 meta 场景。
2. 网络错误归类：`sanitizeDownloadErrorCode` 新增对 `ECONNRESET` / `ETIMEDOUT` / `ENOTFOUND` / `EAI_AGAIN` / `ECONNREFUSED` / `UND_ERR_*`、`socket hang up`、`terminated`、`AbortError` / `TimeoutError` 及其 cause 的识别，统一返回既有受控码 `DOWNLOAD_NETWORK_ERROR`。未新增状态或错误码，暂停错误仍优先判为 `DOWNLOAD_PAUSED`，磁盘错误仍优先判为 `INSUFFICIENT_DISK_SPACE`。

## 已稳健、仅以单测锁定的路径

- 下载前空间不足：不发起网络请求，`insufficient_space` + `INSUFFICIENT_DISK_SPACE`，可重试。
- 写入中途 ENOSPC：转为 `insufficient_space` + `INSUFFICIENT_DISK_SPACE`，快照无原始 ENOSPC / 路径 / 堆栈；释放空间后重试到 `ready`。
- 离线 / DNS 失败 / 超时 / HTTP 500 / 502 / 503 / 504：`error` + `DOWNLOAD_NETWORK_ERROR`，可重试。
- 中途 ECONNRESET / ETIMEDOUT / terminated / socket hang up：保留可续传 `.part`，重试以 Range 续传并到 `ready`。
- SHA-256 不符：丢弃 `.part`，`MODEL_VERIFY_FAILED`，重试到 `ready` 且文件校验一致。
- 完整大小但损坏的 `.part` 遇 416：SHA-256 校验失败后丢弃，不落成 dest。

## 新增单测

- desktop/companion/modelDownloadResilience.test.js（20）

全部离线：fetch 为本地 mock，ENOSPC 通过包装 `fs.createWriteStream` 注入，临时目录位于系统 tmp 并于 afterEach 清理。`desktop/companion/*.test.js`、guidedMeditation 下载测试与三个下载横幅测试在 Node 24 与 Node 20 均为 822/822 通过，0 skip。未运行 Playwright。

## 边界

- 仅改 `desktop/companion/l0Download.js`、`desktop/companion/l0DownloadController.js`，新增上述单测与本记录单。
- 未触碰 `desktop/main.js`、`desktop/preload.js`、`desktop/package.json`、`l2Persona.js`、`l2Sanitize.js`、`src/`、locale 文件与 `ISSUE_LEDGER.md`。
