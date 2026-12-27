---
ledger: '长期防耦合：收口 Local AI 模型名与固定体积静态硬编码'
kind: progress
status: 跟进中
updated: 2026-12-27
---

# refactor/decouple-local-ai-static-size-copy · 收口 Local AI 静态体积与模型名硬编码（2026-12-27，Asia/Shanghai）

基线：任务指定 `origin/develop` `b89b065e4577ebe1badb2b764e39d3f63e2f1bc1`。开工时本地 `origin/develop` 已前进到 `24c72a9d0`（#2753，仅含 orientation highlight 三文件，与本刀无关），本分支仍从 `b89b065e4` 拉出，与在途绿包同一基线。零冲突 bundle，未 push、未开 PR、未标已验。不改 `ISSUE_LEDGER.md`。

依据：`focus-tiger/docs/LONG_TERM_DECOUPLING_ARCHITECTURE_RULES.md` 第 1 条。

## 改动

| 文件 | 处理 |
|---|---|
| `src/core/localModelDisplayMetadata.js` | 新增渲染层可读的 L0 展示元数据（`modelId`、`filename`、`expectedBytes`、`displayCode`、默认 key）。产品 `src/` 不能 import `desktop/companion`，所以把这几项从 desktop profile 抽到这里作为唯一来源。 |
| `desktop/companion/l0ModelProfiles.js` | 展示字段改为展开 `L0_MODEL_DISPLAY_METADATA`，并继续导出 `L0_DEFAULT_MODEL_KEY`，避免 desktop 与 UI 各写一份模型名和体积。 |
| `src/core/desktopCompanionGate.js` | 去掉 `DESKTOP_COMPANION_MODEL_DISPLAY` 里写死的模型 id 映射，改为从 `localModelDisplayMetadata.js` 的 `modelId` → `displayCode` 生成。`desktopCompanionModelLabel` 默认行为不变；可选第二参数可注入其他 profile 表。 |
| `src/ui/localModelDownloadCopy.js` | 三语 idle 正文里的 `4.22 GB` 改为 `{size}`，由 `localModelDisplayMetadata.js` 的默认 profile（`gemma4-e4b`，`expectedBytes` `4_215_695_776`）经现有 `formatDownloadBytes` 填回。`resolveLocalModelDownloadCopy(locale, modelMeta)` 可注入其他模型元数据。 |
| `src/ui/ConfideFreeLocalAiTrialNotice.js` | 三语 `tryHint` 的 `4.22 GB` 同样改为 `{size}`，展示时用同一 size helper 填充。`resolveConfideFreeLocalAiTrialView` 增加可选 `modelMeta`，默认仍是首包 Gemma 文案。 |
| `src/ui/localModelStaticCopyDecouple.test.js` | 新增定向单测：默认文案与标签保持 `4.22 GB` / `Model4E4` / `Model317`；注入 14B / 32B / 120B 元数据后文案与门禁标签跟随变化；三处源文件不再含 `4.22 GB` 或静态模型 id；desktop profile 与渲染层元数据保持一致。 |

## 行为

- 首包默认 Gemma 对外展示不变：下载横幅 idle 正文与免费试用提示仍显示 `4.22 GB`；Confide 状态条仍显示 `Model4E4` / `Model317`。
- 不新增存储键，不改冻结的 `locales/{en,zh,ja}.json`，不改 `localeSliceModules.js`。
- 未改 `LocalModelDownloadStatusBanner.js` 里下载进度缺省 `totalBytes` 的 `4_215_695_776`（不在本刀点名的 3 处内）。

## 边界

未碰 `localStateKeys.js`、`localBackupStorageRegistry.js`、`main.js`、`src/core/confide/`、`HelpCenterUI.js`、`ISSUE_LEDGER.md`、`localeSliceModules.js`、`focus-tiger/cloud/`、`marketing-site/`。
