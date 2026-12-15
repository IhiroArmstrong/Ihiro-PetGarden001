---
ledger: 11/27 二十六行收工改为全绿且用户点过；12/8 只是检查点
kind: progress
status: 跟进中
updated: 2026-12-02
---

# 11/27 二十六行 · 审查表读法 + CI 闸（2026-12-02）

> 不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。覆盖上一片「26 行全部先写红灯」的排期：改为**补缺口**。  
> 对账原稿：[handtest-2026-11-27-26-row-reconciliation.md](../audit/handtest-2026-11-27-26-row-reconciliation.md)（[#1943](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1943) 已合，**不能**再往该 PR 补 commit）。

## 这张表告诉我们什么

1. **代码大半已经进主干**，不是三张空单。单 1：#1921、#1926。单 2：#1935。单 3：#1942 已于 2026-12-02 合入（审查草稿写 OPEN，已过时）。
2. **「检查通过」≠ 你点到的现象。** 9 行（9、14–16、19、20、22、23、26）是单测绿，量 CSS / 目录 / 甲板成员，不是「大片空白没了」。
3. **原话几乎没有载体。** 26 行里只有行 1 的 e2e 断言夹了中文原话「收藏一点开还是空白框」。其余是英文改写。
4. **第 ③ 列全「无检查」没有信息量。** 跑法是「合并前一拍 + 新增 spec」，spec 在那一拍上不存在，必然无检查。正确做法：把新 spec **拷到**合并前源码上跑，预期红；旧代码上就绿 → 检查无效，须重写。
5. **合入闸没有跑这些手测 e2e。** 见下一节。

审查员当时在 develop 上的四档（#1942 合入前）：单测通过 9 · e2e 本机未验证 3（1、4、11）· 只在 OPEN #1942 上 3（3、5、17）· 完全无检查 11。合计 26。#1942 合入后，3/5/17 的 spec 已在 `origin/develop`，是否绿仍要下一夜全量 e2e 或单条复跑。

## CI 到底跑不跑手测 e2e

| 闸 | 跑 `handtest-ticket-2` / `handtest-ticket-3`？ |
| --- | --- |
| Required `test:pr-smoke` | **否**。`package.json` `test:e2e:smoke` 只跑 product-shell / scenario A / payment / glass-card。 |
| `pr-smoke-path-routes.js` | **否**。没有手测 spec 路由。 |
| visibility-contract workflow | **否**。名单是 scenario-a / heatmap / micro-ritual。 |
| `focus-tiger-e2e-full.yml` 夜间全量 | **会跑**（Playwright 全量分片）。**不是**合入 `develop` 的 Required 闸。只 `schedule` + 手动 `workflow_dispatch`。 |

结论：单 2 合入时机器验证 = 普通冒烟，**不等于**行 1/4/11 的 e2e 闸。夜间套件会跑到它们，但夜间红不等于这些行红。

## 夜间 2026-12-01 的实际数字（补 #1943 做不到的 trace）

- Run：[46719628538](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/actions/runs/46719628538) · SHA `8ab95d61`（含 #1935，不含 #1942）。
- Job 结论：四个 shard + summary 都是 **failure**（别的 spec，例如 `health-shortcut-log.spec.js`）。
- **手测单 2**：`junit-full-e2e-shard-2` · `handtest-ticket-2-click-visible.spec.js` · tests=3 · **failures=0** · errors=0。
  - row 1 · 20.963s · 首次 attempt 0 即 ok
  - row 4 · 14.691s · ok
  - row 11 · 21.011s · ok
- 失败 trace.zip 只在**失败 shard**里，体积约 10–16GB；这三条没有失败，**没有**可下载的失败 trace。
- 对账写的本机 `RUN_E2E_LOCAL=true` 退出码 1（2026-12-01）与夜间这三条绿**冲突**。不得把本机退出码写成 CI 失败。本回合**未**再跑本机 Playwright（控 token / 能耗）。

因此：**不能**把失败 trace 补进已合的 #1943——夜间这三条没有失败。

## ③ 重做（方法已锁，本回合未跑完）

对 9 行单测 + 单 2 的 3 行 e2e：把 **当前 spec** 放到对应处理 PR 的 `mergeCommit^1` 工作树上跑。

- 预期红 → 检查有效（修前能红）。
- 预期外的绿 → 检查无效，须重写（regression-lock：Bug 存在时不失败）。
- 编译/import 失败 → 记「无法在旧树上加载」，不是绿。

禁止再用「父提交上文件不存在 → 无检查」。

## 缺口补法（排期修正）

不要从零写 26 行红灯。

1. 先补 **行 21、7、18、8** 的原话检查（已有修复合入、没有锁）。
2. **行 24、25、12、6、10、13** 随各自修复带检查，不单独为检查开单（行 25 未开工，可马上做删除订阅）。
3. 单 1 的 9 行你可以点；建议先接受「夜间这三条 e2e 绿、合入闸没跑它们」。
4. 单 5 剩余（行 2 含倾诉）、单 4 外观、单 6 麦克风 Brief。
5. 全量手测。收工仍是 26 行绿且你点过。

## 本支做了什么、还剩什么

- **已做**：读 Required 冒烟命令与夜间 JUnit；确认 #1943/#1942/#1951 已合；对照板排期改成补缺口。
- **未做**：按新方法跑完 ③；本机复跑单 2 e2e；补 21/7/18/8 检查；行 25 / 12 实现。
