# T156 · Home Layout V2 禅室空间感与比例精修（K1 + K2 合一）

- **Branch**: `feat/t156-home-layout-v2-zen-space-polish`
- **Base**: `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`
- **Date**: 2026-12-29

## 改动摘要（8 项一次收口）

1. **中央无框融入禅室（#5，P0）**：
   - 新增 `focus-tiger/src/ui/homeLayoutV2ZenSpacePolish.js`（由 `homeLayoutV2.js` 接入），移除 `#ft-home-v2-center-stage` 与 `.ft-home-v2-center-stage__face` 的实体框、底色与阴影，使阿寅、`Whenever you are ready.` 与 `Take a Moment` 直接融入 `#ft-zen-space-backdrop` 禅室背景。
   - 更新 `focus-tiger/src/styles/home-zen-lighting.css`，将 4 个时段的 `--ft-zen-lighting-wash` 由矩形 `linear-gradient` 改为无边界柔晕 `radial-gradient`。
   - 拉近 `Whenever you are ready.` 与 `Take a Moment` 的垂直间距，为提示文案增加轻柔无框 `text-shadow` 衬托（保持 20 秒闲置退隐正常）。
2. **右栏 5 卡紧凑化（#3）**：
   - 右栏 5 张功能卡在桌面端由 `flex: 1 1 0`（145px）收敛为 `flex: 0 0 auto; min-height: 92px`（约缩减 36% 高度），改为与左栏一致的暖宣纸毛玻璃，并通过 `createElementNS` 附着极淡细线条 SVG 小图标，不增多余文案，释放右下禅室低几与白瓷瓶呼吸空间。
3. **三栏比例与三层字号（#2 + #6）**：
   - 桌面端左栏 `clamp(236px, 19vw, 272px)`、右栏 `clamp(216px, 16.8vw, 242px)`、统一列间距 `20px`，中央禅室扩展至 854px（1440×900 无横向溢出）；统一 `--ft-v2-type-l1/l2/l3/eyebrow` 三层字号层级。
4. **金色克制（#7）**：
   - 全首页仅 `Take a Moment` 保留主实心暖赭金渐变（`buttonStyles.js`）；左下 `The Quiet Circle` 的 `Sit Together` / `Open circle` / 时长选中态与 `WHERE YOU ARE` 次级按钮统一收敛为共享暖米毛玻璃（`SECONDARY_BTN_BG` / `SECONDARY_BTN_BORDER` / `SECONDARY_BTN_TEXT`），零深褐/冷黑/冷薄荷按钮底色。
5. **左栏 4 卡统一轻量（#4）**：
   - 统一 `Calm` / `TODAY` / `WHERE YOU ARE` / `A quiet reflection` / `The Quiet Circle` 圆角（18px）、内边距（11px 14px）、毛玻璃底色（`rgba(255, 252, 245, 0.64)`）、细边与轻阴影，统一垂直间距为 10px 并理顺 `WHERE YOU ARE` 内部节奏。
6. **底部精致成长路径（#8）**：
   - 桌面端 `#ft-home-v2-journey` 高度由 51px 收缩至 ~38px，轨道改为 2px 细暖线，当前阶段 `.is-here` 增加克制暖金圆点标记，保留 D5 菜单交互与金灯避让契约。
7. **禅室背景空间感微调（#1）**：
   - 更新 `focus-tiger/src/styles/zen-space-backdrop.css` 的 `.ft-zen-space-backdrop__veil` 为轻透径向 + 墙/地垂直微弱层次，使障子门与木质地板低对比度自然透出。
8. **单测与 1440×900 EN/JA 实拍验证**：
   - 新增 `focus-tiger/src/ui/homeLayoutV2ZenSpacePolish.test.js`；双 Node（Node 24 + Node 20）定向单测、`check:bundle-prepush` 与 `test:smoke` 全绿；1440×900 EN/JA 实拍确认无裁切、无重叠、无横向溢出。
