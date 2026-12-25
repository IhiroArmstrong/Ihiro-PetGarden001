---
ledger: 首包任务包 3B：暂隐隐私页里空转的云端 YPE L2 开关（保留元素、同意存储与同步代码），并把偏好设置「账户与支持」里的「备份与恢复」移到该组第一行，同时把入口说明与面板说明改成大白话（EN / ZH / JA）
kind: progress
status: 待合入
updated: 2026-12-25
---

# 设置页收口与本地备份显性化（包 3B，2026-12-25，Asia/Shanghai）

分支 `feat/settings-local-backup-visibility-and-ype-cleanup`，基线 `origin/develop` @ `9da4057ae`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

依据：`focus-tiger/docs/audit/ype-and-local-ai-os-audit-2026-12-25.md` §6.1 第 4 点、§6.2 阶段一第 1 点；`WESTERN_MAC_CONVERSION_ACTION_PLAN.md` 包 3。

## 第 1 项核查：空转云端 YPE L2 开关 / 「Yin 与我的默契」

- 空转云端开关**仍在**：隐私说明页（`OnboardingHintsUI.js` 的 privacy sheet，`#privacy-ype-cloud-personalization-opt-in`，勾选框 `privacy-ype-cloud-personalization-opt-in-toggle`）里有「Improve how Yin keeps you company over time (optional)」。审计指出云端 Pack 同步后零消费，Armstrong 2026-12-25 18:12 拍板首包暂隐。
- 处理：给该开关容器加 `hidden` 与 `aria-hidden="true"`（容器 CSS 未设 `display`，`hidden` 生效）。元素本身、`setYpeCloudPersonalizationConsent`、`onYpeCloudPersonalizationConsentEnabled/Disabled` 与同步代码全部保留，底层数据兼容不动，R2+ 可直接恢复露出。
- 「Yin 与我的默契」：在 `src/` 与 `desktop/` 中检索「默契 / rapport」，没有任何面向用户的设置入口或文案；偏好设置目录 `preferencesCenterCatalog.js` 也没有 YPE / 适应层 / 默契相关行。因此没有冗余项可清理，未硬造改动。把风格、记忆、适应层归拢成「Yin 与我的默契」分区属于后续统一面板工作，本刀不做。

## 第 2 项：本地备份导出 / 导入显性化

- 原位置：偏好设置最后一组「05 · 账户与支持」，排在 newsletter、帮助中心之后，是该组第 3 行。
- 现位置：移到「05 · 账户与支持」第 1 行（newsletter 之前），路由 `local-backup` 不变，仍打开 `LocalPracticeDataPanelUI`。
- 入口说明 `PREF_CENTER_HINT_BACKUP`（`preferences-center.json`）：
  - EN: Save a copy of your practice on this Mac, or restore one
  - ZH: 在这台 Mac 上保存一份练习备份，或从备份恢复
  - JA: このMacに実践の控えを保存、または控えから戻す
- 面板说明 `LOCAL_BACKUP_PANEL_BLURB`：在 `preferences-center.json` 切片里覆盖总账旧句（旧句以「明文 JSON」开头），改为大白话并说明不会上传。未改 `en.json` / `zh.json` / `ja.json`，未碰 `localeSliceModules.js`。
- 未改 `LocalPracticeDataUI.js` 导出 / 导入折叠卡片的交互，未碰 `localStateKeys.js` / `localBackupStorageRegistry.js`。

## 改动文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/OnboardingHintsUI.js` | 修改 | 暂隐隐私页云端 YPE 开关 |
| `focus-tiger/src/core/preferencesCenterCatalog.js` | 修改 | 备份与恢复移到账户与支持第 1 行 |
| `focus-tiger/src/locales/slices/preferences-center.json` | 修改 | 入口说明三语改写；新增面板说明覆盖 |
| `focus-tiger/src/core/preferencesCenterCatalog.test.js` | 修改 | 账户组顺序断言改为新顺序 |
| `focus-tiger/src/core/idleChromeOrchestration.test.js` | 修改 | 3 处偏好菜单顺序断言改为新顺序 |
| `focus-tiger/docs/MENU_CHROME_CENSUS.md` | 修改 | `docs:check` 机器块随偏好菜单顺序同步（仅一行顺序） |
| `focus-tiger/src/ui/settingsLocalBackupVisibilityAndYpeCleanup.test.js` | 新增 | 定向单测 |
| `focus-tiger/docs/issue-entries/feat-settings-local-backup-visibility-and-ype-cleanup.md` | 新增 | 本记录 |

顺序断言只是按新顺序重写，没有删除用例或断言。
