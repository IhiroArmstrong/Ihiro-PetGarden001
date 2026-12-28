---
ledger: T130-K2 Quiet Room 案头静物新用户 0 珍藏隐藏空槽 + 隐藏开关避让左侧鹦鹉（T47 P2-1）
kind: fix
status: 待合入
updated: 2026-12-28
---

# fix/quiet-room-desk-ornaments-empty-state-and-toggle-placement

分支 `fix/quiet-room-desk-ornaments-empty-state-and-toggle-placement`，基线 `origin/develop` @ `46e266695`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

Testie T47 P2-1：新用户首页案头静物直接露出 3 个空虚线圆槽，「Hide desk keepsakes」开关 rect (342, 223) 压在左侧鹦鹉身上。

## 根因

- 首页挂载 `quietRoomDeskOrnamentsBootstrap.js` 调用 `appendQuietRoomDeskOrnaments` 时没有传 `ownedArtifactIds`；store 把未传 / `null` 视为不限制，放行全部 59 件目录，于是 0 珍藏的新用户也被当成「有可摆放珍藏」，渲染 3 个空槽与开关。
- 开关样式为 `left: 4%; top: 22%`，正好落在舞台左上的鹦鹉区域。

## 改动

- `focus-tiger/src/ui/quietRoomDeskOrnamentsBootstrap.js`：首页挂载默认传入 `ownedArtifactIds: () => []`（当前没有任何记录「已结缘案头珍藏」的存储，真实拥有列表为空）；调用方可通过 `ownedArtifactIds` 或 `overlayOptions.ownedArtifactIds` / `overlayOptions.store` 注入真实列表。
- `focus-tiger/src/core/quietRoomDeskOrnaments.js`：新增只读 `isOwnershipScoped()`，区分「给了拥有列表」与「未传（旧行为：全目录）」。
- `focus-tiger/src/ui/QuietRoomDeskOrnamentsUI.js`：
  - 拥有列表已限定、可摆放珍藏为 0 且 3 槽均未放置时，根节点 `data-desk-empty="true"`，3 个槽位与开关 `hidden` 并 `display: none`，不渲染空虚线圆、不接收点击；未限定拥有列表的独立调用保持旧行为。
  - 拥有 ≥1 件或已放置 ≥1 件时正常显示槽位与开关；隐藏已有摆件后开关仍在，可一键恢复。
  - 开关从 `left: 4%; top: 22%` 移到右下安全区 `right: 4%; bottom: calc(16% + 92px)`，紧贴右侧案几槽位上方，避开左侧鹦鹉、中央阿寅、Begin Practice 与底部 dock；改为暖米毛玻璃次按钮（背景 `rgba(255, 252, 245, 0.78)`、hover `rgba(255, 252, 245, 0.92)`、边框 `rgba(139, 115, 85, 0.28)`、字色 `#2c1f14`）。覆层仍 `pointer-events: none`，未新增 `z-index`。
- 新增 `focus-tiger/src/ui/quietRoomDeskOrnamentsEmptyState.test.js`。

## 未做 / 边界

- 未改 `desktop/*`、`main.js`、`ColdStartSteppedHintStrip.js`、`ConfideToYinUI.js`、`ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
- 后续若接入「已结缘珍藏」存储，只需向 bootstrap 注入真实 `ownedArtifactIds`，有珍藏的用户即恢复显示槽位与开关。
- 未做浏览器截图复核；位置依据 T47 实测 rect 推算。
