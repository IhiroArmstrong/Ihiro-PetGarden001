# Home v2 窄窗布局修补 · 证据与说明

**旁支**：`feature/home-v2-narrow-layout`（`0f02e75e` 布局 · `0e90242b` 横幅叠层 · **本补刀** 横幅可读性）

**截图**：[1024×700](../audit/home-v2-narrow-layout-1024x700.png) · [900×640](../audit/home-v2-narrow-layout-900x640.png)

---

## 1 · 1024×700 · Where 底行（未改）

- **既有改法**：Where 卡身 `overflow-y: auto`；矮窗 ≤720px 侧栏内滚；文案右留 72px。
- **截图所见**：**「Come practice once today」** 与累计分钟在卡底完整、无半截裁切。

---

## 2 · 900×640 · 方向横幅（本补刀：可读性）

**问题（上一版截图）**：横幅已在左栏顶、不挡中间寅，但玻璃底过透，与 **Calm** 卡叠在同一竖条，**「updated…」/ Take a look / Not now** 发灰、难辨认。

**本补刀改了什么**（仅 v2 desktop/tablet 带 + `ft-home-v2-direction-banner-visible`）：

| 项 | 改动 |
|---|---|
| 底与边框 | 实心底 **`#fcf9f2`**，关掉 `backdrop-filter`；加深描边与投影，避免底下 Calm 字透上来 |
| 文案 | 略加深字色、字重；窄宽下消息 **占满一行**（`flex-basis: 100%`），按钮换到下一行，不与句子挤在同一糊带里 |
| 按钮 | CTA / Not now 加 **实色底 + 描边**，字重加粗 |
| 与 Calm 错位 | 横幅显示时 `#ft-home-v2-left` **`padding-top: 54px`**，Calm 整体下移，不再与横幅同一叠层抢字 |

**新截图里应清楚看到**：

- 左栏最上方一块 **不透明浅米色条**，整句 **「Today's direction options were updated. Want to take another look?」** 清晰可读；
- 其下 **Take a look**、**Not now** 两个钮边界清楚、字不糊；
- Calm 圆环卡在横幅 **下方**，不与横幅文字叠成一团；中间寅舞台仍不被横幅盖住。

---

## 测试（本会话）

仅 `npm run test:e2e:changed -- e2e/home-v2-narrow-layout-screenshots.spec.js`（几何断言 + 重截 900 PNG）。

全量 smoke/e2e：未跑。
