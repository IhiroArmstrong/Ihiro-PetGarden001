---
ledger: 59 张瓷器清供纯核心目录与三语元数据
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/porcelain-collection-catalog-59

分支 `feat/porcelain-collection-catalog-59`，基线 `origin/develop` @ `dc14170fc`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

`#2741`（`d37c0e1d7`）已把 59 张已批准瓷器透明底 PNG 入库 `focus-tiger/public/ui/collection-objects/`，但尚未建立目录与三语元数据。本支只做纯核心目录底座，供后续 `#26` 合入后再单独接线进 Yin's Collections。

## 本支改动（仅新增 4 个文件）

- `focus-tiger/src/core/porcelainCollectionCatalog.js`：收录全部 59 张瓷器，按釉色分为 10 个系列。每件含稳定 id（`porcelain.<series>.<日期-编号>`）、系列、文件名、`/ui/collection-objects/<filename>` 路径、三语名称/描述键，以及原色展示提示（`originalColor: true`、`filter: 'none'`，不加暗化或去色滤镜）。
- 导出 `PORCELAIN_COLLECTION_OBJECTS`、`PORCELAIN_COLLECTION_SERIES`、`listPorcelainCollectionObjects`、`getPorcelainCollectionObjectById`、`listPorcelainCollectionObjectsBySeries`、`listPorcelainCollectionSeries`。目录与系列均冻结，查询返回浅拷贝。
- 不新增存储键，不改旧 25 张清供、`focusCoinsLedger.js` 既有兑换逻辑、`FocusCoinsPanelUI.js`、`main.js` 或基础 locale JSON。
- `focus-tiger/src/locales/slices/porcelain-collection-catalog.json`：EN / ZH / JA 三语，覆盖 10 个系列的标题与短简介，以及 59 件器物的名称与短描述。系列简介使用 Keepsake / 同行珍藏 / 記念の品 口径；英文不含宗教词。
- `focus-tiger/src/core/porcelainCollectionCatalog.test.js`：校验总数 59、文件名与 id 唯一、磁盘文件存在且与原 25 张之外的新图完全一致、路径前缀、原色展示、与 Focus Coins 既有 id 及旧 25 张文件名无冲突、系列计数、查询函数返回拷贝、三语字段非空且无禁用词。

## 分组概览

| 系列 | 件数 |
| --- | --- |
| 青花 blue-white | 5 |
| 青花釉里红 blue-white-underglaze-red | 4 |
| 青瓷 celadon | 21 |
| 钧窑窑变 jun-kiln-flambe | 2 |
| 郎窑红 langyao-red | 3 |
| 青白瓷 qingbai | 1 |
| 红釉 red-glaze | 4 |
| 剔犀 tixi-carved | 10 |
| 白瓷 white-porcelain | 4 |
| 五彩 wucai-polychrome | 5 |
| 合计 | 59 |

## 验证

- Node v24.24.0 与 v20.20.2：`porcelainCollectionCatalog.test.js` 7/7。
- 相关守卫与仓库门禁、`bundle:pack` / `test:smoke` / 隔离 `bundle:verify` 结果见出包回执。
