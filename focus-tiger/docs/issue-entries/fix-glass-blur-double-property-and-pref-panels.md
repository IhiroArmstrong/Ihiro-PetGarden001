# fix-glass-blur-double-property-and-pref-panels

- **类型**：产品视觉与布局修复（Wave 9-L，同源根因成批零冲突修复）
- **状态**：跟进中（模拟测试不等于账本人工验收，未标已验）
- **基线**：`origin/develop`（`87faf838`）
- **范围**：仅修改 `focus-tiger/src/ui/HealthShortcutLogPreferenceUI.js`、`focus-tiger/src/ui/MindflowNebulaPreferenceUI.js`、`focus-tiger/src/ui/PracticeImprintCardUI.js`、`focus-tiger/src/ui/CoPracticeContractPanelUI.js`、`focus-tiger/src/ui/CoPracticeGiftArtCardUI.js`；新增单测 `focus-tiger/src/ui/glassBlurDoublePropertyAndPrefPanels.test.js`；未改 `ISSUE_LEDGER.md`。

## 根因

`GLASS_BLUR_CSS`（`glassPanelStyles.js`）本身已是完整属性声明串 `backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)`。上述 5 个文件把它插在 `backdrop-filter: ` 之后（`PracticeImprintCardUI` / `CoPracticeContractPanelUI` 还额外写了 `-webkit-backdrop-filter: ` 前缀），展开后变成 `backdrop-filter: backdrop-filter:blur(8px);…` 这类非法声明，被浏览器整条丢弃，毛玻璃完全失效。

其中 `HealthShortcutLogPreferenceUI` 与 `MindflowNebulaPreferenceUI` 与 Wave 9-G 的 `PresenceFieldPreferenceUI` 完全同构，还叠加：

1. 面板底面用低不透明度 `GLASS_FILL`（0.62），毛玻璃失效后底层右栏文字穿透重影；
2. `.__toggle` 使用 `flex-direction: column`，复选框孤立居中悬在文案上方；
3. 根层 `Z.PANEL`（15）低于同类偏好浮卡 `Z.GLASS_CARD`（18），且缺少 `max-height` / `overflow-y: auto` 的 48px 顶栏净空保护与窄屏居中规则。

## 修复

- 5 个文件统一把双前缀写法改为单条合法独立声明 `${GLASS_BLUR_CSS};`。
- `HealthShortcutLogPreferenceUI` / `MindflowNebulaPreferenceUI`：面板底面改为既有令牌 `GLASS_FILL_STRONG`（0.78）；勾选行改为水平对齐（`flex-direction: row; align-items: flex-start; gap: 10px`），用 `__copy` 容器包裹主标签与说明，复选框 `margin-top: 2px; flex: 0 0 auto`；根层升至 `Z.GLASS_CARD`（零裸数字字面量）；补充 `box-sizing: border-box`、`max-height: calc(100dvh - 112px - safe-area)`、`overflow-y: auto`，并在 `max-width: 600px` 下水平居中。

## 遗留与处理记录

- 既有单测 `focus-tiger/src/ui/HealthShortcutLogPreferenceUI.test.js` 的「uses panel z-index layer」原断言锁定 `z-index: ${Z.PANEL}`；本刀按要求把根层升到 `Z.GLASS_CARD`。经批准（方案 A）已将该断言同步更新为 `z-index: ${Z.GLASS_CARD}`，相关既有单测全部通过。
- `CoPracticeContractPanelUI` 在 `/?product=1` 中经 Preferences 菜单打开时以内嵌形式（`data-pref-sheet-embed="1"`）显示在偏好页里，`preferenceSheetEmbed.js` 对其强制 `backdrop-filter: none !important`，所以内嵌状态下计算值为 `none` 属设计如此；其样式表规则已展开为合法的 `backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)`。

## 验证记录

- 单测：`node --test src/ui/glassBlurDoublePropertyAndPrefPanels.test.js` + 相关既有单测
- 门禁：`check:z-index`、`check:z-index-literals`、`check:z-index-tokens`、`audit:entry-signal-lint`、`docs:check`、`npm run build`
- 三端（`375×812`、`768×1024`、`1280×800`）`/?product=1` 模拟鼠标点击与截图核对 HealthShortcutLog / MindflowNebula / CoPracticeContract 三个面板（模拟测试不等于账本人工验收，未标已验）。
