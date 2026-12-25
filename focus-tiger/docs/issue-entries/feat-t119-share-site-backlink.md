---
ledger: T119 自定义练习分享文案与分享预览卡片补官网回流入口
kind: progress
status: 跟进中
updated: 2026-12-25
---

# feat/t119-share-site-backlink · T119 分享补官网回流入口

状态：**跟进中**（未标已验）。基线 `origin/develop` `7d11c3b1d5ffa5d8f161e0930bf800bf5ac9dfd3`。分支 `feat/t119-share-site-backlink`。只出本地零冲突 bundle，未 push、未开 PR、未合。不改 ISSUE_LEDGER.md 已有行。

## 拍板

Armstrong 2026-12-25 拍板将欧美 Mac 商业化策略 Part 3 第 4 项的极轻版提前到首包前：T119 自定义练习分享文案 / 卡片补一行自然克制的官网回流入口，固定指向 `https://twinsology.com`（将来 `SAMATIA_CANONICAL_LIVE=1` 时自动 301 到 `samatia.net`），不写未确认的 `.dmg` 直链。

## 改动

- `src/locales/slices/custom-rituals-library.json`（既有 T119 slice，未新增 slice、未改 `localeSliceModules.js`）新增 `CUSTOM_RITUALS_SHARE_SITE_BACKLINK`：
  - EN：`More about Samatia: https://twinsology.com`
  - ZH：`了解 Samatia：https://twinsology.com`
  - JA：`Samatia について詳しくは https://twinsology.com`
- 新增 `src/core/customRitual/customRitualShareSiteBacklink.js`：`buildCustomRitualShareClipboardText` 生成「分享链接 + 换行 + 回流一行」的复制文本。
- `src/ui/CustomRitualsLibraryPanelUI.js`：分享成功后的自动复制与「复制链接」按钮都复制上述两行文本；无 Clipboard API 时用临时 textarea 保留换行。链接输入框仍只显示分享链接本身。
- `src/ui/customRitualSharePreviewUI.js`：共享练习预览卡片在步骤 / 提示之后、保存与关闭按钮之前显示同一行回流文案（`custom-rituals-share-preview-site-backlink`）；粘贴表单、解析失败或加载失败时隐藏。
- `src/core/customRitual/customRitualShareReceive.js`：粘贴内容含多行时，整段解析失败后逐行尝试，保证收件人把「链接 + 回流一行」整段粘贴进导入框仍能打开预览。原有单行链接、桌面 scheme、裸分享码行为不变。
- 新增定向单测 `src/core/customRitual/customRitualShareSiteBacklink.test.js`。

## 未做

- 未做浏览器模拟点击。模拟测试不等于人工已验。
- 未加入任何 `.dmg` 链接。
