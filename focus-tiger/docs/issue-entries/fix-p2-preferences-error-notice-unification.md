# fix/p2-preferences-error-notice-unification

- 执行：Fixie-修复甲（Grokie 派单）
- 基线：`origin/develop` = `205b6b402`
- 状态：已修 + 定向单测；**未标已验**，待人工/Armstrong 确认

## 背景

上一单 `fix-p2-my-favorites-empty-state-and-error-copy-audit` 巡检时留下 4 处同类偏好面板保存失败行（P2-3/4/5/6）：状态文字为普通文字，没有统一的暖色错误框。`samatia-notice-box.css` 与 `uiNoticeBox.js` 仍被待推 bundle 占用，因此沿用上一单做法：在各面板 JS 渲染时挂已有统一类 `samatia-notice-box samatia-notice-error`（同一组 Token），不改 CSS。

## 收口清单

| # | 文件 | 错误态判定 | 修法 |
|---|---|---|---|
| P2-3 | `src/ui/SystemTtsPreferenceUI.js` `_render` | `_saveFailed === true` | 保存失败挂 notice-box 错误类；on/off 正常状态移除 |
| P2-4 | `src/ui/AlwaysOnTopPreferenceUI.js` `_render` | `_saveFailed === true` | 同上 |
| P2-5 | `src/ui/WindowLayoutPreferenceUI.js` `_render` | `_saveFailed === true` | 同上；companion/fullscreen/regular 正常状态保持原样 |
| P2-6 | `src/ui/GlobalSitHotkeyPreferenceUI.js` `_render` | `_reason !== 'ok'`，或 hydrate 完成后仍未注册 | 被拒/未注册/不可用时挂错误类；已注册时移除 |

全部使用 `this.statusEl.classList?.toggle?.(...)`，兼容既有单测里没有 `classList` 的简易 DOM stub。

### GlobalSitHotkey 的一处细节

构造时 `_reason = 'ok'`、`_registered = false`，异步 `_hydrate()` 回来前 `dataset.state` 已经是 `fail`。若直接按 `dataset.state` 挂错误框，面板打开瞬间会闪一下错误框。因此新增 `_hydrated` 标记：hydrate 完成前，「ok + 未注册」的初始态不当作失败。`dataset.state` 本身的取值未改。

## 裸错误文案核查

4 个文件均无 `.message` / `.stack` 引用。失败文案全部来自已有三语 locale key：`system_tts.save_failed`、`ALWAYS_ON_TOP_SAVE_FAILED`、`WINDOW_LAYOUT_SAVE_FAILED`、`GLOBAL_SIT_HOTKEY_STATUS_*`，语气温和，不含技术字样。bridge 层捕获异常后只返回 `saved: false` / `reason`，不会把异常文本透传给 UI。未改任何 locale 文件或 `localeSliceModules.js`。

## 周边同模式快扫

- `HealthShortcutLogPreferenceUI` / `MindflowNebulaPreferenceUI` / `PresenceFieldPreferenceUI` 的保存失败行：已由 `samatia-notice-box.css` 的纯选择器规则（`.health-shortcut-pref__status:not([hidden])` 等）统一，无需再改。
- `ReminderPreferenceUI` 的 `.reminder-pref__ics-fail`：同样已由 CSS 选择器统一。
- `DeskStartPreferenceUI` / `WorkEndPreferenceUI`：只有「已保存」短暂提示与说明性 callout，没有错误行。
- `LanguagePreferenceUI`：没有状态/错误行。

## 验证

- 新增 `src/ui/preferencesErrorNoticeUnification.test.js`：8 条（4 个面板的错误态挂类、成功/清空后移除、GlobalSitHotkey hydrate 前不闪错误框、无 `classList` 的简易 stub 不崩、4 个文件无裸 `.message`/`.stack`）。
- 既有相关单测：`SystemTtsPreferenceUI.test.js`、`AlwaysOnTopPreferenceUI.test.js`、`WindowLayoutPreferenceUI.test.js`、`GlobalSitHotkeyPreferenceUI.test.js`、`globalSitHotkeyPanelLayering.test.js`、`windowLayoutPrefSheetDuplicatePanel.test.js`。
- `npm run check:bundle-prepush`。
