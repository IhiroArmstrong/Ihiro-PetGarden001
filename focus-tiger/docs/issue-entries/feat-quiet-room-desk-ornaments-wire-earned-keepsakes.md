---
ledger: Quiet Room 案头静物首页挂载接入真实已获得珍藏
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/quiet-room-desk-ornaments-wire-earned-keepsakes

分支 `feat/quiet-room-desk-ornaments-wire-earned-keepsakes`，基线 `origin/develop` @ `3b0bf4154`（含 `4ca2245de` / #2811）。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

#2811 为修复新用户 0 珍藏露出空槽，把首页挂载默认 `ownedArtifactIds` 设为 `() => []`，并注明「当前没有任何记录已结缘案头珍藏的存储」。本支把默认列表接到用户真实已获得 / 已结缘的珍藏记录。

## 真实来源核查

- 案头目录 `quietRoomDeskOrnaments.js` 以 `porcelainCollectionCatalog.js` 的 59 件瓷器 id（`porcelain.<series>.<日期-编号>`）为可摆放器物；瓷器展示架是只读全量展示，没有任何按件记录「已拥有」的存储键。
- 现有真实获得记录：
  - Yin's Collections 用寅币结缘的案头雅物：`focus-tiger.focus-coins.v1` → `ownedIds`（只取实物雅物：`space.*`、`yin-accent.*`、`badge.rare.quiet-pebble`、`bundle.sumeru-seat`、`collection.porcelain.qing-vase`、`collection.bronze.ritual-vessel`；同行称号与挥手不算案头器物）。
  - Sanctuary 珍藏徽章：`focus-tiger.sanctuary-entitlement.v1` → `badgeIds`。
  - 请茶 / 免费同行徽章：`focus-tiger.tip-jar.v1` → `badgeIds`。
  - 练习纪念印：`focus-tiger.practice-imprint.v1` → `awardedIds`。
- 产品内没有为「获得珍藏」派发的 DOM 事件；`storage` 事件只跨文档触发。

## 本支改动

- 新增 `focus-tiger/src/core/quietRoomEarnedKeepsakes.js`：只读、异常安全。
  - 只调用 `getItem` 读取上述 4 个既有键，不新增存储键、不写入。
  - 汇总去重后的真实已获得珍藏；未知、非字符串、越界 id 丢弃；存储缺失、为空或 JSON 损坏时按空处理。
  - 映射到案头目录：已获得 id 本身是瓷器目录 id 时原样保留；其余每 1 件真实已获得珍藏按目录顺序解锁 1 件可摆放瓷器，上限为目录件数。
  - 0 件已获得 → `[]`，不补默认器物。
  - 说明：瓷器目录目前没有逐件拥有账本，因此这里采用「每获得 1 件珍藏解锁 1 件可摆放瓷器（按目录顺序）」的对应规则；若后续产品定义逐件对应关系，只需改这一个映射函数。
- `focus-tiger/src/ui/quietRoomDeskOrnamentsBootstrap.js`：
  - 默认 `ownedArtifactIds` 改为 `() => listQuietRoomEarnedDeskArtifactIds(storage)`（沿用 bootstrap 的 `storage` 选项，否则取 `localStorage`）。
  - 调用方显式传入 `ownedArtifactIds`，或 `overlayOptions.ownedArtifactIds` / `overlayOptions.store` 时仍优先使用注入值。
  - 新增 document 级 `visibilitychange` / `focusin` / `click` / `keyup` 监听，在同页获得珍藏后的交互或回到页面时重新读取并刷新案头显隐；`destroy()` 统一解绑。window 仍只保留原有 `storage` 监听。
- 新增 `focus-tiger/src/core/quietRoomEarnedKeepsakes.test.js`、`focus-tiger/src/ui/quietRoomDeskOrnamentsEarnedWiring.test.js`。

## 边界

- 未改 `QuietRoomDeskOrnamentsUI.js`、`quietRoomDeskOrnaments.js`、`desktop/*`、`neuralTts*`、`src/locales/*`、`localeSliceModules.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`ISSUE_LEDGER.md`。
- 案头摆放状态仍是组件默认内存态（持久化键尚未接线），刷新后已获得珍藏会重新解锁案头与开关，但已摆放的槽位不会跨刷新保留。

## 验证

- Node v24.24.0 与 v20.20.2：新增 2 个测试文件 + `quietRoomDeskOrnaments*` + `keepsakeArtifactSeries*` + `sanctuaryBadges` + `practiceBadgeAward` + `porcelainCollectionCatalog` + `jaCopyGuards` + `samatiaUserFacingResidualScan`，109/109。
