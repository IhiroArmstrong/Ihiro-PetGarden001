---
ledger: T119 刀 2c 分享预览 / 粘贴导入 / 失效态多露「Begin practice」+ 粘贴输入框 placeholder 截断
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/t119-2c-preview-begin-btn-and-placeholder

状态：跟进中。Relates to #628。模拟测试不等于账本人工验收，未标已验。未 push、未开 PR。

## 问题

1. 分享预览、粘贴导入、失效提示 3 种分享接收态里，出现了不属于这些界面的「Begin practice」按钮。
2. 1280×800 下粘贴导入输入框的 placeholder「Paste a share link or 10–32 character code」右侧被截断。

## 根因与修复

- 根因：`customRitualsLibraryPlaybackEntry.js` 用 `querySelector('.custom-rituals-library-panel__editor-actions')` 找 footer 编辑操作区来挂「Begin practice」；分享预览的操作区复用了同一个 class，且在 DOM 顺序上排在 footer 之前，于是按钮被挂进了分享预览操作区（不随 footer 的 hidden 隐藏）。
- 修复：改为直接 `this.editorActionsEl?.append(this.startEditorBtn)`，按钮回到 footer 编辑操作区，随该区在分享态/列表态隐藏、在编辑器态显示。
- placeholder：粘贴行加 `custom-rituals-share-preview__paste-row`，输入框 `flex: 1 1 100%` 占满整行（Preview 按钮换到下一行）；placeholder 精简为 en「Paste a share link or code」、zh「粘贴分享链接或分享码」、ja「共有リンクかコードを貼り付け」。只改 `src/locales/slices/custom-rituals-library.json`。
- 未改 `src/main.js`，未碰 `ISSUE_LEDGER.md` / `TEST_TRACKER.md`。

## 验证

- `customRitualsLibraryPlaybackEntry.test.js` 新增 2 条定向单测；`customRitual*`、`CustomRitualsLibraryPanelUI.test.js`、`mergeLocaleSlices.test.js`、i18n / jaCopyGuards 相关单测全绿；`docs:check`、`docs:consistency-check` 通过。
- 1280×800 `/?product=1` 短命自清理 Playwright：三种分享态 Begin practice 均不可见且不在预览区内；进编辑器后 footer 恢复显示 Begin practice；placeholder en 182.5px / zh 160px / ja 224px，可用宽 340px，均完整显示。
