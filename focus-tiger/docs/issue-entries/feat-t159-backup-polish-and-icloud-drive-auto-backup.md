# T159 — Prevent Data Loss When Switching Macs (Local Backup Polish + Optional iCloud Drive Auto-Backup)

- **Branch**: `feat/t159-backup-polish-and-icloud-drive-auto-backup`
- **Base**: `origin/develop` (`d2e19be0279ef75ab5f471530b519f212fe56b35`)
- **Date**: 2026-12-30 (UTC+8)

## Summary

### Part A — One-Click Local Export / Restore Backup Polish
- **Data coverage**: Audited `localStateKeys.js` vs `localBackupStorageRegistry.js` and promoted 6 high-value local growth, reflection, and preference keys (`clarity-moments.v1`, `clarity-moments-prompt-pref.v1`, `quiet-reflection.v1`, `daily-noticing.v1`, `quiet-room-desk-ornaments.v1`, `work-end-preference.v1`) to `PRACTICE_BACKUP_EXPORT_KEYS` (local-only, schema stays `v12`, backward-compatible with pre-T159 v12 backup files).
- **Integrity & validation**: Added `practiceBackupIntegrity.js` (deterministic 64-bit FNV-1a integrity manifest attached on export, verified on import while remaining backward-compatible with older backups lacking `integrity`, plus empty/oversize file guards).
- **UX feedback & safety**: `LocalPracticeDataUI` now displays exported/restored item counts + timestamp and gentle localized error copy (EN/JA/ZH), and exposes `loadBackupTextForRestore(json)` so iCloud Drive restores pass through the same inline preview and overwrite confirmation guard.

### Part B — Optional Auto-Backup to User's Own iCloud Drive Folder (Default OFF, 100% Local Privacy)
- **Desktop IPC (`desktop/icloudBackupIpc.js`)**: Probes `~/Library/Mobile Documents/com~apple~CloudDocs/Samatia Backups/` without creating fake CloudDocs directories if iCloud Drive is unavailable; supports user-chosen folder via native `dialog.showOpenDialog`, atomic temp-file+rename writes with rolling retention (latest 10 backups), strict basename/path-containment/symlink/size validation, listing, reading, and Finder reveal. Registered in `desktop/main.js`, exposed in `desktop/preload.js`, and allowlisted in `desktop/package.json`. Zero edits to `desktop/ipcGuard.js`.
- **Renderer bridge & auto-backup controller**: Added `icloudBackupRendererBridge.js` (`focus-tiger.icloud-auto-backup.v1` registered in `localStateKeys.js` and excluded from cross-Mac backup overwrite in `localBackupStorageRegistry.js`, default OFF, TZ-safe timestamp formatter) and `icloudBackupAutoController.js` (throttled non-blocking auto-backup + manual `runNow()`).
- **Preferences UI (`IcloudAutoBackupCardUI.js`)**: Mounted inside `LocalPracticeDataUI` (zero edits to `src/main.js`), styled with warm ochre-gold primary + warm frosted beige secondary tokens, with toggle, folder/last-backup status, Back up now, Restore from backup, Choose folder, Reveal in Finder, and calm desktop-only Web fallback.
