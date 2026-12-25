---
ledger: 2026-12-25 人机共修滞后计划文档状态对齐
kind: progress
status: 跟进中
updated: 2026-12-25
---

# docs/co-practice-status-alignment

状态：**跟进中**（未标已验）。基线 `origin/develop` `39190f77ae400342bcfdb4ae2f739be63b6ba942`。仅文档状态对齐；未改产品代码，未改 `ISSUE_LEDGER.md` 已有行，未改 `TEST_TRACKER.md`。

原先合在 `docs/co-practice-status-alignment`（`923395b07`）的改动，因 `queue:check` 与 `tasks:check` 不能同批通过，已拆成两个独立提交。本片随包 3B。

## 拆包

- **包 3A** `docs/co-practice-governance-alignment`：`GLOSSARY.md`、`CO_PRACTICE_POSITIONING.md`、`task-entries/t70-user-set-desk-start-anchor.md`、`task-entries/t107-adaptive-next-practice.md`。
- **包 3B** `docs/co-practice-inventory-alignment`：功能大盘点表 xlsx、`ledgie-feature-inventory-refresh-2026-12-21.md`、`task-entries/growth-journey-your-focus.md`、本 issue-entry。
- **`TASKS.md` 本批不动。** 等上述 `task-entries/` 合入后，另开独立的 `TASKS.md`-only PR，统一 `tasks:assemble`。本提交没有改 `TASKS.md`。

## 包 3A 内容

- `focus-tiger/docs/CO_PRACTICE_POSITIONING.md`：§3 将 T70 从「未实现 · 搁置 · Brief 待点头」改为已实现（#2380，2026-12-21）。T73 两刀原本已写已实现，保持。补一行 T107 按体验选下一练：已实现（#1988）。文末新增 §7，登记 2026-12-25 17:16 Armstrong 拍板：无需额外用户同意弹窗；废除禁止本机日记进入生成等阻碍共修闭环的旧红线；本地模型维持 Gemma（约 4.2 GB）。并注明基线上 `GROWTH_JOURNAL_MAY_ENTER_GENERATION` 仍为 false，接线由后续实现刀落地。
- `focus-tiger/docs/GLOSSARY.md`：T70 行及同义索引、口令段改为 #2380 已合；T68 行及同义索引、口令段改为已合 develop、出卡开关开（#1490 运行时，#1735 开关开）；第 350 行附近 T107 不再写「确无实现 PR」，改为 #1988 已合。
- `focus-tiger/docs/task-entries/t70-user-set-desk-start-anchor.md`：从「搁置 · 可选 · Brief 待点头」改为已合 #2380。
- `focus-tiger/docs/task-entries/t107-adaptive-next-practice.md`：删去「T70 开桌锚点未合入故不展示」。

## 包 3B 内容

- `focus-tiger/docs/user-journey/ledgie-feature-inventory-refresh-2026-12-21.md`：F-166 不再写搁置；F-138 不再写「仅计划·Brief 待点头」。
- `focus-tiger/docs/user-journey/Samatia-功能大盘点表-含四层用户旅程映射-2026-12-22.xlsx`：内部总表、新用户总表、Layer3 中 F-166 状态改为「已上线」，F-138 状态改为「已上线」；同步改正仍写搁置/计划/Brief 待点头的说明句。只改目标单元格文字，样式表与其余 sheet 的 XML 保持原样。
- `focus-tiger/docs/task-entries/growth-journey-your-focus.md`：从「进行中 · 刀 3」改为已合入（K1 #2288、K2 #2294、刀 3 #2304）。`TASKS.md` 里对应段落要等后续独立拼装才会更新。

## 生产 Worker 结账只读探测

公开 GET/OPTIONS 无法区分旧 410 闸与已恢复结账，因为非 POST 在闸门之前就返回 405。空体 POST 在恢复后的处理函数里会创建 Stripe Checkout Session，因此未发送 POST。未改 `INFRA_SNAPSHOT.md`。

## 状态

待 CI 与人工确认；未标已验。
