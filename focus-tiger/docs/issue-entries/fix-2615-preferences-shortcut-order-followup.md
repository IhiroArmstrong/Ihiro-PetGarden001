---
ledger: "#2615 后续修正：Backup & restore 移到账户组第一行后，⌘+, 快捷候选顺序与 Preferences 菜单顺序不一致，desktopPreferencesShortcut.test.js 的 A3 顺序断言失败"
kind: progress
status: 待合入
updated: 2026-12-26
---

# #2615 偏好快捷键顺序后续修正（2026-12-26，Asia/Shanghai）

分支 `feat/settings-local-backup-visibility-and-ype-cleanup`，在 `27110ae03` 之上追加 1 个提交，不改写 `27110ae03`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 原因

`27110ae03` 把 `local-backup` 移到 Preferences「账户与支持」里 newsletter 之前，并同步了 `idleChromeOrchestration.test.js` 的菜单顺序断言，但没有同步 `desktopPreferencesShortcut.js`：

- `DESKTOP_PREFERENCES_SHORTCUT_CANDIDATES` 仍是 `reminder, language, newsletter, local-backup`。
- `resolvePrimaryPreferenceProxy` 在提醒和语言都不可用、且 newsletter 未提交时仍返回 `newsletter`。

因此 `shortcut candidates stay in Preferences menu order (A3)` 失败。当前菜单顺序为：`… language, sound, health-shortcut-log, local-backup, newsletter, help-center …`。

## 修正

- 候选列表改为 `reminder, language, local-backup, newsletter`，与菜单顺序一致。
- 提醒和语言都不可用时，快捷键改为打开始终列出的 `local-backup`，不再先打开排在它后面的 newsletter。`newsletterSubmitted` 仍可传入，但不再影响结果。
- 原用例「falls back to newsletter before backup」按新的菜单顺序改为「falls back to backup before newsletter」，期望值改为 `local-backup`。断言数量不变，没有删除用例，没有 skip。

## 改动文件

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/desktopPreferencesShortcut.js` | 候选顺序与回退目标对齐新的 Preferences 菜单顺序 |
| `focus-tiger/src/core/desktopPreferencesShortcut.test.js` | 回退用例期望改为新顺序下的 backup |
| `focus-tiger/docs/issue-entries/fix-2615-preferences-shortcut-order-followup.md` | 本记录 |
