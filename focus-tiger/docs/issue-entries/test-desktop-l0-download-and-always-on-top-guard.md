---
ledger: 审计补测 · 桌面本机模型下载校验与窗口置顶策略
kind: progress
status: 跟进中
updated: 2026-12-22
---

分支 `test/desktop-l0-download-and-always-on-top-guard`（Fixie，零 Chromium、纯离线 mock fetch）。

## 审计范围
- `desktop/companion/l0ModelDir.js`
- `desktop/companion/l0GgufSha256.js`
- `desktop/companion/l0Download.js`
- `desktop/alwaysOnTop/alwaysOnTopPolicy.js`

## 发现与修复（1 个 P2）
`l0Download.js` `ensureGgufDownloaded`：已缓存且「大小完整」的 GGUF 若 SHA-256 不匹配（磁盘损坏 / 同尺寸错误文件），原先直接抛 `model_sha256_mismatch` 且保留坏文件；`l0Child.js` 调用方不清理，导致之后每次启动都同样失败、无法自愈。
最小修复：仅在 `model_sha256_mismatch` 时删除坏的 dest 与残留 `.part`，然后走正常下载流程重新拉取并校验；`expected_missing` 等配置错误仍原样抛出且不动缓存。

其他观察（非 bug，不改）：空白 `FT_COMPANION_L1_MODEL_DIR` 会遮蔽 `FT_COMPANION_L0_MODEL_DIR`（仅开发配置场景）；`l0ModelDir` / `l0GgufSha256` / `alwaysOnTopPolicy` 逻辑稳健。

## 新增单测
- `desktop/companion/l0DownloadAndVerifyEdge.test.js`：模型目录解析、跨 8 MiB 缓冲边界哈希、非法期望哈希、meta 损坏、无 URL、缓存命中、缓存损坏自愈回归、不完整 dest 恢复、416 完整/不完整 .part、镜像长度不匹配跳过、5xx 重试退避与镜像切换、空 body、短 body 续传、进度回调。
- `desktop/alwaysOnTop/alwaysOnTopPolicyEdge.test.js`：严格布尔归一化、默认值拷贝、损坏/非对象 JSON、目录占位、嵌套目录创建、开关往返。

未改 `ISSUE_LEDGER.md` / `TEST_TRACKER.md` / `main.js`。未标已验。
