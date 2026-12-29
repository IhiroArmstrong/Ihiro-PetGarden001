---
ledger: "#32-K2f + T150-K1h Quiet Moments 与 Apple Focus 本机持久化键登记与持久适配器"
kind: progress
status: 跟进中
updated: 2026-12-29
---

# #32-K2f + T150-K1h 持久化键登记与持久适配器（2026-12-29，Asia/Shanghai）

分支 `feat/quiet-moments-and-apple-focus-persistence`，基线 `origin/develop` @ `5882ab184a2f82add103419f0c0fdedd531f1df6`。未 push、未开 PR、未合入、未标已验。不改 `ISSUE_LEDGER.md`。

## 存储键与备份

- 新键 `focus-tiger.quiet-moments.v1`（#32 Your Quiet Moments）与 `focus-tiger.apple-focus.v1`（T150 Apple Focus）登记到 `localStateKeys.js`（重置白名单 + 常量 `QUIET_MOMENTS_STORAGE_KEY` / `APPLE_FOCUS_STORAGE_KEY`）、`localStateKeys.test.js`。
- 两键加入 `localBackupStorageRegistry.js` 的 `PRACTICE_BACKUP_EXPORT_KEYS`：进入用户主动导出的本机备份文件，可恢复；一键重置会清除。云端快照白名单不变，不上传这两键。`docs/local-backup-storage-registry.md` 导出计数 39 → 41。
- 备份格式仍为 v12。`practiceBackupSnapshot.js` 对两键做对象校验、导出/恢复时净化；恢复缺少这两键的旧 v12 备份时保留当前设备上的设置（与 reflection-moments 的旧备份处理一致）。`practiceBackupLocalIo.js` 在原子导入时同样跳过这两键。
- 相应更新了锁定导出键数量或模拟旧备份的测试：`focusCoinsAward.test.js`、`focusCoinsRedeem.test.js`（39 → 41）、`backupRegistryImprintBeside.test.js`、`practiceBackupOverwriteAndMalformedGuard.test.js`（补非空样本）、`reflectionCompanionPersistentAdapter.test.js`（旧备份样本同时去掉两个新键）。

## 持久适配器

- `src/core/quietMomentsPersistentAdapter.js`：`createPersistentQuietMomentsAdapter({ storage })`，接口 `read() / write(state) / clear()`，与 `createMemoryQuietMomentsStorage()` 一致，传给 `createQuietMomentsStore(adapter)`。另导出 `createSafeOffQuietMomentsState()`、`sanitizeQuietMomentsPersistentState()`、`sanitizeQuietMomentsBackupValue()`。
- `src/core/focusCompanionPersistentAdapter.js`：`createPersistentFocusCompanionAdapter({ storage })`，接口同上，与 `createMemoryFocusCompanionAdapter()` 一致，传给 `createFocusCompanionStore({ adapter })`。另导出 `createSafeOffFocusCompanionState()`、`sanitizeFocusCompanionPersistentState()`、`sanitizeFocusCompanionBackupValue()`。
- 两个文件放在 `src/core/` 下，因为 `quietMoments/` 与 `focusCompanion/` 目录的既有隐私单测禁止目录内出现 `localStorage` 与存储键。
- 温和回落：没有数据、JSON 损坏、结构非法（非对象、版本不符）、存储不可用或抛错时，`read()` 返回安全默认关闭态，不抛错。`write()` / `clear()` 捕获 QuotaExceeded 等错误并返回 `false`，不抛底层错误；非法写入返回 `false` 且不改动已存数据。
- 安全默认关闭态：Quiet Moments 为目录默认值加总开关 `enabled: false`；Apple Focus 为默认状态加 `enabled: false`，与设置卡默认关闭一致。已存的 Apple Focus 记录若 `enabled` 不是布尔值，也按关闭读取（核心规范化会把缺失的开关当作开启）。
- 默认存储在安全检测后使用 `globalThis.localStorage`，可注入 `storage` 便于单测。

## 边界

- 未接入 Preferences、运行时或 `main.js`；未改 `OnboardingHintsUI.js`、`preferencesQuietNudgeAndMacFocusMount.js`、`desktop/*`、冻结主 JSON、`localeSliceModules.js`。
- 后续接线：Preferences 挂载把内存适配器换成这两个持久适配器即可。

## 验证

见交付回报（双 Node 定向单测、备份覆盖审计、架构门禁、默认 `check:bundle-prepush`、`bundle:pack` 含 `test:smoke`、隔离 `bundle:verify`）。
