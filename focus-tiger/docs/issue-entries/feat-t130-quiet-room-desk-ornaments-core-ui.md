---
ledger: T130 Quiet Room 案头摆设（1–3 件珍藏入室）独立核心与展示组件
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/t130-quiet-room-desk-ornaments-core-ui

分支 `feat/t130-quiet-room-desk-ornaments-core-ui`，基线 `origin/develop` @ `22ebfd5dd`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

Armstrong 2026-12-28 拍板 T130：Quiet Room 案几 / 窗台设 3 个固定摆设槽位，最多摆 1–3 件已结缘器物。本支只做独立核心模块与独立展示组件，不接线 `main.js`，不新增存储键；持久化键等第 18 批 `T126-K1` 合入后再挂。

## 本支改动（仅新增 6 个文件）

- `focus-tiger/src/core/quietRoomDeskOrnaments.js`：纯核心，零 DOM、零浏览器存储。
  - 固定 3 槽：`desk-left`（案几左席，slot 0）、`desk-right`（案几右席，slot 1）、`windowsill`（窗台远席，slot 2）；槽位可用 index 0/1/2、数字字符串或语义 id。
  - 状态 `{ visible: true, slots: [null, null, null] }`。
  - `createQuietRoomDeskOrnamentsStore({ adapter, initialState, resolveArtifact, catalogResolver, ownedArtifactIds })`：默认按 `porcelainCollectionCatalog.js` 校验器物 id；可注入目录解析器与已结缘列表（数组、Set 或函数）。
  - 去重：同一器物放到新槽时自动从原槽清空。
  - API：`getState`、`getResolvedSlots`、`setSlotArtifact`、`clearSlot`、`clearAllSlots`、`setVisible`、`toggleVisible`、`subscribe`（返回取消函数）、`isArtifactAllowed`、`setOwnedArtifactIds`。
  - 持久化：注入式 `{ load(), save(state) }`，默认 `createMemoryDeskOrnamentsAdapter` 纯内存；坏数据经 `normalizeDeskOrnamentsState` 兜底（未知 id、重复 id 丢弃），适配器抛错不影响内存状态。
- `focus-tiger/src/ui/QuietRoomDeskOrnamentsUI.js`：独立展示组件。
  - 导出 `createQuietRoomDeskOrnamentsOverlay(options)` 与 `appendQuietRoomDeskOrnaments(container, options)`（同一容器重复挂载返回已有控制器）。
  - 控制器 `{ element, store, refresh, setDaylightPeriod, getDaylightPeriod, openSlotPicker, destroy }`。
  - 覆层 `position: absolute; pointer-events: none`，仅槽位、开关与选择浮层 `pointer-events: auto`；三个槽位分别贴左下、右下与右侧窗台，避开画面中央的阿寅与底部主按钮；不使用 `position: fixed`。
  - 器物图片显式 `filter: none`，原色呈现。
  - 昼夜：`daylightPeriod` 选项、`setDaylightPeriod(period)`，或只读 `#ft-zen-space-backdrop` / `document.documentElement` / `document.body` 的 `data-circadian-period`（T125：morning / midday / evening / night），都没有时按本地时钟 `resolveCircadianPeriod`。只改变底座柔影与环境微光，不改图片滤镜。
  - 交互：总显隐开关；点击槽位打开暖纸毛玻璃选择浮层，可选一件已结缘器物或清空该槽。纯 `createElement` + `textContent`，幂等注入一份 `<style>`，支持 `prefers-reduced-motion: reduce`，`destroy()` 解绑监听、订阅与观察器并移除节点。
- `focus-tiger/src/locales/slices/quiet-room-desk-ornaments.json`：EN / ZH / JA 三语，槽位名、显隐开关、选器物、清空单槽、空槽、选择浮层与无障碍标签。Keepsake / 同行珍藏 / 成长珍藏 / 記念の品 口径，英文无宗教词。
- `focus-tiger/src/core/quietRoomDeskOrnaments.test.js`、`focus-tiger/src/ui/QuietRoomDeskOrnamentsUI.test.js`：定向单测。

## 未做

- 未接线首页，未改 `main.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`FocusCoinsPanelUI.js`。
- 未写入任何 `localStorage` 键。
