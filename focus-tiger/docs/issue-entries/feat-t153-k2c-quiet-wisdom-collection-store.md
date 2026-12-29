---
ledger: T153-K2c Quiet Wisdom Cards：本地收藏库核心
---

# feat/t153-k2c-quiet-wisdom-collection-store · T153-K2c

分支 `feat/t153-k2c-quiet-wisdom-collection-store`，基线 `origin/develop` `5802dffb3645b62e308c42aa5e6b2b55e8598464`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动
- `src/core/quietWisdomCards/quietWisdomCollectionStore.js`：纯本地私密收藏库，记录为 `{ id, text, createdAt, aspect: '4:5' | '16:10' }`。
  - `createQuietWisdomCollectionStore({ storage })` 接收可注入适配器，默认独立内存存储。`createQuietWisdomCollectionStorageAdapter(storage, storageKey)` 可包装后续接线提供的已登记存储。
  - `save` 与 `update` 仅在 `confirmed === true` 或 `userConfirmed === true` 时写入；兼容弹窗快照 `aspectRatio`，不保存 canvas 等额外字段。
  - `list` 按创建时间倒序，时间相同保持稳定次序；`remove` 删除单条，`clear` 清空。损坏数据安全回落。
  - 写入、读取和导出均复用 `isInnerMirrorCrisis`；抛错或非布尔返回值一律排除。
  - `exportQuietWisdomCollection` / `listQuietWisdomCollectionForExport` 返回冻结副本，供 T147 作品集和 T155 反思收藏复用。
- 附同目录单元测试。

## 边界
纯新增文件。不登记或写入持久化存储键，不改渲染器、弹窗、`localStateKeys*`、`localBackupStorageRegistry.js`、冻结主语言 JSON 和 `localeSliceModules.js`。真实存储键登记与产品入口接线留给后续任务。
