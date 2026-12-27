---
ledger: Yin's Collections 未结缘藏品去掉压暗滤镜（Armstrong 2026-12-27 拍板）
kind: fix
status: 待合入
updated: 2026-12-27
---

# Yin's Collections：未结缘藏品不再压暗（2026-12-27，Asia/Shanghai）

分支 `fix/collections-remove-unbonded-dark-filter`，基线 `origin/develop` @ `5cafaa0ad`。不改 `ISSUE_LEDGER.md`。零 Chromium / 零 `npm install`。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 背景

Armstrong 2026-12-27 拍板：`Yin's Collections`（`FocusCoinsPanelUI.js`）里未解锁 / 未结缘藏品被压暗滤镜压成炭黑色（例如 `Silver-gilt openwork lotus censer`），要求彻底去掉，让缩略图和详情大图一律清晰展示原图本色；是否已结缘继续用已有的温和价格 / 解锁条件 / 状态提示区分。

## 改动

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/FocusCoinsPanelUI.js` | 修改 | 删除 `.yin-coin-panel__thumb-img--pending { filter: brightness(0.42) saturate(0.65); }` 与 `.yin-coin-panel__detail[data-state='pending'] .yin-coin-panel__detail-img { filter: brightness(0.5) saturate(0.7); }` 两条规则 |
| `focus-tiger/src/ui/focusCoinsUnbondedArtwork.test.js` | 新增 | 锁定藏品缩略图 / 详情图相关 CSS 规则不再施加 `brightness(<1)`、`saturate(<1)`、`grayscale`、`opacity < 1` 等压暗；同时锁定 pending 状态标记与价格 / Not yet / Bond / 差额提示仍在 |
| `focus-tiger/docs/issue-entries/fix-collections-remove-unbonded-dark-filter.md` | 新增 | 本记录 |

保留：未结缘缩略图仍带 `yin-coin-panel__thumb-img--pending` 类、详情层仍写 `data-state='pending'`（现有 `FocusCoinsPanelUI.test.js` 契约不变），只是这两处不再对应任何压暗样式。价格、`YIN_COIN_NOT_YET`、Bond 按钮、差额说明、已结缘印章均未改。

未触碰：`ui-kit/components/collection-shelf.js` 的 `data-locked` 灰化样式属于 ui-kit 视觉探索组件，文档明确不挂进产品主路径，也不是 `Yin's Collections` 面板，故不在本刀范围。

## 验证

- 定向单测（`FocusCoinsPanelUI.test.js`、`focusCoinsPanel375LayerAndTabs.test.js`、`focusCoinsUnbondedArtwork.test.js`、`focusCoinsDurationHint.test.js`、`td03ClusterDCollectionsBackupPrivacySanctuary.test.js`、`focusCoinsSurface.test.js`、`focusCoinsRedeem.test.js`）：Node 24 54/54，Node 20.20.2 54/54。
- 反向确认：临时还原旧两条滤镜后，新测试按预期失败。
- `npm run check:bundle-prepush` 与 `bundle:pack` 结果见交付回报。
