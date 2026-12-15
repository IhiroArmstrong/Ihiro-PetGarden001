# Home v2 窄窗布局修补 · 证据与说明

**旁支**：`feature/home-v2-narrow-layout`（`0f02e75e` 布局 · `0e90242b` 横幅叠层 · `99cb04be` 横幅可读性 · **本补刀** 900 左栏底部不再被裁）

**截图**：[1024×700](../audit/home-v2-narrow-layout-1024x700.png) · [900×640](../audit/home-v2-narrow-layout-900x640.png)

---

## 1 · 1024×700 · Where 底行（未改）

- **既有改法**：Where 卡身 `overflow-y: auto`；矮窗 ≤720px 侧栏内滚；文案右留 72px。
- **截图所见**：左栏 **Calm** 仍在；**「Come practice once today」** 在卡底完整、无半截裁切。本补刀的收紧只在方向横幅显示、且视口高度 ≤720px 时生效，1024 这张没有横幅，不受影响。

---

## 2 · 900×640 · 方向横幅保持不透明可读，左栏不再下推

**问题（`99cb04be` 截图）**：横幅已改成不透明浅米色，字能看清；但为了让 Calm 露在横幅下面，左栏加了 `padding-top: 54px`，Where 卡底部说明被裁掉。

**本补刀改了什么**（去掉那条 54px；收紧只加在 `ft-home-v2-direction-banner-visible` 且 `max-height: 720px`）：

| 项 | 改动 |
|---|---|
| 左栏位置 | 删除横幅显示时 `#ft-home-v2-left` 的 `padding-top: 54px`，左栏回到原来的顶边 |
| 横幅 | 仍是实心底 `#fcf9f2`。矮窗且横幅显示时，内边距、行距和按钮略收，横幅底边停在 TODAY 上方 |
| Where 底部 | 同一条件下，Where 卡底内边距、卡身上下内边距、详情间距收紧，让底部说明完整落在卡内 |

**新截图里应清楚看到**：

- 左栏最上方一块 **不透明浅米色条**，整句 **「Today's direction options were updated. Want to take another look?」** 清晰可读；
- 其下 **Take a look**、**Not now** 两个钮边界清楚；
- 横幅下面的 **TODAY** 完整露出。Calm 在横幅后面，这是不再把整列往下推、从而保住左栏底部的取舍；
- Where 底部 **「You are on the line of minutes you have sat on this device.」**、**「This line follows sitting minutes on this device. It is not how Yin looks.」**，以及再下一行 **「Come practice once today」** 都完整，没有半截；
- 中间寅舞台仍不被横幅盖住。

---

## 测试（本会话）

仅 `npm run test:e2e:changed -- e2e/home-v2-narrow-layout-screenshots.spec.js`（2 passed，重截 900 PNG）。1024 截图保持分支上原文件。

全量 smoke/e2e：未跑。未推送，未开 PR。
