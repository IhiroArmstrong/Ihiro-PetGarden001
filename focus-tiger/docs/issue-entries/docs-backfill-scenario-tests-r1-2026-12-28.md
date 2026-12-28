# 刷新并增量补录 SCENARIO_TESTS_R1 首包场景台账（2026-12-28）

- 日期：2026-12-28（北京时间）
- 分支：`docs/backfill-scenario-tests-r1-2026-12-28`
- 基准：首次出包 `origin/develop` = `3b0bf4154`；2026-12-28 增量重打基于 `origin/develop` = `fb772ff18`（原提交 cherry-pick 到新基线，仍为单提交）
- 范围：仅改 `focus-tiger/docs/SCENARIO_TESTS_R1.md`，新增本记录。未改产品代码、locale、`ISSUE_LEDGER.md`、`ledgie-unified-architecture-task-queue-2026-12-26.md`、`fixie-bing-mac-acceptance-brief-08-09-2026-12-26.md`。
- 性质：台账回填。所有记录只是模拟点击结论，**模拟通过 ≠ 账本人工验收通过**，未标已验。

## 回填 R1-S1～R1-S12c「最近模拟记录」

依据共享电脑 `/workspace/docs-backfill-2026-12-26/` 下的 Testie 批次报告 `testie-batch-t3*.md`、`t4*.md`、`t5*.md`（报告原件未入仓，文件名按原名引用）。R1-S11a / R1-S11b 的直接实测在 `testie-batch-t28-r1-s11a-s11b-2026-12-27.md`，R1-S12b 的直接实测在 `testie-batch-t29-s12b-and-batch16-verify-2026-12-27.md`；两份同在该目录，但不在上述文件名范围内，文中已注明。

| 场景 | 回填结论 |
|---|---|
| R1-S1 | 部分验证（T5、T5b、T34）；T5b 记录 T52 自评被裁 P1-1；封面、Journey 画面、第二场 Celebrating 未测 |
| R1-S2 | 部分验证（T5、T44、T45、T58b）；摸头、Focusing 中轻触未测 |
| R1-S3 | 部分验证（T39 第 3 步 PASS，T41 Honesty 仅打开 / 关闭）；披毯、补登、桥接未测 |
| R1-S4 | 部分验证（T41 可接受；T39 未验证）；⋯ 菜单 / 倾听耳隐藏 Confide、`?` 简介路径、刷新保持未验证 |
| R1-S5 | 部分验证（T59，基准 `3b0bf4154`）：提醒与 `.ics` 导出功能 PASS，有条件可接受；P2-1 旧品牌文件名与 `PRODID` 已由 `fix-ics-calendar-export-brand-samatia` 打包待推；切标签回流、Flow State、Offline Space、跨日未测 |
| R1-S6 | 可接受（T46 派单范围 PASS）；莲花 `qaLotusBlooms` 对照未验证 |
| R1-S7 | 部分验证（T46 Support 四卡、T52 Art Collection、T55 Stay in touch 入口）；Zen Cinema、A Quiet Line 未测 |
| R1-S8 | 部分验证（T59）：派单口径 T122 阿寅轻抚 + Practice Paper + 莲池 0 朵态 PASS，可接受；本条原文 5 Moments / 披露 / 回顾 / 备份恢复未测 |
| R1-S9 | 部分验证（T4b 面板打开、T37 建圈与断网面板、T37c 成员保留）；双配置加入、在坐、痕迹未测 |
| R1-S10a | 部分验证（T51 My Practices、T52 引导冥想列表）；问候层级、Welcome back 未测 |
| R1-S10b | 部分验证（T3 Inner Mirror、T35c Your Focus / Daily Noticing 持久化）；D5 未测 |
| R1-S11a | 有条件可接受（T28，P1-1 双卡重叠）；T32 #2766 复测不再重叠；刷新保持、时长预选、#2620 / #2632 未测 |
| R1-S11b | 部分验证（T28，Web 范围）；真机生成、次数、升级引导未验证 |
| R1-S12a | 部分验证（T38，Web 不挂横幅属预期）；T47 #2798 小卡对 Privacy 让位 PASS；横幅与生成回复需真机 |
| R1-S12b | 可接受（T29 EN / JA 四卡 PASS，T46 复核）；T60b（基准 `fb772ff18`）#2821 JA Support 四卡「応援とアンロック」、四颗 CTA 46px 齐平单行 PASS；Sanctuary 真机放行未测 |
| R1-S12c | 可接受（T30 PASS） |

## 增量补录

- `R1-S13a`：T125 Quiet Space 昼夜节律光影 + 英文系统 UI 去宗教词。引用 T31、T38、T48。
- `R1-S13b`：T126 Focus Circle 弱网韧性 / 断网文案去重 / 静默鞠躬与余韵。引用 T37、T37c；去重后复测、恢复联网、鞠躬与余韵未测。
- `R1-S13c`：T128–T132（官网 + Why Samatia 新品类定位、Thought Drop 直接放下、Quiet Room 案头静物、T131 朱印明信片、T132 三息快捷键入口）。引用 T36、T36b、T37、T37c、T42、T47、T50、T57。T60b（基准 `fb772ff18`）补记：#2821 JA Why Samatia P1 PASS；#2818 / #2819 有珍藏时案头摆放、右下角开关避让鹦鹉、隐藏态跨重开保留 PASS；选择器被阿寅坐垫盖住的 P1-1 已由 `fix-quiet-room-desk-picker-above-yin-sprite` 修复，打包待合入，修复后尚未复测。
- `R1-S13d`：#28 应用内反馈表单、全站暖赭金主按钮统一、Growth Keepsakes / 59 件青瓷架原色展示。引用 T32、T36、T40、T46、T54、T57、T58。
- Phase 3 文末新增 `P3-13`（Kokoro-82M 首次静默下载 + 回落热切 + EN/JA 口型同步）、`P3-14`（T131 飞行模式轻语彩蛋 + T132 全局三息清屏热键）、`P3-15`（#07 Worker 上线后 #28 应用内反馈真实提交与管理员推送），均为未测，待 Mac 真机人工实测。

## 2026-12-28 增量重打（T59 + T60b）

- 新基线 `origin/develop` `fb772ff18`（含第 22 批 #2817–#2825）。
- 依据 `testie-batch-t59-r1-s5-and-s8-2026-12-28.md` 回填 R1-S5、R1-S8；依据 `testie-batch-t60b-batch22-ja-and-desk-ornaments-verify-2026-12-28.md` 补记 R1-S12b、R1-S13c。
- 仍只改 `focus-tiger/docs/SCENARIO_TESTS_R1.md` 与本记录；每条保留「模拟通过 ≠ 账本人工验收通过」，未标已验。

## 门禁

7 项仓库门禁（`docs:check`、`rules:doc-check`、`queue:check`、`tasks:check`、`check:test-weakening`、`audit:b1-architecture-gate`、`copyright:header-check`）全部通过。

## 状态

待推送、开 PR 与人工确认；未标已验。
