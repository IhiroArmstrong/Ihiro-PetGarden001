---
ledger: #2141 旁路 · 375 Sit options 抽屉 Backup 二级页底部多余 Close 按钮
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/backup-embed-hide-duplicate-close · Backup 嵌入二级页隐藏多余 Close

本支基于 `origin/develop` `b353c3a0`，一 PR 一事：只修 **Backup & restore 作为二级页嵌入 375 窄屏 Sit options 抽屉 / 1280 宽屏 `⋯` 嵌页时，面板底部仍显示自身的 `Close` 按钮**（与嵌页顶部 `←` 返回、`×` 关闭重复）。
二级页顶栏仍显示 `Sit options` 的文案问题留待 PO 拍板，本支不改。不改 `ISSUE_LEDGER.md` 已有行。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。

## 根因

- `LocalPracticeDataPanelUI` 的关闭按钮只有 class `local-practice-data-panel__close`，没有以 `-close` 结尾的 `id` / `data-testid`。
- `preferenceSheetEmbedCss()` 的嵌页隐藏列表只覆盖 `button[id$="-close"]`、`button[data-testid$="-close"]`、`.co-practice-contract-panel__close`、`.presence-field-pref__close`、`.mindflow-nebula-pref__close`，漏掉了 Backup 的关闭按钮。
- `requestClosePreferencePanel` 的点击目标列表 `PREF_EMBED_CLOSE_BUTTON` 早已包含 `.local-practice-data-panel__close`，所以 `←` 返回逻辑本身正常，只是按钮视觉上露出来。

## 改动

| 文件 | 改动 |
|---|---|
| `src/core/preferenceSheetEmbed.js` | 嵌页隐藏列表追加 `[data-pref-sheet-embed="1"] .local-practice-data-panel__close { display: none !important; }` |
| `src/core/fix-backup-embed-hide-duplicate-close.test.js` | 新增回归单测：嵌入时隐藏、所有相关规则都限定在 `[data-pref-sheet-embed="1"]` 之下、`←` 仍可通过隐藏按钮关闭、释放后清除嵌入标记 |

## 独立弹窗不回归（代码核查）

- 隐藏规则限定在 `[data-pref-sheet-embed="1"]` 后代。该标记只由 `adoptPreferencePanelIntoSheet` 写入（窄屏 `NarrowIdleShell._adoptPreferencePage`、宽屏 `WideIdleMoreMenu._adoptPreferencePage` 调用），并在 `_exitPreferencePage` → `releasePreferencePanelFromSheet` 中删除、把面板移回原挂载点。
- `LocalPracticeDataPanelUI` 自身不写该标记；独立弹窗打开时面板不带 `data-pref-sheet-embed="1"`，`Close` 保持可见可用。

## 验证

- 相关单测：`preferenceSheetEmbed.test.js`、`preferenceSheetEmbed375Drawer.test.js`、`fix-backup-embed-hide-duplicate-close.test.js`
- `npm run audit:entry-signal-lint`
- `npm run docs:check`
- `npm run build`

### `/?product=1` 模拟鼠标点击 4 维度结论（375×812 与 1280×800）

截图目录：`/workspace/retest-backup-embed-hide-duplicate-close/`（`00-before-375-backup-close.png` 为修复前，底部可见 `Close`）。

- **375×812**：打开 Sit options 抽屉 → 点 `Backup & restore`。`body.ft-pref-sheet-embed` 为真、面板 `data-pref-sheet-embed="1"`；`.local-practice-data-panel__close` 计算样式 `display: none`、不可见；`Export data` / `Import data` 可见。点 `←` 回到抽屉主列表（嵌入标记已清除、面板 `hidden`、已移回原挂载点），再点 `×` 关闭抽屉，首页恢复、`Begin Practice` 可见。0 console error / 0 pageerror，无 Lab 调试面板。截图 `01-after-375-backup-embed.png`、`02-after-375-home-restored.png`。
- **1280×800**：点 `⋯` → 展开 `Preferences` 分组 → 点 `Backup & restore`。面板嵌入 `⋯` 嵌页，`.local-practice-data-panel__close` 为 `display: none`、不可见；`Export data` / `Import data` 可见；顶部 `←`、`×` 可见。点 `←` 回到 Preferences 列表（嵌入标记清除、面板移回 body），点 `×` 关闭嵌页回到首页。0 console error / 0 pageerror，无 Lab 调试面板。截图 `03-after-1280-backup-embed.png`、`03b-after-1280-back-to-list.png`、`03c-after-1280-closed-home.png`。

1. **有无 Bug**：本单目标问题已修复——宽窄屏嵌入 Backup 二级页底部不再出现多余 `Close`。
2. **体验问题**：返回 / 关闭路径正常；375 二级页顶栏仍显示 `Sit options`（既有，待 PO 拍板，不在本支）。
3. **UI 排版与样式**：去掉 `Close` 后面板底部干净，无多余空隙；375 顶栏标题裁切为既有问题（修复乙范围）。
4. **是否可接受**：就本单而言可接受。模拟测试不等于账本人工验收，待 Armstrong 人工确认。

## 未做

- 二级页顶栏 `Sit options` 文案：待 PO 拍板，不在本支。
- 未标已验、未 push、未开 PR。
