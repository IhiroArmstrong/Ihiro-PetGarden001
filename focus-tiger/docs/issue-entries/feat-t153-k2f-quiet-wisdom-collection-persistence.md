---
ledger: "T153-K2f Quiet Wisdom 珍藏集持久化存储键注册与 localStorage 持久化接线"
kind: progress
status: 跟进中
updated: 2026-12-30
---

# T153-K2f Quiet Wisdom 珍藏集持久化（2026-12-30，Asia/Shanghai）

分支 `feat/t153-k2f-quiet-wisdom-collection-persistence`，基线 `origin/develop` @ `2d4fe8ff221090d62c33c3b7b3b43e2b3f81d529`。未 push、未开 PR、未合入、未标已验。不改 `ISSUE_LEDGER.md`。

## 原始需求

#2933 已把 Quiet Wisdom 珍藏集接入作品集与卡片弹窗，但共享收藏仍只在当前会话内存中，刷新后已收藏卡片丢失。本刀登记持久化存储键并接入 localStorage。

## 存储键与备份

- 新键 `focus-tiger.quiet-wisdom-collection.v1` 登记到 `localStateKeys.js`（重置白名单 + 常量 `QUIET_WISDOM_COLLECTION_STORAGE_KEY`）与 `localStateKeys.test.js`，一键重置会清除。
- 该键加入 `localBackupStorageRegistry.js` 的 `PRACTICE_BACKUP_EXPORT_KEYS`：进入用户主动导出的本机备份文件，可恢复；云端快照白名单不变。`docs/local-backup-storage-registry.md` 导出计数 41 → 42。
- 备份格式仍为 v12。`practiceBackupSnapshot.js` 允许数组形态并在导出/恢复时只保留结构有效的已保存卡片；恢复缺少该键的旧 v12 备份（含更早缺少 Quiet Moments / Apple Focus 等键的旧文件）时保留当前本机收藏。`practiceBackupLocalIo.js` 原子导入同样跳过该键。
- 同步更新锁定导出键数量或模拟旧备份的测试：`focusCoinsAward.test.js`、`focusCoinsRedeem.test.js`（41 → 42）、`backupRegistryImprintBeside.test.js`、`practiceBackupOverwriteAndMalformedGuard.test.js`、`reflectionCompanionPersistentAdapter.test.js`、`quietFocusPersistenceBackup.test.js`。

## 持久适配器与接线

- 新增 `src/core/quietWisdomCollectionPersistentAdapter.js`：`createPersistentQuietWisdomCollectionAdapter({ storage })`，接口与收藏库的 keyless 适配器一致（`read()` / `write(value)`），可注入 `storage`。放在 `src/core/` 下，因为 `quietWisdomCards/` 目录守卫禁止出现 `localStorage` 与已登记存储键字面量。
- `quietWisdomCollectionSession.js` 的共享收藏改为使用该持久适配器，卡片弹窗、收藏面板与作品集共用同一份持久收藏。
- 容错：坏 JSON、非数组结构读回空集合；数组中的异常行丢弃、重复 id 去重、明确未确认的行不读回。存储抛错（SecurityError / QuotaExceeded）时不抛异常，`write()` 返回 `false`。默认浏览器存储完全不存在时，本次会话退回内存保存。
- 新增 `src/core/quietWisdomCollectionPersistentAdapter.test.js`：写入 → 重新初始化读回 → 坏数据容错 → 不可用存储降级 → 一键重置清空 → 本机备份导出/恢复与旧备份兼容。

## 边界

- 未改 `quietWisdomCollectionStore.js`、`main.js`、`desktop/*`、冻结主 JSON、`localeSliceModules.js`。
- 收藏面板中「仅保存在当前会话」的说明文案未在本刀修改，后续如需改为「只保存在这台设备上」另行安排。合入后仍需反向核对，未进行人工验收。
