---
ledger: 首包前必做 #06b · 对外展示文案 Badge / Badges 统一为 Keepsake / Keepsakes
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/copy-unify-badge-to-keepsake（2026-12-27，Asia/Shanghai）

分支 `feat/copy-unify-badge-to-keepsake`，基线 `origin/develop` `4af7ea3de`。Armstrong 2026-12-27 15:43 拍板的首包前必做项 #06b。未 push、未开 PR、未标已验。

## 口径

- EN：`Badge` → `Keepsake`，`Badges` → `Keepsakes`（按语境保留大小写与单复数）。
- ZH：徽章类收藏统一为「同行珍藏」；练习印记（Practice marks）语境用「成长珍藏」。
- JA：`バッジ` 与作徽章义的 `徽章` 统一为「記念の品」。
- 「勋章印记 / 勲章の印」（Practice Imprint 页签名）不是「徽章」，未改。提示小圆点（onboarding hint badge）、`Suggested` 角标等键名含 badge 但展示文案不含该词，未改。

## 改动

- 新增 `src/locales/slices/keepsake-copy-unification.json`：覆盖只存在于冻结总表 `en/zh/ja.json` 的 11 个键（`FOCUS_CIRCLE_IDENTITY_BADGE_LABEL`、`TIP_BADGES_EMPTY`、`TIP_BADGES_CARD_NOTE`、`TIP_BADGES_DOWNLOAD_HINT`、`TIP_BADGES_DOWNLOAD_ONE`、`SANCTUARY_BADGES_DOWNLOAD_HINT`、`SANCTUARY_BADGES_DOWNLOAD_ONE`、`SANCTUARY_BADGES_CARD_NOTE`、`SUPPORT_TEA_BENEFIT_3`、`LOCAL_DATA_CAT_TIP_KINDNESS_BADGES`、`LOCAL_DATA_CAT_SANCTUARY_BADGES`）。总表本身未改。
- 直接更新已有切片：`slices/help-center.json`（11 个条目的 EN/ZH/JA）、`slices/menu-row-hints.json`（`MENU_ROW_HINT_PRACTICE_MARKS`）、`slices/practice-marks-panel.json`（ZH `PRACTICE_MARKS_PANEL_DOWNLOAD_HINT`）。
- `src/core/confide/productKnowledgeCatalog.json`：Yin 会朗读的 `shortAnswerEn` 中的 badge 同步改为 keepsake（KB-FUNC-0028 / 0035 / 0036 / EDU-0006 / 0063，以及 HELP-BADGE-NOT-COIN，后者须与帮助中心英文正文一致）。检索关键词保留 badge / 徽章，用户沿用旧说法仍能命中。
- `src/ui/` 与 `src/core/` 没有硬编码的用户可见 Badge 文案，全部经 `t()` 读取，因此未改产品代码。
- 同步测试断言（不减断言数）：`idleBadgePackButtonsExecutable.test.js`、`helpCenterCatalog.test.js`、`confideProductKnowledge.test.js`。
- 新增回归守卫 `src/locales/keepsakeCopyUnificationGuard.test.js`。

## 未改动

存储键、代码标识符、文件名、CSS class、`data-testid`、事件名、图片资源名；`en.json` / `zh.json` / `ja.json`；`localeSliceModules.js`（生成文件，不提交）；`marketing-site/`；`public/ui/support/yin-badges/`；`ISSUE_LEDGER.md`。

## 验证

相关定向单测（含新守卫、jaCopyGuards、jaLocaleSlicesParityGuard、samatiaUserFacingResidualScan）在 Node 24 与 Node 20 下均为 300/300 通过。未做浏览器点击走查。
