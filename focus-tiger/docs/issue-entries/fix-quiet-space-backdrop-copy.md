---
ledger: 首包 · 静谧空间背景抽屉标题与第 2 套英文名改为中性日常词
kind: progress
status: 待合入
updated: 2026-12-27
---

# fix/quiet-space-backdrop-copy（2026-12-27，Asia/Shanghai）

分支 `fix/quiet-space-backdrop-copy`，基线 `origin/develop` `5cafaa0ad`。Armstrong 拍板将抽屉背景区标题与第 2 套英文名改为中性日常词。未 push、未开 PR、未标已验。

## 改动

只改 `focus-tiger/src/locales/slices/zen-space-backdrop.json` 的 4 个键：

| 键 | 原文 | 新文案 |
|---|---|---|
| `en.ZEN_SPACE_BACKDROP_TITLE` | Zen Space | Quiet Space |
| `en.ZEN_SPACE_BACKDROP_PRESET_2` | Tea Sanctuary | Tea Room |
| `zh.ZEN_SPACE_BACKDROP_TITLE` | 静修空间 | 静谧空间 |
| `ja.ZEN_SPACE_BACKDROP_TITLE` | 禅の空間 | 静かな空間 |

其余条目（含 `zh` / `ja` 预设名：素室青瓷 / 静室茶寮 / 云雾庭檐、青磁の静室 / 茶寮の静室 / 霧の縁側，以及英文 Celadon Room / Misty Veranda）保持不动。

## 硬编码检查

`ZenSpaceBackdropPickerUI.js` 通过 `safeT(key)` 读切片，失败时回退为 key 本身，没有硬编码 `"Zen Space"` / `"Tea Sanctuary"`。`src/core/zenSpaceBackdrop/` 与 `zenSpaceBackdrop*.test.js` 也没有这两句用户可见 fallback。源码注释里的 “Zen Space” 只是模块说明，不是界面文案，未改。

## 未改动

`localeSliceModules.js`、`en.json` / `zh.json` / `ja.json`、`ISSUE_LEDGER.md`、产品 `.js` / CSS。

## 回归

在 `focus-tiger/src/core/zenSpaceBackdrop/zenSpaceBackdrop.test.js` 新增一条断言，锁定上述 4 个新文案，并确认其余预设名未变。
