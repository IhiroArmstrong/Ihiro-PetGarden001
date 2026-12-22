---
ledger: 全产品报错规范巡检 P2 · Custom Rituals 分享状态行 error 态纳入 samatia-notice-box 统一报错框
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-share-status-error-notice-token

状态：**跟进中**（未标已验；本刀只跑纯单测与门禁预检，未开 Vite / Chromium，未 push、未开 PR）。基线 `origin/develop` `98d1a9b76`。未改 `ISSUE_LEDGER.md`、`TEST_TRACKER.md`，未动 `src/main.js`、`CustomRitualsLibraryPanelUI.js`，危险按钮未动。

## 背景
静态巡检发现 `.custom-rituals-library-panel__share-status[data-share-state="error"]` 仍只在面板内联样式里写裸红字 `color: #8b2e2e`，没有统一报错框的底色、边框、圆角与内边距。该 class 同时用于 Rituals 编辑器的分享反馈行（`CustomRitualsLibraryPanelUI._setShareFeedback`）和分享预览状态行（`customRitualSharePreviewUI._setStatus`）。

## 改动
- `src/styles/samatia-notice-box.css`：统一报错框选择器列表追加 `.custom-rituals-library-panel__share-status[data-share-state='error']:not([hidden]):not(:empty)`，沿用文件现有单引号写法；元素隐藏时 `hidden = true` 且清空文本，所以加 `:not([hidden])` 与 `:not(:empty)` 双重守卫。只匹配 error 态，pending / success 态外观不变。该样式表在 `index.html` body 末尾加载，特异性与层叠顺序都高于面板内联的 `#8b2e2e` 规则，因此文字颜色也由 `--samatia-notice-error-text` 接管。
- `src/ui/uiNoticeBox.test.js`：新增 1 条定向单测，断言该选择器在统一选择器列表内、所在规则声明了 error 的 bg / border / radius / padding / text 五个 token，并断言没有不带 error 态限定的 share-status 选择器。

## 未改 / 后续
- `CustomRitualsLibraryPanelUI.js` 内联的 `#8b2e2e` 仍保留（与在途包避让，按批复只改样式表）；因统一样式表后加载，实际显示以 token 为准。
- 待 Armstrong 人工确认视觉效果。

## 验证
- 定向单测：`uiNoticeBox.test.js` + `uiNoticeBoxRemaining5Panels.test.js` 17/17 通过；把样式表换回基线版本后，新增用例按预期失败。
