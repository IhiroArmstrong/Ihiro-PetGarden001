---
ledger: Quiet Room 案头静物已摆放槽位与隐藏状态跨刷新持久化
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/quiet-room-desk-ornaments-persist-slots

分支 `feat/quiet-room-desk-ornaments-persist-slots`，基线 `origin/develop` @ `3b0bf4154`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

T130 案头静物核心此前只有注入式内存适配器；首页覆层 `createQuietRoomDeskOrnamentsStore({ ownedArtifactIds })` 未注入适配器，刷新后已摆放的 1–3 件珍藏与隐藏开关都会丢失。本刀禁止改 `quietRoomDeskOrnamentsBootstrap.js` / `QuietRoomDeskOrnamentsUI.js`，因此在核心 store 默认接上本机存储。

## 本支改动

- `focus-tiger/src/core/localStateKeys.js`：重置白名单新增 `focus-tiger.quiet-room-desk-ornaments.v1`。
- `focus-tiger/src/core/practiceBackup/localBackupStorageRegistry.js`：该键归入 `LOCAL_BACKUP_RESET_ONLY_KEYS`（本机展示偏好，不进练习备份导出），满足 `audit:local-backup-coverage`。
- `focus-tiger/src/core/quietRoomDeskOrnaments.js`：
  - 导出 `QUIET_ROOM_DESK_ORNAMENTS_STORAGE_KEY` 与 `createStorageDeskOrnamentsAdapter(storage, storageKey)`。
  - `createQuietRoomDeskOrnamentsStore` 新增可选 `storage` / `storageKey`。优先级：显式 `adapter`（旧注入方式不变）→ `storage: null`（纯内存）→ 显式 `storage` → 默认安全读取 `globalThis.localStorage`（getter 抛错或 Node 无存储时回落内存）。
  - 存储格式 `{ v: 1, visible, hidden, slots }`；读取兼容只含 `hidden` 的旧格式。
  - 容错：损坏 JSON、非对象、类型错误回落默认态；越界槽位、未知 / 非字符串 id、重复 id 经 `normalizeDeskOrnamentsState` 丢弃；加载时若注入了 `ownedArtifactIds`，不再拥有的器物只在内存中清空（不回写存储）；`getItem` / `setItem` 抛错（隐私模式、配额满）静默降级为内存态，不抛异常。
  - 新增 `setHidden(boolean)` / `toggleHidden()` 别名（`hidden` 为 `visible` 的反义），原 `setVisible` / `toggleVisible` 不变。
  - `setSlotArtifact`、`clearSlot`、`clearAllSlots`、显隐切换均经原 `commit` → `persist` 写入。
- 新增 `focus-tiger/src/core/quietRoomDeskOrnamentsPersist.test.js`：键登记、写入→重载恢复、默认 localStorage 与 storageKey、hidden-only 旧格式、损坏 / 非对象载荷、越界 / 未知 / 重复、拥有列表过滤、存储不可用、getter / getItem / setItem 抛错、显式 adapter 与 `storage: null` 隔离。
- `focus-tiger/src/core/localStateKeys.test.js`：把新键的模块导出加入 `MODULE_LOCAL_STORAGE_KEYS` 对照表（白名单无孤儿键契约）。
- `focus-tiger/src/core/quietRoomDeskOrnaments.test.js`、`focus-tiger/src/ui/QuietRoomDeskOrnamentsUI.test.js`：原「核心 / 覆层绝不触碰 localStorage」两条阶段性守卫（T130 当时明确「持久化留待后续」）改为新契约：`storage: null` 仍不触碰 localStorage；覆层默认经 localStorage 跨重载恢复隐藏开关。断言数未减少。

## 未做 / 边界

- 未改 `quietRoomDeskOrnamentsBootstrap.js`、`QuietRoomDeskOrnamentsUI.js`、`desktop/*`、`src/locales/*`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
- `docs/SHARED_RESOURCES.md` 未强制要求登记（`docs:check` 通过），且未在本刀修改。
- 未做浏览器截图复核。
