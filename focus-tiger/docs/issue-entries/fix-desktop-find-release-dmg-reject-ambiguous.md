---
ledger: 桌面发版脚手架 · release/ 多个 DMG 时公证/贴票不再盲取第一个
kind: progress
status: 待合入
updated: 2026-12-26
---

# fix/desktop-find-release-dmg-reject-ambiguous

分支 `fix/desktop-find-release-dmg-reject-ambiguous`，基线 `origin/develop` @ `9b1f8e4e3`。不改 `ISSUE_LEDGER.md`，不改桌面版本号 `0.0.0`。未 push、未开 PR、未标已验。

## 问题

- `src/core/packSignatureInspect.js` 的 `findReleaseDmg` 注释写「Newest」，实现却是 `readdirSync(...).find(...)`，取目录列出的第一个 `.dmg`，不按时间排序。
- `desktop/scripts/notarizePrepDmg.js` 与 `staplePrepArtifacts.js` 在没有命令行参数时调用它。若 `desktop/release/` 同时留有旧 DMG 与新打的 DMG，可能静默公证 / 贴票旧包。
- 两个脚本都支持第一个命令行参数显式指定 DMG 路径（`process.argv[2]`），该覆盖保持不变。

## 本支修法

- 新增 `desktop/scripts/findReleaseDmg.js`：
  - 0 个 `.dmg` → 返回 `''`（调用方仍打印 `no DMG in desktop/release` 并退出 1）。
  - 1 个 `.dmg` → 返回该文件路径（正常路径不变）。
  - 多个 `.dmg` → 抛出 `FT_AMBIGUOUS_RELEASE_DMG`，按文件名排序列出全部冲突 `.dmg`，提示清理 `desktop/release/` 里的旧包或用第一个参数显式传路径。
  - 只统计普通文件，忽略 `.dmg.blockmap`、`.zip`、`.yml` 与同名目录。
  - `resolveReleaseDmg(releaseDir, explicitPath)`：显式路径优先，跳过扫描。
- `notarizePrepDmg.js` / `staplePrepArtifacts.js` 改用 `resolveReleaseDmg`；遇到歧义时打印 `notarize prep:` / `staple prep:` 前缀的错误并以 1 退出，不进入 `xcrun`。
- 改动限定在 `desktop/scripts/`。共享的 `src/core/packSignatureInspect.js` 未改（目前只有上述两个脚本在生产路径调用它的 `findReleaseDmg`）。

## 测试

- 新增 `desktop/scripts/findReleaseDmg.test.js`（8 例）：0 / 1 / 多个 DMG、忽略非 DMG 文件、显式路径覆盖，以及两个脚本在临时构造的歧义 `release/` 下退出 1 并列出冲突文件名、显式路径时不报歧义。
- Node 24 与 Node 20 均 8/8 通过；`desktop/scripts/*.test.js` 全部通过。

## 仍须

- Mac 真机发版时确认：`release/` 只留一个 DMG，或显式传 DMG 路径。
- 不标已验。
