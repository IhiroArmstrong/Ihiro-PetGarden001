---
ledger: 首包 · 阿寅离线神经 TTS Slice 2a：模型下载存储与第三方许可署名
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/yin-tts-model-downloader-and-licenses（2026-12-27，Asia/Shanghai）

分支 `feat/yin-tts-model-downloader-and-licenses`，基线 `origin/develop` `d37c0e1d7`。阿寅离线神经 TTS Slice 2a：独立的首次静默下载存储层，以及 Kokoro-82M / Koniwa / SIWIS 商用署名。未 push、未开 PR、未标已验。

## 改动

- `focus-tiger/desktop/systemTts/neuralTtsModelStore.js`：只依赖 Node 内置模块，不引用在途的 `neuralTtsConfig.js` / `ttsProvider.js`。解析 `Application Support/Samatia/models/tts/`；校验 manifest 结构并拒绝越出模型目录的 `relativePath`；下载写入 `.part`，支持 `206` 续传，`200` / `416` 时从 0 重下；SHA256 一致后 rename；不一致则删除 `.part` 并保留已有最终文件。磁盘不足、权限、网络失败都返回受控状态（`disk_full` / `storage_unavailable` / `network_unavailable` / `checksum_mismatch`），不抛未捕获异常。全部必需资产校验通过后原子写入 `manifest.json`。`getModelReadiness()` 返回就绪结构。
- `focus-tiger/desktop/systemTts/neuralTtsModelStore.test.js`：目录解析、缺失未就绪、完整下载、校验失败、续传与重启、重试、磁盘不足、路径穿越。
- `focus-tiger/docs/THIRD_PARTY_NEURAL_TTS_LICENSES.md`：Kokoro-82M v1.0（Apache 2.0）、Koniwa `tnc`（CC BY 3.0）、SIWIS（CC BY 4.0）署名，并写明零 GPL。

## 未改动

`ttsProvider.js`、`neuralTtsConfig.js`、`yinLipSync*`、`kokoroPhonemizer*`、locale 切片、`en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`、`package.json`、`package-lock.json`。本切片不接入下载调度，也不改播放路径。

## 验证

`desktop/systemTts/*.test.js` 在 Node 24 与 Node 20 定向运行。未做 Mac 真机下载验收。
