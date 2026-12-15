---
ledger: 11/27 手测 26 条原话：窄修法已合仍红；须先红后绿、发布门闩不挡合并
kind: progress
status: 跟进中
updated: 2026-12-01
---

# 11/27 手测 26 条覆盖对照（账本盯盘员草稿 · 2026-12-01，Asia/Shanghai）

本文件是账本盯盘员出具的只读对照草稿，写入 `focus-tiger/docs/issue-entries/`。不要改 `ISSUE_LEDGER.md` 已有行，不要改 `src/`，不要写「已修好」。代码真相只认已合入 `develop` 的 PR；「已合入 develop」不等于「已验」。26 条都没有 PO「这条点过了」的书面记录，均不能标「已验」。

总表对应两行仍是「跟进中」。本片不改总表。文末「入库加注」只记录入库前复核到的 git 差异，不改上文结论。

核对范围：默认分支 `develop`。open / draft / 已关未合不算已并入。原话列是旁路「用户原话（压缩）」，非逐字原文。

## 路径与依据

- 母清单（本批 SSOT）：[focus-tiger/docs/issue-entries/docs-handtest-2026-11-27-ledger.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/issue-entries/docs-handtest-2026-11-27-ledger.md)
- 总表索引（约第 9–10 行，均「跟进中」）：[focus-tiger/docs/ISSUE_LEDGER.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/ISSUE_LEDGER.md)
  - 行 1：「11/27 手测 26 条原话：窄修法已合仍红；须先红后绿、发布门闩不挡合并」
  - 行 2：「句子默认存本机；菜单顶层 Sign in 用现有邮箱卡；设置底部订阅删除」（旁注 11/27 行 2/24/25）
- 跟踪表：[focus-tiger/docs/TEST_TRACKER.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/TEST_TRACKER.md)。本批相关行在主表中未检索到；只在尚未折入的碎片里：
  - 单 1：[tracker-entries/fix-pref-sheet-embed-back.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/tracker-entries/fix-pref-sheet-embed-back.md)（待人工测试，严重度/处理承诺为「—」）
  - 单 2：[tracker-entries/fix-handtest-ticket-2-click-visible.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/tracker-entries/fix-handtest-ticket-2-click-visible.md)（同上）
  - 行 24：[tracker-entries/feature-t93-sign-in-discoverability.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/tracker-entries/feature-t93-sign-in-discoverability.md)（待人工测试，严重度「—」）
  - 单 3：`develop` 上未见对应 tracker 碎片（#1942 仍 open）
- 当时已合入的对账文档（只读审计，不改 `src/`）：[docs/audit/handtest-2026-11-27-26-row-reconciliation.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/audit/handtest-2026-11-27-26-row-reconciliation.md)（[#1943](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1943)，2026-12-01 20:36 Asia/Shanghai 合入）。该文基于 SHA `e804784a`，把 [#1930](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1930) 写成 OPEN；工具复核 #1930 已于同日 20:34 合入 `develop`，对账此格已过时。

「挡首包 / 不挡首包」判定依据（不以 TEST_TRACKER 的 `release-blocker` 冒充本批口径）：

- 母清单原文：「挡住 12/8 首包：单 1、单 2、单 3 的原话须在固定 QA 树点过；行 24、25 须落地。Look 不挡。行 10 麦克风不进本包。」各行「12/8」列另有「挡 / 不挡 / 不挡首包门闩句」等标注。
- [WORKFLOW.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/WORKFLOW.md)「用户原话检查：先红后绿 · 发布门闩（不挡合并）」（PO 2026-11-28）第 3 款：在 `ISSUE_LEDGER.md` 里标记为挡住首包、且未经用户在固定 QA 树点过的原话，挡住邀请制首包发出，不挡合并。并写明：已合并 PR 覆盖窄改法 ≠ 原话已完成；禁止把「已合入 develop」写成「已验证 / 已修复」。
- [first-package-written-risk-acceptance.md](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/develop/focus-tiger/docs/audit/first-package-written-risk-acceptance.md)「首包产品口径」：发出邀请包前，设置壳 / 点了必须看见 / 音符面板三族原话须在固定 QA 树点过；菜单顶层 Sign in 与设置底部订阅删除须落地。Look 类（含指南针观感、觉察卡麦克风）不挡本包。

`TEST_TRACKER` 的 `release-blocker` 是「挡住下一稳定发布候选（合 main / 打稳定 tag）」的另一套分级，与本批「12/8 首包」不是同一栏。

时间均为 Asia/Shanghai。

## 按 26 条顺序的覆盖表

| # | 原话（压缩；非逐字原文） | 归属 | 对应 PR（工具核对） | 覆盖结论 | 是否挡首包 |
| --- | --- | --- | --- | --- | --- |
| 1 | 收藏一点开还是空白框 | 单 2 | [#1935](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1935) merged，2026-11-30 14:44；相关先导 [#1915](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1915) merged，2026-11-28 11:07 | 已并入单 2（#1935 已合 develop）。验收层仍红：旁路/Tracker 无 PO「点过」；对账记 develop 上 e2e 行 1/4/11「未验证」（退出码 1） | 挡 |
| 2 | 句子应默认全部保存到本机（可删、进备份、原文不上云） | 产品 · PO 同意 | 无 11/27 专 PR。相关：[#1916](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1916) Thought Drop 默认本地，merged 2026-11-28 11:08；[#1910](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1910) T106 Keep 才写，merged 2026-11-27 02:11。两者均非单 1/2/3 | 无法确认整句已覆盖。对账写「局部做过，全句仍排队 T106 后续」；母清单仍写行 2 实现未做（相对 #1916 已过时）。无原话检查 | 挡（数据面；不塞进单 1） |
| 3 | 打开的窗口一点音符就关；练习也停 | 单 3 | [#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942) open（非 draft，`mergeable_state=unstable`），未合。e2e 仅在该旁支 | 仍红（PR 未合） | 挡 |
| 4 | 记忆轨点安静礼物弹出两层菜单 | 单 2 | #1935 merged 2026-11-30 14:44；相关先导 [#1917](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1917) merged 2026-11-28 11:08 | 已并入单 2；验收层仍红（同 #1：未见 PO 点过；对账 e2e 未验证） | 挡 |
| 5 | 回答要不要出声找不到，应放在音符里 | 单 3 | #1942 open，未合 | 仍红（PR 未合） | 挡 |
| 6 | 我的收藏无分界、和下面列表同款还重复 | Look | 无相关 PR | 仍红（无 PR）；不挡首包 | 不挡 |
| 7 | 收藏区出现不是收藏的行 | 缺陷（11/22 只收点心形） | [#1920](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1920) merged 2026-11-28 11:09（非单 1/2/3） | 有已合相关 PR，但无 11/27 原话检查、未见 PO 点过，不能写成原话已完成。母清单仍写行 7 实现未做（相对 #1920 已过时） | 不挡首包门闩句；仍须修 |
| 8 | 辅导声音开着，正念没有辅导声 | 单 3 | #1942 open，未合；对账写单测未嵌 11/27 原话句 | 仍红（PR 未合） | 挡 |
| 9 | 「你在哪里」三框看不懂；莲花累计没了 | 缺陷 + 文案（须你看过） | 对账列举 #1865 / #1832 / #1156；出具草稿时未用 get_pull_request 复核这三号合并态 | 无法确认。缺：未核对这三号是否仍合在 develop；账本仍要求文案须 PO 点头；检查名是产品面句，非逐字原话 | 账本未给出单一标记（原文：「莲花回归建议挡体验；文案须你点头」） |
| 10 | 觉察卡不像记忆卡；要麦克风 | Look · 本轮只对齐样式；麦克风 12/8 后 | 无相关 PR | 仍红（无 PR）；不挡首包 | 不挡（麦克风不进本包） |
| 11 | 写完一句点 Continue 到了 Pause | 单 2 | #1935 merged 2026-11-30 14:44 | 已并入单 2；验收层仍红（同 #1） | 挡 |
| 12 | 带着问题坐应放在 Practice and moments | 已定 · 菜单结构 · 不进单 1 | 无 11/27 菜单位专 PR。对账称 T79 #1551 已有功能、归位无专 PR；出具草稿时未复核 #1551 | 仍红（无本批所指菜单位的专 PR） | 不挡（结构；单独做） |
| 13 | 指南针仍缩在白圆里 | Look · 可量尺寸 + 你看图 | 无相关 PR | 仍红（无 PR）；不挡首包 | 不挡 |
| 14 | How Yin may speak 大片空白、标题重复 | 单 1 | [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) merged 2026-11-28 14:02；先导 [#1921](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1921) merged 2026-11-28 11:14 | 已并入单 1；验收层仍红（单 1 旁路：固定 QA 树点过前不得关 12/8 门闩；Tracker 待人工测试）。对账记相关单测在 develop「检查通过」，这不等于原话已验 | 挡 |
| 15 | Back to preferences 应改左箭头；按钮不合规范 | 单 1 | #1921 merged 2026-11-28 11:14（#1926 旁路写明吸收） | 已并入单 1；验收层仍红（同 #14） | 挡 |
| 16 | 子页再点 Preferences 没反应 | 单 1 | #1921 / #1926 均已合 | 已并入单 1；验收层仍红（同 #14） | 挡 |
| 17 | 正念没音乐；音符里没有曲目单 | 单 3 | #1942 open，未合 | 仍红（PR 未合） | 挡 |
| 18 | 打字节奏勾一闪就没 | 单 1：T53 专注节奏。网页无消费者 → 隐藏行，禁止修成勾能留下 | #1926 声称网页隐藏该行，merged 2026-11-28 14:02。另有 [#1922](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1922)（Mac 无权限时开关保持开）merged 2026-11-28 14:05，与「网页隐藏死开关」不是同一句，不能当成原话覆盖 | 已并入单 1（按 #1926 隐藏行口径）；无 11/27 逐字锁。验收层仍红。不得把 #1922 当成这句已完成 | 挡（隐藏死开关） |
| 19 | 心念流仍在菜单里 | 单 1 | #1926 merged 2026-11-28 14:02 | 已并入单 1；验收层仍红（同 #14） | 挡 |
| 20 | Presence field 打开一片乱 | 单 1 | #1926 merged 2026-11-28 14:02 | 已并入单 1；验收层仍红（同 #14） | 挡 |
| 21 | 留痕迹点一项没反应 | 单 2 | #1935 merged 2026-11-30 14:44（吸收 [#1923](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1923)，#1923 亦于 2026-11-30 14:41 单独合入）。对账写本行「无检查」 | 已并入单 2；验收层仍红（无原话检查；未见 PO 点过） | 挡 |
| 22 | 有的设置子页没有返回 | 单 1 | #1926 merged 2026-11-28 14:02 | 已并入单 1；验收层仍红（同 #14） | 挡 |
| 23 | 设置框跑到底下、拖不动 | 单 1 | #1926 merged 2026-11-28 14:02（旁路称摘入 [#1924](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1924) 拖动）。#1924 本身已关且未合（2026-11-28 12:12 关闭，`merged=false`），不能算已并入 | 已并入单 1（以 #1926 为准，不以未合的 #1924 为准）；验收层仍红 | 挡 |
| 24 | 要有正规 Sign in，打开现有邮箱验证码卡 | 产品 · PO 同意 | [#1930](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1930) feat(T93 D6) merged 2026-12-01 20:34。非单 1/2/3。对账仍写 OPEN，已过时。无 11/27 原话检查 | 已合入产品 PR（不是单 1/2/3）。验收层仍红：Tracker 待人工测试；母清单仍写行 24 实现未做（过时）；无原话检查。不能写成已验 | 挡 |
| 25 | 设置底部订阅和大约价格删掉；付款只走 Support | 产品 · PO 同意 | 无处理 PR。对账：develop 仍见 Preferences 账号组含 `membership` 行 | 仍红（无 PR / 对账写未开工） | 挡 |
| 26 | Save this journey：返回后子页还在；列表滚不到底 | 单 1 | #1926 merged 2026-11-28 14:02 | 已并入单 1；验收层仍红（同 #14） | 挡 |

## 已并入单 1/2/3 的 PR

- 单 1 设置壳（行 14–16、18–20、22–23、26）：[#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) 已合 `develop`（2026-11-28 14:02）。吸收已合 [#1921](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1921)（2026-11-28 11:14，行 15/16/14 先导）。[#1924](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1924) 已关未合，拖动以 #1926 为准。文档记账 PR [#1927](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1927)（2026-11-28 12:05）明确「不要当作修好了 26 条中任何一句」，不计入覆盖。
- 单 2 点了必须看见（行 1、4、11、21）：[#1935](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1935) 已合 `develop`（2026-11-30 14:44）。吸收已合 [#1923](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1923)（2026-11-30 14:41，行 21）。相关先导 #1915（行 1）、#1917（行 4）亦已合。
- 单 3 音符面板（行 3、5、8、17）：没有已合入 `develop` 的单 3 PR。[#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942) 仍为 open，不算已并入。

以上「已并入」只表示代码已合 `develop`，不是已验。单 1/单 2 旁路均写：固定 QA 树按原话点过之前，不得关 12/8 门闩。

## 仍红的行

分两层，避免把「已合」写成「已绿」。

A. 代码未落地或整句无专 PR（更硬的红）

- 3、5、8、17：#1942 未合。
- 6、10、13：无 PR（Look）。
- 12：无本批所指菜单位专 PR。
- 25：无 PR；对账写未开工。
- 2：无 11/27 专 PR；对账写全句仍排队；无原话检查。
- 9：出具草稿时未复核对账所引 PR；文案须 PO 点头；无法确认。

B. 代码已合、但旁路/跟踪/对账仍按「未点过 / 未验证」计红（WORKFLOW：窄改法已合仍红）

- 单 2：1、4、11、21（#1935 已合；1/4/11 的 develop e2e 对账记「未验证」；21 无原话检查；Tracker 待人工测试）。
- 单 1：14–16、18–20、22–23、26（#1926/#1921 已合；Tracker 待人工测试；未见 PO 点过）。
- 7：#1920 已合，但无原话检查、未见 PO 点过。
- 24：#1930 已合，Tracker 待人工测试，无原话检查。

没有找到 PO「这条点过了」的书面记录。26 条均不能标「已验」。

## 不挡首包的行（依据母清单 12/8 列 / 首包口径）

- 6：Look，「不挡」。
- 7：「不挡首包门闩句；仍须修」（门闩不挡，账本仍要求修）。
- 10：Look，「不挡」；麦克风 12/8 后不进本包。
- 12：「不挡（结构；单独做）」。
- 13：Look，「不挡」。

首包风险接受书同步写：Look 类（含指南针观感、觉察卡麦克风）不挡本包。

## 挡首包但尚未标记的缺口

母清单 12/8 列和首包风险接受书已标出：单 1/2/3 全部原话，以及行 2、24、25。缺口在 WORKFLOW 指定的总表，以及 Tracker：

- `ISSUE_LEDGER.md` 两行只有「跟进中」，没有「挡住首包」栏或逐行标记（WORKFLOW 第 3 款写的是「总表里标记为挡住首包」）。本岗不改总表已有行。
- `TEST_TRACKER.md` 主表未折入本批；单 1/单 2/T93 碎片的严重度与处理承诺为「—」，不是 `release-blocker`，也无 open-blocker 锚点。
- 单 3、行 2/7/9/12/25 在 Tracker 上没有与 11/27 原话对应的标记行。
- 行 9 在母清单里没有单一的「挡 / 不挡」标记，只有「莲花回归建议挡体验；文案须你点头」。

## 覆盖缺口表

| 缺口 | 行 / 位置 | 说明 |
| --- | --- | --- |
| 母清单过时 | 文末「未做」仍写三张单 `src/` 与 e2e 未做、`fix/pref-sheet-embed-back` 尚未并入单 1、行 2/7/9/12/24/25 实现未做 | 与 git 不符：#1926、#1935 已合；#1930、#1920、#1916 已合。以 git 为准，不按该段标题理解进度 |
| 总表未跟 PR | ISSUE_LEDGER 两行仍「跟进中」，无 PR 号、无四态（未处理/已进版本/已验/退回）、无「挡住首包」标记 | 与 WORKFLOW「在总表标记挡住首包」不一致。按共享文件规则，不改已有行 |
| Tracker 未折入 / 缺标记 | 单 1、单 2、T93 只在碎片；主表无本批行；严重度为「—」 | 单 3 在 develop 无碎片。挡首包行未在 Tracker 标 `release-blocker`（且该标签本就不是 12/8 首包的定义栏） |
| 对账 #1943 过时一格 | 行 24 | 对账写 #1930 OPEN；工具复核已于 2026-12-01 20:34 合入，早于对账 PR 合入 2 分钟 |
| 单 3 缺合入 | 3、5、8、17 | 唯一处理 PR #1942 仍 open，不算已并入 |
| 缺 PR | 6、10、12、13、25（及行 2 的整句专 PR） | 25 对账写 develop 仍见订阅/会员行 |
| 缺原话检查 | 2、6、7、8、10、12、13、18、21、24、25 | 对账：8/18/21/24 明确无 11/27 逐字锁；21 已并入单 2 但「无检查」 |
| 检查未在 develop 验证为绿 | 1、4、11 | 对账：本机 develop 复跑 ticket-2 e2e 退出码 1，记「未验证」，不写作已修好 |
| #1924 易误计 | 23 | 该 PR 已关未合；覆盖只算已合的 #1926 |
| #1922 易误计 | 18 | 已合，但是 Mac 权限开关，不是「网页隐藏死开关」这句原话 |
| 行 9 证据不足 | 9 | 对账所引 #1865/#1832/#1156 出具草稿时未复核合并态；账本要求文案 PO 点头 |
| 字段缺口 | 总表与多数旁路 | 无岗位四态、多数行无「T 号与 PR」、无「引用该原话的自动检查名」（对账已开始补检查名，但未回写总表） |

## 边界

- 未写「已修好」。单 1/单 2 只报「已并入某单的 PR 已合 develop」。
- 未把「已进版本 / 已合」当成「已验」。26 条都没有「PO 说这条点过了」的记录。
- 未改优先级，未夹带产品决策。
- 缺证据已标「无法确认」并写明缺什么（行 2 整句、行 9 的历史 PR 合并态）。

## 入库加注（不改上文结论）

上文自「路径与依据」起，到「边界」止，按 2026-12-01 账本盯盘员草稿原样入库。覆盖结论、挡首包标记、优先级都没有改写。

本会话在写入前又对过 git（会话开始于 2026-12-01 22:33，Asia/Shanghai）。下列差异不改表内结论：

1. `origin/develop` 当时 tip 为 `8ab95d61`（[#1944](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1944)，2026-12-01 20:39 合入，只升 `actions/setup-node` 4→7）。草稿所引对账 [#1943](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1943) 于 20:36 合入。同日还合入 [#1946](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1946)（20:35，治理文档）与 [#1945](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1945)（20:37，考古文档；证据钉在更早 SHA `46e84358`，并写明不要把发现当成原话已完成）。这三份都不是 26 条的产品覆盖。[#1947](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1947)（只改 `docs/STATUS.md`）仍 open，未合。
2. [#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942) 旁支在 2026-12-01 20:53 多了一次 `merge develop into fix/handtest-ticket-3-note-panel`（head `1d9242b8`）。复核时仍为 open、非 draft、`merged=false`、`mergeable_state=unstable`。行 3、5、8、17 仍按草稿记「仍红（PR 未合）」。
3. 草稿已写明的合并时刻（#1935、#1915、#1916、#1910、#1917、#1920、#1926、#1921、#1922、#1923、#1924 已关未合、#1927、#1930、#1943）与本次 `gh pr view` 的 UTC 时刻换成 Asia/Shanghai 后一致。行 9 所引 #1865 / #1832 / #1156，以及行 12 的 #1551，草稿写明当时未复核；本次不加核，不改「无法确认」和「仍红（无本批所指菜单位的专 PR）」。

点名 PR 里，没有一条从「未合」变成「已合」，也没有一条从「已合」变成「未合」。26 条仍都不能标「已验」。
