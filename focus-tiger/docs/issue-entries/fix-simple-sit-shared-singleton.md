---
ledger: SimpleSit 单例：右栏 Sit with Yin 与 Confide 练习桥共用同一个 SimpleSitUI
kind: progress
status: 跟进中
updated: 2026-12-28
---

# fix/simple-sit-shared-singleton

基线：`origin/develop` `19cf76ab6`。未 push、未开 PR、未标已验。

## 根因

- `src/ui/homeLayoutV2RightWire.js` 用模块变量 `rightRailSimpleSit` 懒创建自己的 `createSimpleSitUI({ onLeaveLineWithYin })`。
- `src/ui/ConfideToYinUI.js` 的 `openConfidePracticeBridgeTarget('simple_sit')` 用另一个模块变量 `confideBridgeSimpleSit` 懒创建 `createSimpleSitUI()`。
- `SimpleSitUI.close()` 只把根节点 `hidden = true`，不移除节点。于是从 Confide 桥打开并关闭后，再点右栏 Sit with Yin（此时 `#simple-sit-overlay` 已隐藏，右栏遮挡判断放行），会再挂一个同 id 的 `#simple-sit-overlay` 与 `#simple-sit-title`；反向顺序同理。右栏静坐仍开着时从 Confide 桥打开，也会再叠一层。

## 改动

- 新增 `src/ui/sharedSimpleSitUI.js`：
  - `getSharedSimpleSitUI({ document })`：按 document 用 WeakMap 保存唯一实例，fake-DOM 单测之间互不串扰；根节点所属 document 变化时重建。
  - `setSharedSimpleSitLeaveLineHandler(handler)`：收尾步「Leave a line with Yin」回调归最近一次打开它的入口。右栏打开时登记原回调（关闭静坐并走右栏 Thought Drop 路径）；Confide 桥打开时登记 `null`，回到裸 `createSimpleSitUI()` 原本的冒泡 `simple-sit:leave-line-with-yin` 事件。
  - 共享实例的 `destroy()` 会清掉登记，下次打开只新建一个实例。
- `homeLayoutV2RightWire.js` 与 `ConfideToYinUI.js` 改为走共享实例；右栏在共享实例已打开时仍直接返回，不重开。
- `SimpleSitUI.js` 未改，T138-K1 首次练习收尾提示（`Cmd+Ctrl+Shift+B` + 可选 `.ics`）保持原样。
- `homeLayoutV2RightWire.test.js` 原断言右栏直接 import `createSimpleSitUI`，同步改为断言走 `getSharedSimpleSitUI` 且不再直接 `createSimpleSitUI`。
- 新增 `src/ui/simpleSitSharedSingleton.test.js`：两种先后顺序、开着时另一入口再开、T138-K1 提示、leave-line 回调归属、destroy 后重建、不同 document 隔离。

## 边界

- 未触碰 `homeLayoutV2DesignFreezeSkeleton.js`、冻结 `en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`、T138-K1 journey-log 判断。
- 未做 T136-K1b。

未标已验，待人工确认。
