---
ledger: 2026-12-25 首包前用户面付费档名称收口 Samatia Pro
kind: progress
status: 跟进中
updated: 2026-12-25
---

# fix/user-facing-samatia-pro-naming · 用户面「Focus Tiger Pro」收口为「Samatia Pro」

状态：**跟进中**（未标已验，待 Armstrong 确认）。分支 `fix/user-facing-samatia-pro-naming`，基线 `9da4057ae`。未 push、未开 PR。不改 `ISSUE_LEDGER.md` 已有行。

## 改动

| 文件 | 处理 |
|---|---|
| `src/core/companionEntitlement.js` | 只改注释里的产品名，改为 Samatia Pro。常量 `FOCUS_TIGER_PRO_PLAN_ID` 与内部 plan id `focus-tiger-pro` 不动。 |
| `src/core/entitlement/companionAddonSku.js` | 只改注释里的产品名，改为 Samatia Pro。SKU `companion.addon.lifetime` 不动。 |
| `src/core/samatiaUserFacingResidualScan.js` | 新增 `scanSamatiaProDisplayNameResiduals`：遍历 `src/` 与 `desktop/` 的 js/ts/json/html/plist，发现旧付费档显示名（英文旧名与日文片假名旧名）即报出；内部 id `focus-tiger-pro`、`FOCUS_TIGER_PRO_*` 不匹配。三份基础字典 `src/locales/{en,zh,ja}.json` 列为豁免，原因见下。 |
| `src/core/samatiaUserFacingResidualScan.test.js` | 新增 3 条：扫描结果为空；守卫能识别旧写法且不误伤内部 id；三语**合并后**（用户实际看到）的 `SUPPORT_PRO_TITLE` 均为 `Samatia Pro`。 |

## 基础字典未改的原因

`src/locales/en.json`、`zh.json`、`ja.json` 的 `SUPPORT_PRO_TITLE` 仍是旧名底稿。运行时 `i18n.js` 用 `mergeLocalePack` 合并切片，`slices/samatia-display-name.json` 已把三语 `SUPPORT_PRO_TITLE` 覆盖为 `Samatia Pro`，所以用户看到的是新名。

本刀曾把三份基础字典改成 `Samatia Pro`，但 `docs:check` 的 `[locale:slices]` 失败：基础字典是冻结热点，只允许在「单独的总账对齐 PR」里改，且不能和产品代码混在同一个 PR（提示：「总账对齐须单独 PR，不要和功能代码混在一起」）。因此撤回这三处改动。若要把底稿也对齐，需要另开一个只改基础字典（可带测试与 docs）的对齐 PR。

## 保留未改

- 内部存储 / 迁移标识：`focus-tiger-pro`、`FOCUS_TIGER_PRO_PLAN_ID`、`FOCUS_TIGER_PRO_PRICE_DISPLAY`、`focus-tiger.companion-entitlement.v1`。
- `cloud/` 下的注释与 `confirmProSession.test.ts` 里用于断言「不得出现旧名」的历史字符串；`docs/` 历史记录。均不在本刀 `src/` + `desktop/` 范围内，也不是用户面文案。
- `index.html`、`Preferences*`、`LocalPracticeData*` 等在途文件未触碰。

## 只读调研

Founding Member 终身买断（含本地 AI）结账通道调研只读完成，未改 Worker / Stripe 代码，结论随回报给出。
