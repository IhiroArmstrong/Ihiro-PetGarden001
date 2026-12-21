---
ledger: '统一错误框收尾 · 5 个零重叠面板硬编码裸红字纳入 samatia-notice-box Token 与框体'
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/ui-notice-box-remaining-5-panels

状态：**跟进中**（未标已验；未 push、未开 PR）。基线 `origin/develop` `16e75567f`。未动 `ISSUE_LEDGER.md` / `TEST_TRACKER.md` 已有行；未改 `src/main.js`、`CustomRitualsLibraryPanelUI.js`。

## 背景
`cedb9863f` 的统一错误框记录里，Art Collection 的 `.art-collection-panel__notice`（同时承载提示与错误、无错误标记）和三个偏好面板 `#8a4a3a` 状态行列为「未纳入」。本刀补齐这 5 处。

## 改动
- `src/ui/HealthShortcutLogPreferenceUI.js` / `PresenceFieldPreferenceUI.js` / `MindflowNebulaPreferenceUI.js`：`*__status` 只在保存失败时显示（唯一一处 `statusEl.hidden = false`），内联样式 `color: #8a4a3a` → `color: var(--samatia-notice-error-text)`。
- `src/ui/ArtCollectionPanelUI.js`：删除 `.art-collection-panel__notice { color: #6b3a2a; }`，普通提示回到与 story 相同的 `#5c4330`。新增 `_setNotice(card, text, kind)`：只有失败（邮箱缺失 / 购买失败 / 离线 / 版本关闭 / HD 保存失败）设 `data-kind="error"`；进行中、请选一张、已保存会清掉该标记。
- `src/ui/LocalPracticeDataUI.js`：覆盖警告标题 `.local-practice-data__heading` 的 `color: #6b2e24` → `var(--samatia-notice-error-text)`，只改文字颜色，不加框，标题排版不变。
- `src/styles/samatia-notice-box.css`：统一错误框选择器列表追加 `.health-shortcut-pref__status:not([hidden])`、`.presence-field-pref__status:not([hidden])`、`.mindflow-nebula-pref__status:not([hidden])`、`.art-collection-panel__notice[data-kind='error']:not([hidden])`。
- 新增定向单测 `src/ui/uiNoticeBoxRemaining5Panels.test.js`（6 条）。

## 未改 / 后续
- `LocalPracticeDataUI.js` 里 `.local-practice-data__status[data-kind="error"] { color: #6b2e24; }` 仍在，但该元素已被统一框选择器覆盖（CSS 后加载，颜色由 Token 决定）；`.local-practice-data__btn--danger` 的 `#6b2e24` 是危险按钮而非提示文字。两者不在本刀范围。
- `CustomRitualsLibraryPanelUI.js` 与 PR #2363 在途包重叠，本刀跳过。

## 验证
- 定向单测 57/57 通过（新增 6 + `uiNoticeBox.test.js` + Art Collection / 偏好面板 / Local Practice Data 相关原有单测）；`npm run docs:check` OK。
