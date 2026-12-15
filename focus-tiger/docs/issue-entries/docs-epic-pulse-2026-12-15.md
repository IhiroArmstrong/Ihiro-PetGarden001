---
ledger: Epic 脉搏 2026-12-15：完整功能点清单入库 + T112–T117 登记 + Phase 2 文档对齐
kind: progress
status: 跟进中
updated: 2026-12-15
---

# Epic 脉搏 · 2026-12-15（Asia/Shanghai）

> **上一拍**：2026-12-02（[`EPIC_COVERAGE_AUDIT.md`](../EPIC_COVERAGE_AUDIT.md) 2026-12-02 增补 · PR [#1953](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1953)）。  
> **全量 Epic 存量审计**：2026-09-16（[`EPIC_COVERAGE_AUDIT.md`](../EPIC_COVERAGE_AUDIT.md) 正文，不重扫 600+ PR）。  
> **完整功能点清单**（本拍写入仓）：[`planning/complete-feature-list-2026-12-15.md`](../planning/complete-feature-list-2026-12-15.md)。

口径：术语表「已完成」= 队列状态，**≠** 你在固定验收环境亲口点过。本文件与清单均不把未点验项写成已验。

## 对照尖端

| 标记 | SHA | 说明 |
|---|---|---|
| 清单基准 | `41c74b0c` | 2026-12-14 合入 #2073 之后；完整清单按此快照核对 |
| 脉搏核对 develop | `cf4c0317` | 相对 `41c74b0c` 窗口内仅合入 [#2075](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2075)（`SCENARIO_TESTS.md` 核对日期一行）；**功能点集合不变** |
| 上次脉搏 develop | `8ab95d61` | 2026-12-02 增补记载（#1944） |

## 开放 Epic 目录

仍为 **31** 条开放 `type:epic`（#627–#647、#742、#792、#793、#888、#933、#1495–#1499），与 [`planning/task-lines-issue-map.md`](../planning/task-lines-issue-map.md) 一一对应。**不**新开第 32 条 Epic。表行 #16 仍并入 #634。

## 窗口内合入 develop 的 PR

自 2026-12-02 至清单基准 `41c74b0c`：**119** 条（含流程 / 依赖 / 测试类；完整表见清单 §7）。

### 正文带规范 `Closes` / `Relates to` 任务线（本拍点名 10 条）

| PR | 摘要 |
|---|---|
| [#2051](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2051) | Confide Thought Drop · Electron 开 / Web 关 |
| [#2031](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2031) | T117 SYSTEM-MAINT 发布 API 与收件箱置顶 |
| [#2023](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2023) | T116 系统维护消息 Brief |
| [#2014](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2014) | T113 发版入站 |
| [#2013](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2013) | T113 默认开事件接线 |
| [#2010](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2010) | T113 收件箱 + H-94 |
| [#2007](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2007) | T112 站内通知中心 Brief |
| [#1987](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1987) | 主窗 minWidth 520 |
| [#1977](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1977) | Preferences 返回栈 pr-smoke（11/27 15/16/22） |
| [#1958](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1958) | 11/27 单 3 音符面板原话 e2e |

### 不计入「规范挂线」的观察（本拍只记录，不回改 PR）

| PR | 原因 |
|---|---|
| [#2070](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2070) | 正文写明不写 `Closes` |
| [#2039](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2039) | 正文写明不写 `Closes` |
| [#2017](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2017) | 标题含 T114，正文未挂 Epic |
| [#2018](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2018) | 标题含 T115，正文未挂 Epic |

## 术语表补登记（T112–T117）

本拍在 [`GLOSSARY.md`](../GLOSSARY.md) / [`SCHEDULING_GLOSSARY.md`](../SCHEDULING_GLOSSARY.md) 登记 **T112–T117**；**不**登记 T118。首页 v2 交付仍**主挂 #793**（不占 T118、不开新 Epic）。修订历史见 `GLOSSARY_CHANGELOG.md` / `SCHEDULING_CHANGELOG.md`。

| 代号 | 内容 | 开发 / 文档 | 来源 PR |
|---|---|---|---|
| T112 | 站内通知中心 Brief | Brief 已合 · 未点验 | #2007 |
| T113 | 收件箱、事件接线、发版入站 | 已进版本待点验 | #2010 · #2013 · #2014 |
| T114 | Newsletter digest 云端 + 站内拉取 | 已进版本待点验 | #2017 |
| T115 | 站内消息跨设备云同步 | 已进版本待点验 | #2018 |
| T116 | 系统维护消息 Brief | Brief 已合 · 未点验 | #2023 |
| T117 | 系统维护消息发布与收件箱置顶 | 已进版本待点验 | #2031 |

## 切片 · 2026-12 首包手测（11/27 二十六行原话）

**不进** GitHub [#793](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/793) Epic 正文。母清单：[`docs-handtest-2026-11-27-po-2026-12-02.md`](./docs-handtest-2026-11-27-po-2026-12-02.md) · [`docs-handtest-2026-11-27-ledger.md`](./docs-handtest-2026-11-27-ledger.md)。收工条件仍是 26 行全绿且 PO 在固定 QA 树点过；**不得**写成已验。

与 **5173 批量测试** 分开：那一批的工作记录在 [#2077](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2077) / [`docs-handtest-2026-12-14-5173-batch.md`](./docs-handtest-2026-12-14-5173-batch.md)；**本 docs 旁支不改** #2077 正文。

### 已合 develop · 按分挂 Epic（代表 PR）

| Epic | 代表 PR | 范围（人话） |
|---|---|---|
| [#793](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/793) 栖居壳层 | #1961 · #1962 · #1963 · #1960 · #1964 · #1965 · #1967 · #1977 · #1979 · #1980 · #1994 · #1995 | 菜单归类、设置壳与返回栈、收藏分界、订阅行删除、指南针格子、宽屏 Sign in、音符/收藏交互 |
| [#1499](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1499) 进展可视化 | #1962 | 「你在哪里」成长旅程人话 |
| [#632](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/632) Focus Coin & Collections | #1994 | 点音符不关收藏窗 |
| [#639](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/639) Confide | #1966 · #1997 · #1998 | 句子默认只存本机；首包 Confide / 危机单行门闩 |

### 测试与治理旁路（不占上表 Epic 桶）

#1942 · #1948 · #1951 · #1952 · #1955 · #1958 · #1959 · #1992 · #1993 · #1999 · #2000 等（锁原话 e2e / 红先绿后 / 文档锁；见清单 §7）。

## 本拍文档动作（无 `src/`）

- 入库完整清单 · [`planning/complete-feature-list-2026-12-15.md`](../planning/complete-feature-list-2026-12-15.md)
- [`EPIC_COVERAGE_AUDIT.md`](../EPIC_COVERAGE_AUDIT.md) 增加 2026-12-15 增补
- GLOSSARY / SCHEDULING 登记 T112–T117；Phase 2 文档状态对齐 #2036
- [`planning/task-lines-issue-map.md`](../planning/task-lines-issue-map.md) Agent 扇出表 +2 行（首页 v2 · 通知家族）
- **未改** `ISSUE_LEDGER.md` · `TEST_TRACKER.md` · GitHub Issue 正文