# fix-presence-field-panel-glass-layout-and-clearance

- **类型**：产品视觉与布局修复（Wave 9-G）
- **状态**：跟进中（模拟测试不等于账本人工验收，未标已验）
- **基线**：`origin/develop`（`87faf838`）
- **范围**：仅修改 `focus-tiger/src/ui/PresenceFieldPreferenceUI.js`，新增单测 `focus-tiger/src/ui/PresenceFieldPreferenceUI.test.js`，未改 `ISSUE_LEDGER.md`。

## 根因

在 `/?product=1` 的 `768×1024` 与 `1280×800` 视口补扫中，打开 `PresenceFieldPreferenceUI`（Presence Field 偏好浮卡）时出现三处叠加问题：

1. **毛玻璃声明语法非法导致背景完全失焦、右栏文字穿透重叠**：`PresenceFieldPreferenceUI.js` 误写了 `backdrop-filter: ${GLASS_BLUR_CSS};`，而 `GLASS_BLUR_CSS` 本身已是完整属性声明串（`backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)`），展开后被浏览器整条丢弃；叠加低不透明度 `GLASS_FILL`（0.62）直接盖在 Home Layout v2 右栏（Guided meditation / Sit with a question）上，导致底层卡片文字穿透并与面板标题、按钮重影碰撞。
2. **勾选框行误用纵向布局**：`.presence-field-pref__toggle` 使用 `flex-direction: column`，使 `<input type="checkbox">` 孤立居中悬在文案上方，未能与标签左对齐并排（偏离 `AlwaysOnTopPreferenceUI` / `InputRhythmPreferenceUI` 的标准水平行布局）。
3. **层级与安全高度缺口**：根容器使用 `Z.PANEL`（15，低于同类偏好浮卡的 `Z.GLASS_CARD` 18），且面板缺少 `max-height` / `overflow-y: auto` 48px 顶栏净空保护与窄屏居中规则。

## 修复

- 将 `backdrop-filter: ${GLASS_BLUR_CSS};` 改为合法的独立声明 `${GLASS_BLUR_CSS};`，并将浮卡底面提升为既有玻璃令牌 `GLASS_FILL_STRONG`（0.78），彻底消除右栏文字穿透重影。
- 将勾选框与文案包裹体 `presence-field-pref__copy`（含主标签与说明）改为水平对齐（`flex-direction: row; align-items: flex-start; gap: 10px`），使复选框紧贴首行文案左侧。
- 将根层级提升至既有令牌 `Z.GLASS_CARD`（18，零裸数字字面量），补充 `max-height: calc(100dvh - 112px - safe-area)` 与 `overflow-y: auto` 保障 48px 顶栏净空，并在 `max-width: 600px` 下水平居中。

## 验证记录

- 单测：`node --test src/ui/PresenceFieldPreferenceUI.test.js`
- 门禁：`check:z-index`、`check:z-index-literals`、`check:z-index-tokens`、`audit:entry-signal-lint`、`docs:check`、`npm run build`
- 三端（`375×812`、`768×1024`、`1280×800`）`/?product=1` 模拟鼠标点击与截图核对（模拟测试不等于账本人工验收，未标已验）。
