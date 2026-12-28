---
ledger: 日历导出 .ics 文件名与 PRODID 旧品牌残留收口为 Samatia（Testie T59 P2-1）
kind: progress
status: 跟进中
updated: 2026-12-28
---

# 日历导出文件名与 PRODID 收口为 Samatia

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `origin/develop` `3b0bf4154`，分支 `fix/ics-calendar-export-brand-samatia`。

## 现象

Testie T59 在 `R1-S5` 日历导出里看到：导出日历提醒时，下载文件名仍是 `focus-tiger-sit.ics`，文件内 `PRODID` 仍是 `PRODID:-//Twinsology//Focus Tiger Reminder//EN`。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/ReminderPreferenceUI.js` | 下载文件名 `focus-tiger-sit.ics` → `samatia-sit.ics` |
| `src/core/icsReminderExport.js` | `PRODID:-//Twinsology//Focus Tiger Reminder//EN` → `PRODID:-//Twinsology//Samatia Reminder//EN`（组织段 `Twinsology` 是公司名，保留） |
| `src/core/icsCalendarExportBrandSamatia.test.js` | 新增独立守卫单测：文件名恰为 `samatia-sit.ics` 且源码不再含 `focus-tiger-sit.ics`；生成的 `PRODID` 恰为 Samatia 且不含 `Focus Tiger`；UID 前缀保持不变 |

未改任何已有测试。

## UID 前缀保留说明

`buildIcsReminderUid` 生成的 `focus-tiger-reminder-sit-<host-or-app>@local` 保持不变。`docs/task-briefs/task-ics-reminder-export.md` 约定同一用户重复导出保持同一 UID、`SEQUENCE` 每次 +1，日历客户端按 UID 识别同一事件并更新。改 UID 前缀会让已经导入旧文件的用户再次导出时多出一条重复提醒。UID 不在日历界面上作为品牌文案展示，因此按既有去重契约保留，并用守卫单测固定。

## 未触碰

- `src/locales/slices/ics-reminder-export.json`（`SUMMARY` 文案在另一在途分支收口）
- `e2e/in-app-reminder.spec.js` 第 333 行的 `test.info().outputPath('focus-tiger-sit.ics')` 只是测试运行器保存下载内容的本地路径，不是下载文件名；该用例只断言 `suggestedFilename()` 匹配 `/\.ics$/`，不受本次改名影响
- `desktop/*`、`cloud/*`、`ja.json`、`localeSliceModules.js`、`main.js`
- 桌面深链协议 `focus-tiger://app/` 属于系统协议注册，不在本刀范围

## 验证记录

- 双 Node 定向单测（Node v24.24.0 与 v20.20.2）：新增守卫 + `icsReminderExport.test.js`、`ReminderPreferenceUI.test.js`、`kbIdleChromeSceneDispatchAndReminderIcsEdgeGuard.test.js`、`localStateKeys.test.js` 及其余引用 `ReminderPreferenceUI` / `icsReminderExport` 的单测，共 13 个文件 172 个用例，两个版本均 172/172 通过，0 失败，0 跳过。
- 7 项仓库门禁全绿：`docs:check`、`rules:doc-check`、`queue:check`、`tasks:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`copyright:header-check`。
- 不标已验，不替 Armstrong 拍板。模拟通过 ≠ 账本人工验收通过。
