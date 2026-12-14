# Home v2 窄窗布局修补 · 证据与说明

**旁支**：`feature/home-v2-narrow-layout`（`0f02e75e` 起 + 本补刀）

**截图**：[1024×700](../audit/home-v2-narrow-layout-1024x700.png) · [900×640](../audit/home-v2-narrow-layout-900x640.png)

## 1 · 1024×700 Where 底行（本补刀不改逻辑）

- **怎么改**：Where 卡身可纵滚；矮窗 ≤720px 侧栏可内滚；文案右留 72px。
- **截图所见**：**「Come practice once today」** 与累计分钟在卡底 **完整**，无半截裁切。

## 2 · 900×640 方向横幅

- **怎么改**：横幅锚 **左栏顶**；`show()` 时 `ft-home-v2-direction-banner-visible` 把 `#ui-overlay` 提到 z15，避免被 z12 左栏盖住。
- **截图所见**：左栏上缘见 **「Today's direction options were updated. Want to take another look?」**；横幅不压中间寅 / Begin Practice。

## 测试

本会话仅 `e2e/home-v2-narrow-layout-screenshots.spec.js`（含横幅几何断言）。
