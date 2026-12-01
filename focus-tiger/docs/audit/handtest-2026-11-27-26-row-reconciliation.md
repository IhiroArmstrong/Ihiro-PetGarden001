# 11/27 手测 · 26 行原话对账（Samatia Today's list）

> **对照来源**：[docs-handtest-2026-11-27-ledger.md](../issue-entries/docs-handtest-2026-11-27-ledger.md)（26 行）。对照板 canvas 不进仓。  
> **develop 核对 SHA**：`e804784a105844ceda847ab0b6b1c7959dcacfef`（2026-12-01 拉取）。  
> **③ 跑法**：各处理 PR 的 `mergeCommit^1`（合并前一拍）；无检查文件则写「无检查」。  
> **④ 跑法**：同上 develop SHA；`RUN_E2E_LOCAL=true npm run test:e2e:changed -- <spec> --project=chromium`（本机，2026-12-01）。

| # | 用户原话（压缩） | ① 处理 PR | ② 引用户原话的检查（名 · 文件:行） | ③ PR 前 | ④ develop |
| --- | --- | --- | --- | --- | --- |
| 1 | 收藏一点开还是空白框 | [#1915](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1915) · [#1935](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1935) | `row 1: collections open…` · [e2e/handtest-ticket-2-click-visible.spec.js:23](../../e2e/handtest-ticket-2-click-visible.spec.js)（断言文案含「收藏一点开还是空白框」:38） | 无检查 | 未验证 |
| 2 | 句子应默认全部保存到本机 | [#1910](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1910)（T106 局部）· 无 11/27 专 PR | 无 | 无检查 | 无检查 |
| 3 | 打开的窗口一点音符就关；练习也停 | [#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942)（OPEN） | `row 3: opening the note…` · [e2e/handtest-ticket-3-note-panel.spec.js:31](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/blob/fix/handtest-ticket-3-note-panel/focus-tiger/e2e/handtest-ticket-3-note-panel.spec.js)（仅 PR 旁支） | 无检查 | 无检查 |
| 4 | 记忆轨点安静礼物弹出两层菜单 | [#1917](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1917) · [#1935](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1935) | `row 4: memory rail opens one group list…` · e2e/handtest-ticket-2-click-visible.spec.js:42 | 无检查 | 未验证 |
| 5 | 回答要不要出声找不到，应放在音符里 | [#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942)（OPEN） | `row 5 + 17: Voice toggle…` · handtest-ticket-3-note-panel.spec.js:44（PR 旁支） | 无检查 | 无检查 |
| 6 | 我的收藏无分界、和下面列表同款还重复 | —（Look） | 无 | 无检查 | 无检查 |
| 7 | 收藏区出现不是收藏的行 | [#1920](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1920) | 无 | 无检查 | 无检查 |
| 8 | 辅导声音开着，正念没有辅导声 | [#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942)（OPEN） | 无（单测未嵌 11/27 原话句） | 无检查 | 无检查 |
| 9 | 「你在哪里」三框看不懂；莲花累计没了 | [#1865](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1865) · [#1832](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1832) · [#1156](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1156) | `Where you are has no T58/T62 setting checkboxes` · [src/ui/growthJourneyDetailRhythm.test.js:52](../../src/ui/growthJourneyDetailRhythm.test.js)（产品面名，非逐字原话） | 无检查 | 检查通过 |
| 10 | 觉察卡不像记忆卡；要麦克风 | —（Look · 麦克风 12/8 后） | 无 | 无检查 | 无检查 |
| 11 | 写完一句点 Continue 到了 Pause | [#1935](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1935) | `row 11: typing then Continue stays on noticing…` · e2e/handtest-ticket-2-click-visible.spec.js:57 | 无检查 | 未验证 |
| 12 | 带着问题坐应放在 Practice and moments | —（结构 · 不进单 1） | 无 | 无检查 | 无检查 |
| 13 | 指南针仍缩在白圆里 | —（Look） | 无 | 无检查 | 无检查 |
| 14 | How Yin may speak 大片空白、标题重复 | [#1921](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1921) · [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) | `embed CSS flattens presence / nebula…` · [src/core/preferenceSheetEmbed.test.js:63](../../src/core/preferenceSheetEmbed.test.js) | 无检查 | 检查通过 |
| 15 | Back to preferences 应改左箭头 | [#1921](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1921) | `shows a back arrow with localized aria-label` · preferenceSheetEmbed.test.js:46 | 无检查 | 检查通过 |
| 16 | 子页再点 Preferences 没反应 | [#1921](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1921) | `side-nav re-click on active group exits H8 preference subpage` · [src/ui/WideIdleMoreMenu.test.js:292](../../src/ui/WideIdleMoreMenu.test.js) | 无检查 | 检查通过 |
| 17 | 正念没音乐；音符里没有曲目单 | [#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942)（OPEN） | `row 5 + 17: Voice toggle and track list…` · handtest-ticket-3-note-panel.spec.js:44（PR 旁支） | 无检查 | 无检查 |
| 18 | 打字节奏勾一闪就没 | [#1922](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1922) · [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926)（网页隐藏行） | 无（无 11/27 逐字锁） | 无检查 | 无检查 |
| 19 | 心念流仍在菜单里 | [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) | `omits mindflow nebula unless the mount flag is on` · [src/core/preferencesCenterCatalog.test.js:61](../../src/core/preferencesCenterCatalog.test.js) | 无检查 | 检查通过 |
| 20 | Presence field 打开一片乱 | [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) | `embed CSS flattens presence / nebula inner panels…` · preferenceSheetEmbed.test.js:63 | 无检查 | 检查通过 |
| 21 | 留痕迹点一项没反应 | [#1923](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1923) · [#1935](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1935) | 无 | 无检查 | 无检查 |
| 22 | 有的设置子页没有返回 | [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) | `wide and narrow sheets skip closeMenu for embed rows` · preferenceSheetEmbed.test.js:71 | 无检查 | 检查通过 |
| 23 | 设置框跑到底下、拖不动 | [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) | `wide ⋯ navigation sheets register in the drag deck` · [src/ui/glassCardDeck.test.js:130](../../src/ui/glassCardDeck.test.js) | 无检查 | 检查通过 |
| 24 | 要有正规 Sign in | [#1930](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1930)（OPEN） | 无 | 无检查 | 无检查 |
| 25 | 设置底部订阅和大约价格删掉 | —（未开工） | 无 | 无检查 | 无检查 |
| 26 | Save this journey：返回后子页还在；列表滚不到底 | [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) | `account embed back closes via ft-pref-embed-close` · preferenceSheetEmbed.test.js:33 | 无检查 | 检查通过 |

### 附：行 2、7、9、12、25 是否有人做过

| 行 | 是否做过 | 依据（git） |
| --- | --- | --- |
| 2 | 是（局部，非整句原话） | [#1910](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1910) 本机 growth journal；[#1916](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1916) Thought Drop 默认本地路径。全句「默认全部保存」仍排队 T106 后续。 |
| 7 | 是 | [#1920](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1920) 已合 develop。 |
| 9 | 是（体验/文案未全闭） | [#1865](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1865) 勾选迁 Preferences；[#1832](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1832) 莲花分钟/文案；账本仍要求 PO 点头文案。 |
| 12 | 否（11/27 所指菜单位） | T79 [#1551](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1551) 已有功能；「Practice and moments 内归位」无专 PR。 |
| 25 | 否 | develop 仍见 Preferences 账号组含 `membership` 行（preferencesCenterCatalog.test.js:45）。 |

### 本机跑数摘要（③④）

| 检查 | PR 前 commit | 结果 | develop 结果 |
| --- | --- | --- | --- |
| handtest e2e row 1/4/11 | `46e84358`（#1935 合并父） | 无检查（spec 不存在） | 未验证（chromium 退出码 1，2026-12-01） |
| handtest-ticket-3 e2e | develop 合并基线 | 无检查 | 无检查（spec 未在 develop） |
| #1942 旁支 handtest-ticket-3 | 旁支 tip | 未验证（4 failed，本机） | — |
| preferenceSheetEmbed / catalog 单测 | `cc454022`（#1926 合并父） | 无检查（文件在 PR 内首现则记无检查；已存在则检查通过） | 检查通过 |

**说明**：③ 对「合并前 develop tip + 本 PR 新增 spec」记 **无检查**。本机 develop 复跑 handtest e2e（行 1/4/11）退出码 1 → ④ **未验证**（不写作「已修好」）。