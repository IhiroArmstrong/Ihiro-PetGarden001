---
ledger: practice-backup-integrity-and-ics-hardening
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/practice-backup-integrity-and-ics-hardening

Wave 10-I：用户数据本地备份/导入/云合并与日历导出完整性体检修复（`practiceBackup/`、`customRitualBackup.js`、`icsReminderExport.js`）。

## 范围

1. **本地导入原子回滚与配额安全（`practiceBackupLocalIo.js`）**：
   - `restoreLocalStoreRaw` 改为分阶段回滚：先移除本次导入新增的键释放配额，再仅写回实际发生变更的旧键（若仍有已改旧键膨胀导致回写受阻则仅清已改键后重试），修复中途触发 `QuotaExceededError` 时回滚自身也撞配额并吞错导致原有练习数据丢失的问题。
   - `backupLocalStoreRaw` / `restoreLocalStoreRaw` 补充覆盖 `LOCAL_SENTENCE_STORAGE_KEY`、`GROWTH_JOURNEY_STAGE_FLOOR_KEY` 与 `focus-tiger.daily-completions.v1`，修复写入 `localSentences` 后因后续步骤失败（如伴侣文件写入失败）导致日记原文无法回滚的问题。
2. **本地导入还原完整度与音频载荷净化（`practiceBackupLocalIo.js`）**：
   - `importPracticeSnapshotAtomic` 写入 `focus-tiger.lotus-pond.v1` 时对齐 `writePracticeBackupStoresRaw`，提取并合并 `growthJourneyStageFloor` 至 `GROWTH_JOURNEY_STAGE_FLOOR_KEY` 并剥离该辅助字段；写入 `focus-tiger.custom-rituals.v1` 时经 `sanitizeCustomRitualLibraryForBackup` 清理意外混入的 `audioBytes`/`dataUrl` 等音频载荷。
3. **Schema v8 解析与迁移完整性（`practiceBackupSnapshot.js` / `practiceBackupLocalIo.js`）**：
   - `practiceBackupStoreKeysForSchemaVersion` 补回漏掉的 `schemaVersion === 8` 分支；`migratePracticeSnapshot` 的 `7 -> 8` 迁移改用 `PRACTICE_BACKUP_V8_STORE_KEYS`，并在各版本迁移中保留 `localSentences`。
4. **空库判定与原型污染键防护（`practiceBackupSnapshot.js`）**：
   - `isPracticeBackupStoreEmpty` 对 `lotus-pond.v1`、`focus-coins.v1`、`focus-essence.v1` 补齐 `!Number.isFinite(...)` 判断，避免空对象 `{}` 触发 `NaN <= 0 === false` 误判为非空而阻断云端首启自动恢复。
   - `parsePracticeBackupSnapshotClient` / `parsePracticeBackupCloudSnapshotClient` 改用 `Object.prototype.hasOwnProperty.call` 并递归剔除 `__proto__`、`constructor`、`prototype` 自有键。
5. **多端合并莲花日上限不串天（`practiceBackupCloudMerge.js`）**：
   - `mergeLotusPond` 仅在 `local.scoreCapDayKey === cloud.scoreCapDayKey` 时取 `Math.max`；跨日合并时取较新日期一侧的 `scoreCapDayKey` 与 `scoreCapDayEligibleMinutes`，防止昨日上限串入今日。
6. **日历导出 RFC 5545 安全加固（`icsReminderExport.js`）**：
   - 对 `UID`、`URL` 与 `origin` 剥离 `\r`/`\n` 防属性注入；校验 `preference.hour`（0–23）与 `preference.minute`（0–59）边界；`foldIcsLine` 改为按 UTF-8 字节上限（75 octets）且按 Unicode 码点折行，避免中日文超字节或拆断代理对。

## 未改

- 不碰 `ISSUE_LEDGER.md`、`package.json`/`package-lock.json` 及范围外任何目录。
- 不标已验。

## 验证

- 回归单测（修前 10/10 必红，修后全绿）：`node --test src/core/practiceBackup/*.test.js src/core/customRitual/customRitualBackup.test.js src/core/icsReminderExport.test.js`（119/119 通过）
- 门禁：`npm run audit:entry-signal-lint`、`npm run docs:check`
