---
ledger: 清理合并后对外 EN/JA/ZH 文案中残余的旧品牌名
kind: progress
status: 待合入
updated: 2026-12-28
---

# fix/samatia-brand-residual-locale-slice

分支 `fix/samatia-brand-residual-locale-slice`，基线 `origin/develop` @ `46e266695`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

Testie T53 在只读源码里看到 `JOURNEY_LOG_BACKUP_CONSENT` 的英文底稿仍写 `Focus Tiger’s cloud`，并怀疑若干切片在合并后仍露出旧品牌名。核对合并后的最终文案：

- `JOURNEY_LOG_BACKUP_CONSENT`：底稿 `{en,zh,ja}.json` 仍是旧名，但已被 `slices/samatia-display-name.json` 覆盖为 Samatia，合并后不泄露，不重复覆盖。
- `ICS_REMINDER_SUMMARY`（`slices/ics-reminder-export.json`）：EN `Focus Tiger · Sit`、ZH `坐禅小老虎 · 静坐`、JA `Focus Tiger · 静坐`，导出到日历的事件标题仍是旧名。
- `GROWTH_JOURNEY_OVERVIEW`（`slices/growth-journey-stage-explanations.json`）：EN/ZH/JA 均写 `Focus tiger (Samatia)` / `Focus tiger（Samatia）`。
- `HELP_CENTER_ARTICLE_KB_EDU_0005_BODY`（`slices/help-center.json`）：同上。

## 本支修法（Grokie 批准只改前 3 个安全切片）

| 切片 | 键 | 语言 | 修改前 | 修改后 |
| --- | --- | --- | --- | --- |
| ics-reminder-export | ICS_REMINDER_SUMMARY | en | Focus Tiger · Sit | Samatia · Sit |
| ics-reminder-export | ICS_REMINDER_SUMMARY | zh | 坐禅小老虎 · 静坐 | Samatia · 静坐 |
| ics-reminder-export | ICS_REMINDER_SUMMARY | ja | Focus Tiger · 静坐 | Samatia · 静坐 |
| growth-journey-stage-explanations | GROWTH_JOURNEY_OVERVIEW | en / zh | Focus tiger (Samatia) | Samatia |
| growth-journey-stage-explanations | GROWTH_JOURNEY_OVERVIEW | ja | Focus tiger（Samatia） | Samatia |
| help-center | HELP_CENTER_ARTICLE_KB_EDU_0005_BODY | en / zh | Focus tiger (Samatia) | Samatia |
| help-center | HELP_CENTER_ARTICLE_KB_EDU_0005_BODY | ja | Focus tiger（Samatia） | Samatia |

JA 品牌称呼沿用同切片已有的拉丁写法 `Samatia`，并按该切片多数写法在 `Samatia` 与后续假名之间保留空格。

## 保持不动

- `HEALTH_SHORTCUT_INSTALL_HINT`、`HEALTH_SHORTCUT_FIXED_NAME`：快捷指令按固定名称唤起，改名会断开已安装的快捷指令。
- 基础设施域名、内部标识与角色虎称呼。
- 冻结的 `{en,ja,zh}.json` 与 `localeSliceModules.js`。
- `src/core/confide/productKnowledgeCatalog.json` 的 KB 短答仍含 `Focus tiger (Samatia)`，不在本支批准范围内，留待另行决定。
- `src/core/icsReminderExport.test.js` 里的 `'Focus Tiger · Sit'` 只是传给 `buildReminderIcs` 的样例入参，不断言 locale 文案，无需同步。
- cloud `tasteUiCopySlicesFreeze.ts` 只冻结 why-samatia-deck、home-idle-greeting、return-after-gap-welcome、confide-fixed-rule-replies 四个切片，与本支 3 个切片无关。

## 测试

- 新增 `focus-tiger/src/locales/samatiaBrandResidualCleanup.test.js`：合并后的 EN/ZH/JA 中 `JOURNEY_LOG_BACKUP_CONSENT`、`ICS_REMINDER_SUMMARY`、`GROWTH_JOURNEY_OVERVIEW`、`HELP_CENTER_ARTICLE_KB_EDU_0005_BODY` 均不含 `Focus Tiger` / `Focus tiger` / `フォーカス・タイガー` / `坐禅小老虎`，且含 `Samatia`；ICS 标题三语精确等于 `Samatia · Sit` / `Samatia · 静坐`。
