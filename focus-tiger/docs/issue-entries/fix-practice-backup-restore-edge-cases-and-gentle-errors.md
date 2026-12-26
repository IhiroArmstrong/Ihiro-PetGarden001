---
ledger: 练习备份恢复边界加固 · 温和受控错误码 + 云端恢复原子回滚（首包默认开启端到端加密云备份）
kind: progress
status: 待合入
updated: 2026-12-26
---

# 练习备份恢复边界加固（2026-12-26，Asia/Shanghai）

分支 `fix/practice-backup-restore-edge-cases-and-gentle-errors`，基线 `origin/develop` @ `dd0460f4f`。只改 `focus-tiger/src/core/practiceBackup/**` 并新增本记录；不改 `src/ui/**`、`main.js`、`index.html`、语言文件、`localeSliceModules.js`、`ISSUE_LEDGER.md`。未触碰 `practiceBackupCloudEnabled.js`（在架 `feat-enable-first-pack-cloud-backup-gate` 已占用）与 `localBackupStorageRegistry.js`。纯代码 + 定向单测，零 Playwright。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 改动文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/core/practiceBackup/practiceBackupGentleErrors.js` | 新增 | 把云端 / 网络 / 存储抛错映射为受控 snake_case 产品错误码 |
| `focus-tiger/src/core/practiceBackup/practiceBackupSync.js` | 修改 | 上传 / 启动恢复 / 拉取合并 / 删除的 catch 不再回传 `err.message`；云端恢复写入改为原子（失败回滚）；不支持的信封版本显式返回 `unsupported_version` |
| `focus-tiger/src/core/practiceBackup/practiceBackupLocalIo.js` | 修改 | 本地原子导入失败的 `reason` 改为受控存储错误码 |
| `focus-tiger/src/core/practiceBackup/practiceBackupEdgeCases.test.js` | 新增 | 54 条边界防回归单测 |
| `focus-tiger/docs/issue-entries/fix-practice-backup-restore-edge-cases-and-gentle-errors.md` | 新增 | 本记录 |

## 审计发现

1. **原始技术错误外泄到 `reason` / `lastUploadError`**：`flushPracticeBackupUpload`、`maybeRestorePracticeBackupOnBoot`、`pullAndMergePracticeBackup`、`disablePracticeBackupAndDeleteCloud` 的 catch 直接返回 `err.message`。`postCloudJson` 在非 2xx 且无 `detail` 时抛 `HTTP <status>`（如 `HTTP 502`），离线时抛 `TypeError: Failed to fetch`，超时抛 `AbortError` / `timeout`。UI 侧 `emailJourneyStatusKeyForError` 目前把未知 reason 归到网络文案，所以界面暂未直接显示原文；但 `lastUploadError` 会持久化原始字符串，任何后续读取方都可能把它展示出来。
2. **云端恢复非原子**：`writePracticeBackupCloudStoresRaw` 对每个 key 的写入失败逐个 `catch { // ignore quota }`，中途 `QuotaExceededError` 会留下半恢复状态，而 `pullAndMergePracticeBackup` / `maybeRestorePracticeBackupOnBoot` 仍返回 `ok: true`。
3. **本地导入失败回传原始 message**：`importPracticeSnapshotAtomic` 失败时 `reason` 为 `err.message`（如 `quota`、companion 写入的原始错误）。回滚本身已有（既有测试覆盖），UI 也统一显示 `LOCAL_DATA_IMPORT_ERR_WRITE`。
4. **不支持的信封版本被静默当作「没有快照」**：云端返回 `v: 3` 等未来版本信封时，`isPracticeBackupEnvelopeV2` 不识别，随后按明文快照读取失败，`pullAndMergePracticeBackup` 返回 `{ ok: true, skipped: true, reason: 'no_snapshot' }`，用户会误以为云端没有备份。
5. 已有保护确认有效：解密失败统一返回 `wrong_passphrase`（不抛 `OperationError`）；信封结构校验返回受控 reason；快照解析剥离 `__proto__` / `constructor` / `prototype`；本地导入在写入前完成校验，写入失败两段式回滚。

## 加固内容

- 新增受控错误码：`network`、`timeout`、`cloud_unavailable`（5xx / 429）、`cloud_rejected`（其他 4xx）、`storage_full`（QuotaExceeded）、`storage_unavailable`（SecurityError）；已有受控码（`wrong_passphrase`、`locked`、`practice_backup_disabled`、`missing:<key>` 等）保持不变，返回结构 `{ ok, reason, skipped? }` 不变，UI 调用方完全兼容。
- 云端恢复（启动恢复与拉取合并）通过写入日志视图记录每个被触碰 key 的恢复前原值；任一 `setItem` / `removeItem` 失败（即使被底层逐 key 吞掉）都会在结束后按两段式回滚到恢复前的精确状态，并返回 `storage_full` / `storage_unavailable`，不再报告成功。解密与解析始终在任何本地写入之前完成。
- 未来 / 不支持的信封版本返回 `{ ok: false, reason: 'unsupported_version' }`，本地数据不动。
- 本地导入失败 `reason` 映射为 `storage_full` / `storage_unavailable` / 受控码 / `import_failed`。

## 单测覆盖（`practiceBackupEdgeCases.test.js`）

- 离线 `TypeError`、`AbortError`、客户端超时、HTTP 500 / 502（HTML body）/ 503 / 504 / 401、IPC `HTTP 502`、非 Error 抛出：拉取合并、启动恢复、上传（含持久化 `lastUploadError`）、删除均返回受控码，且不含 `DOMException` / `OperationError` / `HTTP` / 状态码 / 堆栈，本地数据不变。
- 口令错误、密文篡改 / 截断 / 非法 base64 / 非法 iv / 缺字段、未来信封版本、未来 schema、空对象 / 非对象 / 截断云端载荷、原型污染 key：受控 reason，本地数据不变，`Object.prototype` 未污染。
- 本地导入空串 / 截断 / `{}` / `null` / 数组：拒绝并带 `messageKey`；第 3 次 `setItem` 抛 `QuotaExceededError` 或 `SecurityError`：精确回滚并返回 `storage_full` / `storage_unavailable`。
- 云端合并在第 1 / 2 / 3 次写入失败、启动恢复第 2 次写入失败：恢复前 localStorage 精确还原（无半恢复 key、无丢失原有 key）。

## 验证

- Node 24 与 Node 20（v20.20.2）：`src/core/practiceBackup/*.test.js` 加 UI 备份相关只读回归（`EmailJourneyRestorePanelUI`、`LocalPracticeDataUI`、`localDataRitualPrefPanelsEdgeGuard`、`settingsLocalBackupVisibilityAndYpeCleanup`、`customRitualBackup`、`growthJourneyStage`、`backupInboxSyncNotification`）均 284/284 通过，0 skip。
- `docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate` 与 `bundle:pack` 结果见交付回报。
