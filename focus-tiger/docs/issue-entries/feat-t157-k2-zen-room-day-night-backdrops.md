---
ledger: T157-K2 三间默认禅室日/夜底图升级 + 昼夜平滑交叉淡入淡出
kind: progress
status: 待合入
updated: 2026-12-30
---

# feat/t157-k2-zen-room-day-night-backdrops · T157-K2 禅室日/夜底图

分支 `feat/t157-k2-zen-room-day-night-backdrops`，基线 `origin/develop` `2d4fe8ff2`。未 push、未开 PR、未标已验。

## 底图

- 3 间默认禅室（preset-1 素室青瓷、preset-2 静室茶寮、preset-3 云雾庭檐）各升级为「日间窗光版 + 夜间暖灯版」，共 6 张 1280×720 WebP。
- 原路径 `public/images/zen-backdrops/zen-room-{1,2,3}.webp` 保留为日间版（兼容已有引用）；新增 `zen-room-{1,2,3}-night.webp`。
- 构图：中央地面留空，左右两侧安静低对比；夜间为暖色纸灯笼光，窗外带柔和暮蓝，不是死黑。
- 6 张合计 452,178 字节；替换前 3 张合计 121,754 字节，净增约 330 KB。

## 接线

- `zenSpaceBackdropCatalog.js`：预设新增 `daySrc`（= 原 `src`）与 `nightSrc`；新增 `resolveZenSpaceBackdropPhase`、`getZenSpaceBackdropDaySrc`、`getZenSpaceBackdropNightSrc`、`resolveZenSpaceBackdropSrcForPeriod`。未知或缺失时段回落为日间。
- 新增 `src/ui/zenSpaceBackdropDayNight.js`，由 `zenSpaceBackdropBootstrap.js` 在 `mountZenSpaceBackdrop()` 之后调用。夜间图层 `.ft-zen-space-backdrop__night` 放进既有 `.ft-zen-space-backdrop__daylight` 内（底图之上、veil 之下），根节点子节点顺序不变。
- 用 MutationObserver 监听 `#ft-zen-space-backdrop` 上既有的 `data-circadian-period` / `data-follow-daylight` / `data-mode`，并在初始化时同步一次。evening / night 时根节点写 `data-night-backdrop="true"`，夜间图层 opacity 0→1，2 秒过渡。
- 自定义上传（`data-mode="custom"`）与「Follow daylight」关闭时，夜间图层始终隐藏，表现与原来一致。
- `prefers-reduced-motion: reduce` 下夜间图层 `transition: none`。没有新增 `position: fixed` 元素。
- 不写存储、不新增 localStorage 键、不改 `ZenSpaceBackdropUI.js`、`main.js`。

## 本地验证

- 定向单测（zenSpaceBackdropDayNight + zenSpaceBackdropUI + zenSpaceBackdrop + circadianDaylight + quietRoomPostcardExport）：Node 24.24.0 与 Node 20.20.2 均 69/69。
