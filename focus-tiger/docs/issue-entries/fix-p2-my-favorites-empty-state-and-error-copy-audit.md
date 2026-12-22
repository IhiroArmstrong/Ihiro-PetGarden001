# fix/p2-my-favorites-empty-state-and-error-copy-audit

- 执行：Fixie-修复甲（Grokie 派单）
- 基线：`origin/develop` = `205b6b402`
- 状态：已修 + 定向单测；**未标已验**，待人工/Armstrong 确认

## 项 1 · U7-3 My Favorites 空态 —— 真实 P2 体验缺陷，已修

根因（源码）：
- 顶栏 `My Favorites`（`homeLayoutV2TopBar.js`）→ `WideIdleMoreMenu.openMenuGroup('MENU_GROUP_MY_FAVORITES')`，进入 list-only（`radialListOnly`）模式。
- `menuFavoritesStore.injectMenuFavoritesSection()` 在没有收藏（或收藏的 proxy 都已不可用）时原样返回 entries，不注入 `MENU_GROUP_MY_FAVORITES` 分组。
- 渲染循环里 list-only 模式只显示当前分组；其它分组的 `group-label` 不匹配即 `sectionItems = null`，后续行 `if (!sectionItems) continue` 全部跳过。
- 结果：新用户打开后列表为空，只剩标题和关闭按钮，且没有任何空态引导。不是样式/DOM 隐藏问题，是缺少空态渲染。

修法：
- 新增 `src/ui/menuFavoritesEmptyState.js`：`shouldShowMenuFavoritesEmptyState()`（仅 standalone My Favorites sheet 且无任何可解析收藏时为真）、`menuFavoritesEmptyCopy(locale)`、`createMenuFavoritesEmptyState()`。
- `src/ui/WideIdleMoreMenu.js` 在列表渲染结束后按条件追加空态 `<li data-testid="menu-favorites-empty">`。
- 文案为温和三语，按 `getLocale()` 选择：
  - en: Nothing here yet. Tap the ♡ beside a menu item to add it to My Favorites.
  - zh: 这里还没有内容。点菜单项旁的 ♡，就能把它加入我的常用。
  - ja: まだ何もありません。メニュー項目の横にある ♡ を押すと、よく使うに追加できます。
- 未改 `localeSliceModules.js` 或任何 locale slice（均被待推 bundle 占用）；文案暂放源码，后续可迁入 locale key。

## U7-5 · `Reset between moments` → `One-minute breath reset` 直接启动 —— 有意设计，未改

- `src/core/coldStartGoalGate.js` L163–170：`d2-micro-ritual`（`COLD_START_ORIENT_D2_ITEM_1`「One-minute breath reset」）的 action 明确为 `{ type: 'micro-ritual', minutes: 1 }`。
- `src/main.js` L3026–3028：`action.type === 'micro-ritual'` → `coldStartGoalSession.beginMicroRitualMinutes(action.minutes)`，直接开始 1 分钟呼吸。
- 一级方向只打开二级菜单（`resolveColdStartGoalAction` 注释：never navigate directly at level 1）；二级项本身就是具体动作，与 Breath practice 时长 chip「点选即开」一致。判定为有意设计（减少一次点击），不是 bug。

## 项 2 · UI 报错规范巡检 —— 收口 3 处，已修

参考 `/tmp/error-copy-and-notice-audit.md`（基线 4b851ed4a）。复查 `src/ui/`：未发现把 `err.message`/堆栈/HTTP 状态码直接写入 `textContent` 的新漏网（`MembershipUnlockUI` 等只用于比对）。

`samatia-notice-box.css` 与 `uiNoticeBox.js` 已被待推 bundle 占用，所以不追加统一选择器，改为在各面板 JS 上挂已有的统一类 `samatia-notice-box samatia-notice-error`（同一组 Token）：

| # | 文件 | 现状 | 修法 |
|---|---|---|---|
| P2-9 | `src/ui/PresenceSignalsPanelUI.js` `_showStatus` | 删除被拒/失败提示为普通文字，无框体 | 有状态文字时加 notice-box 错误类，清空时移除 |
| P2-2 | `src/ui/OpenEndedNudgeUI.js` 保存失败行 | `.open-ended-nudge__fail` 无框体 | className 追加 notice-box 错误类（`hidden` 时统一样式自动 `display:none`） |
| P2-7 | `src/ui/InputRhythmPreferenceUI.js` `_render` | 状态行同时显示 on/off/pending 与保存失败/权限拒绝，无错误标记 | 仅 `_saveFailed` 或（可用且 `lastDenied`）时加错误类，并写 `data-state=error/info`；普通状态保持原样 |

未处理（留给 notice-box CSS 可改之后）：P2-3/4/5/6（SystemTts / AlwaysOnTop / WindowLayout / GlobalSitHotkey 偏好保存失败行，可用同样 JS 挂类方式后续收口）、P2-8（文件被占用）、P2-10（低优先级）。

## 验证

- 新增 `src/ui/menuFavoritesEmptyStateAndErrorNotice.test.js`（9 条）
- 既有相关单测：`WideIdleMoreMenu*.test.js`、`menuFavoritesStore.test.js`、`InputRhythmPreferenceUI.test.js`、`PresenceSignalsPanelUI.test.js`、`openEndedNudgeCopy.test.js`、`focusHudOpenEnded.test.js`
- `npm run check:bundle-prepush`
