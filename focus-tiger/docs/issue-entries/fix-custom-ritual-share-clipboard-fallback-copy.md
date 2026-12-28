---
ledger: Testie T51 P2-1 自定义练习分享链接已生成、仅剪贴板写入失败时误报「Could not create a share link」
kind: progress
status: 待合入
updated: 2026-12-28
---

# fix/custom-ritual-share-clipboard-fallback-copy

分支 `fix/custom-ritual-share-clipboard-fallback-copy`，基线 `origin/develop` @ `46e266695`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

My Practices 点 `Share` 后，分享链接已成功生成并显示在只读链接框里；但 `navigator.clipboard.writeText()` 失败/被拒时，`CustomRitualsLibraryPanelUI._copyShareUrl()` 的 `catch` 复用了 `CUSTOM_RITUALS_SHARE_ERR_GENERIC`（「Could not create a share link. Please try again.」），与下方已经呈现的链接自相矛盾。点击 `Copy link` 时剪贴板写入失败也走同一条 `catch`，同样误报。

## 本支修法

- `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`：`_copyShareUrl()` 的 `catch` 改为显示温和的剪贴板回落文案，状态用 `success`（链接已就绪，不是错误）；只读链接框与 `Copy link` 按钮保持可见可用。链接创建失败路径（`_shareRitualById` 中 `!result.ok`）不变，仍显示原有错误文案。
- 仓库现有剪贴板失败文案只有 `IN_APP_FEEDBACK_COPY_FAILED`（「…select the address…」，指反馈邮箱地址），语义不贴合分享链接，因此新增独立切片 `focus-tiger/src/locales/slices/custom-ritual-share-clipboard-fallback.json`：
  - EN: `Link ready below — copy it from the box.`
  - ZH: `链接已生成在下方，可直接从框中复制。`
  - JA: `下の欄にリンクを用意しました。そのままコピーできます。`
- 已提交的 `localeSliceModules.js` 不含部分较新切片，且本刀不得改它；面板直接 `import` 新切片并按 `getLocale()` 取文案，保证无论生成索引是否刷新都能显示正确文案。不改 `en.json` / `zh.json` / `ja.json` / `localeSliceModules.js`。

## 测试

- 新增 `focus-tiger/src/ui/customRitualShareClipboardFallbackCopy.test.js`（12 条）：Path C 生成成功+复制成功仍为「Link copied.」；Path B 生成成功+自动复制失败显示温和回落、不出现创建失败文案、链接框与 Copy link 可见可用；Path B2 点击 Copy link 剪贴板失败同样温和回落，剪贴板恢复后重试回到「Link copied.」；Path A 生成失败仍显示原错误且不写剪贴板；EN/JA/ZH 切片文案核对。
