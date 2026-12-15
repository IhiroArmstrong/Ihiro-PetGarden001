# 考古条目重定位 · 2026-12-07

- **只针对这一次提交**：`ab357520bfcebc6b396144a39e45b8081a0a3028`
- 说明：`fix(ui): keep Yin's Collections open when tapping the note (#1994)`
- 时间：2026-12-06 22:53:15 +0800
- 对照旧稿：[ARCHAEOLOGY_2026-12-01.md](ARCHAEOLOGY_2026-12-01.md) 钉的是 `46e84358`。**那份行号作废。**
- 本文件只出最小修复单与先红后绿检查，**不改产品代码**。本轮没有打开界面。凡未点过的写 **未验证**。

## 你本回合已写死的三句话（2026-12-06 / 继续于 12-07）

1. 文档请求 #1945：**合了**（事实：已于 2026-12-01 合入）。
2. 倾诉：按「关闭」改代码。
3. 登录行：隐藏。
4. 危机句：只留「请您拨打本地求助热线」。

## 文档打架（不替你改口，只报告）

| 本回合 | 共用版本里另一份已合文档 |
|---|---|
| 倾诉关闭 | [`docs-handtest-2026-11-27-po-2026-12-02.md`](../issue-entries/docs-handtest-2026-11-27-po-2026-12-02.md) 写「倾诉已重开」；[`first-package-open-gate-v2.md`](first-package-open-gate-v2.md) 写「永不藏入口」 |
| 登录行隐藏 | 同上 12/02 锁写「行 24 = 一级 Sign in」；[#1930](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1930) **已合**，顶行 Sign in |
| 只留一句热线 | [`SCENARIO_TESTS.md`](../SCENARIO_TESTS.md) 约第 779 行仍要求第二句「当地紧急电话」 |

本回合口令优先于旧文档动手。合代码时必须同批改掉上表里的旧句，否则预检会把旧锁当成「已拍板」。

---

## 今天建议排队（12/8 前）

我认为最合理的顺序：

1. **FIX-CONFIDE** 挂载关掉（用户可见入口）
2. **FIX-CRISIS** 安全句缩成一句（用户可见回复）
3. **FIX-C5** 包装日那一句文档（成本最低）
4. **FIX-SIGNIN** 只锁「邀请包菜单没有 Sign in」；不要整仓撤回 #1930
5. **HAND-O1 / HAND-O2 / HAND-O3** 你手测，不再开实现旁支（代码已在）

---

## 三处产品冲突 · 最小修复单

### FIX-CONFIDE｜倾诉关闭｜B 类｜12/8 前

- **现状（事实）**：`focus-tiger/src/core/confide/confideUserVisibilityGate.js:28` `CONFIDE_USER_MOUNT_ENABLED = true`。英文可见测试 `confideUserVisibilityGate.test.js:21,25` 断言常量为真、英文可见。
- **最小改法**：常量改为 `false`；菜单耳朵与 ⋯ 行走现有 `isConfideUserVisible()`，不要另写一套黑名单。日语已经不可见，不必再关一层。
- **文档同批**：风险接受页 / 开门门禁「永不藏入口」改为「12/8 邀请包入口关闭；重开须另一次拍板」。12/02 账本「倾诉已重开」改为「本回合关闭」。
- **先红**：在 `ab357520` 上跑一条新断言 `assert.equal(CONFIDE_USER_MOUNT_ENABLED, false)` —— **预期红**（现为 true）。修后再绿。
- **不要做**：改危机路由、改生成闸、打开 Live。
- **触碰已拍板**：是（本回合关闭 vs 12/02 重开）。以本回合为准。

### FIX-SIGNIN｜登录行隐藏｜B 类｜邀请包已有闸；网页开发仍显示

- **现状（事实）**：#1930 已合。`idleChromeOrchestration.js:478-502` 云闸开时顶行 `idle-account-email-restore`，`pinToMenuTop: true`。云闸关或商店渠道：`buildEmailJourneyAccountMenuRow` 返回 `null`。邀请 DMG：`desktop/scripts/pack.js:55-59` 默认写入 `VITE_FT_PRACTICE_BACKUP_CLOUD=0`。源码 fallback 仍是 true（`practiceBackupCloudEnabled.js:25`），所以 `npm run dev` 仍见 Sign in。
- **考古旧结论作废**：11/30 那版偏好里的 `Sign in (coming soon)` 灰行，在 `ab357520` **已经不在**。
- **#1930 无法再关**：已 MERGED。只能新开「邀请包隐藏」锁，或你另下令撤回顶行。
- **最小改法（建议）**：不撤回网页顶行。加一条对邀请包的硬断言：`VITE_FT_PRACTICE_BACKUP_CLOUD=0` 时 `listSecondaryChromeEntries` 不含 `proxy === 'account'`。`idleAccountMenu.test.js` 已有「tests force the gate off」用例，可能已经绿。打包闸继续走 `scripts/verify-first-pack-cloud-gate.js`。
- **若你要「所有渠道都没有 Sign in」**：才改 compile fallback 或强制首包常量。那会打红 `idleAccountMenu.test.js` 顶行用例。本单默认不这么做。
- **先红（邀请包隐藏）**：在 `ab357520` 上把 `setPracticeBackupCloudEnabledForTests(false)` 那条现有测试再跑一遍。若已绿，本单不是实现单，是 **HAND**：用邀请包菜单确认没有 Sign in。
- **先红（全渠道隐藏，仅当你改口）**：断言「即使 gate on 也没有 account 行」在 `ab357520` **预期红**。
- **触碰已拍板**：与 12/02 行 24、T93 D6 可发现性 TRACKER 冲突。邀请包隐藏与 T93 Brief「关闸不要露出可点 Sign in」同向。

### FIX-CRISIS｜只留一句热线｜B 类｜12/8 前

- **现状（事实）**：`confideCorpus.js:41-42` 中文是「听见了…请您拨打本地求助热线。若情况紧急…寅陪着…」。测试只 `assert.match(..., /请您拨打本地求助热线/)`，长句也能绿。场景册第 779 行要求第二句。
- **觉察一句「我看见你写下的」**：`noticingFixedLines.json:111` 仍在。`noticingFixedLineLibrary.js:70-83` 允许画 A/B 的路由名单 **不含** `safety_redirect`，含 `safety_care` 与情绪桶。伤害他人走专用 `aggression-01…04`，不是这句泛句。**推断**：明确危机不应抽到 A-18。运行：未验证。
- **最小改法**：`safety-01` 三语都改成只有「请您拨打本地求助热线」（英/日各一句对应热线，不要紧急电话、不要陪伴句）。同批改场景册第 779 行、`confide-ja-not-yet-open.json`、所有 `assert.match` 改成 **全文相等**。不要动 aggression 四句（那是另一条审稿）。
- **先红**：在 `ab357520` 上 `assert.equal(safety-01.zh, '请您拨打本地求助热线')` —— **预期红**（现句更长）。
- **先红（觉察）**：危机样句（如 `I don't want to live`）可见回复不得含 `I see the line you wrote down.` 在 `ab357520` 上先跑；绿则只记残余，不改 A-18。
- **触碰已拍板**：是。与场景册第二句、T92 长句测试冲突。以本回合「只留一句」为准。

---

## ARC-O1～O5、ARC-R3、ARC-C5 · 最小修复单

### HAND-O1｜原 ARC-O1 音符面板｜代码已在，不是再实现

- **旧稿**：#1942 当时 OPEN，不在 `46e84358`。
- **现在**：#1942 已合（`95210daf`）。#1994 又修了「点音符收藏不关」。TRACKER 单 3 仍 **待人工测试**（`TEST_TRACKER.md` 约第 337 行）。
- **最小单**：不要新开实现。你在固定 QA 树按下面点。
- **复现（你点）**：`?product=1` 宽屏 → 开收藏 → 点音符 → 收藏应仍开、见曲目单和出声开关 → 开开关做呼吸/引导应有辅导声。
- **先红**：不要为「已合」再写会绿的窄断言。原话检查须在你点之前保持「待人工」。自动化 `e2e/handtest-ticket-3-note-panel.spec.js` 在 CI 是否绿：**本轮未跑**。
- **12/8**：挡包级体验。状态只能写未验证，不能写已修好。

### HAND-O2｜原 ARC-O2 点了必须看见｜代码已在，不是再实现

- **旧稿**：#1935 不在 `46e84358`。
- **现在**：#1935 是 `ab357520` 的祖先。TRACKER 单 2 仍 **待人工测试**（约第 342 行）。
- **复现（你点）**：Idle 记忆轨进收藏，1 秒内见标题和列表，不是空框；Inspiration 只一层名单；Daily noticing 写一句 Continue，见收束不见 Pause；留痕迹点一项，关窗或见失败原因。
- **先红**：禁止把 #1935 的 e2e 绿当成原话绿。你未点 = 账本保持红。
- **12/8**：挡包级。未验证。

### HAND-O3｜原 ARC-O3 设置壳｜代码已在，仍待你点

- **现在**：#1926 与后续 `#1977` 合入闸在 `ab357520`。TRACKER 单 1 仍 **待人工测试**（约第 343 行）。
- **复现（你点）**：⋯ → Preferences 能拖、能滚到底；How Yin may speak 同一张纸左箭头返回；子页再点 Preferences 退出嵌入；网页无打字节奏行；心念流行不可见。
- **先红**：合入闸红的是返回栈，不是 26 条原话全部。你点之前不得标「你已确认」。
- **12/8**：挡包级。未验证。

### FIX-O4 / HAND-O4｜原 ARC-O4 句子默认存本机

- **现在**：本机键已有 `focus-tiger/src/core/localSentence/localSentencePolicy.js`；备份字段 `localSentences`；云快照不得带该键（单测已写）。账本仍写你未点过；每日觉察卡临时句仍不进日记（[`fix-handtest-row-2-local-sentences.md`](../issue-entries/fix-handtest-row-2-local-sentences.md)）。
- **最小单**：12/8 前只做 **HAND**：日记 / Thought Drop / 倾诉各写一句，导出备份见原文、云相关路径不见原文。觉察卡临时句缺口挂 12/8 后，除非你改口要挡包。
- **先红**：`assert` 云快照不含 `localSentences` 在 `ab357520` 上可能已绿（单测存在）。原话「三类都默认存」的 e2e：**未在本轮跑**。
- **12/8**：数据面。实现未验证等于未过关。

### HAND-O5｜原 ARC-O5 设置底部订阅

- **旧稿**：注释还写 Preferences 打开会员卡。
- **现在**：`idleChromeOrchestration.js:914` 写明不得列出 Subscription / 约价。行 25 旁路已合；e2e `e2e/handtest-row-25-pref-subscription.spec.js`。Support FAB 仍是付款入口（与「Pro 停止新结账」不是同一开关）。
- **最小单**：不要再删一遍。你点 Preferences 底部确认没有订阅/约价。
- **先红**：断言 Preferences 条目不含 membership 在 `ab357520` 上 **可能已绿**。未跑。
- **考古 O5「和停新结账同一类矛盾」在当前提交上过时。** 停新结账仍是 Worker 闸，不在本单。

### HAND-R3｜原 ARC-R3 莲花累计

- **现在**：累计文案键仍走 `growthJourneyDetail.js` 的 `lifetimeMinutes`。莲花运行时仍挂 `LotusPondRuntime`（`main.js` 约 3300 行）。12/02 账本行 9 文案 **等你点头**，状态仍红。
- **最小单**：不是再写恢复备份。你打开「你在哪里」，看累计分钟与莲花是否同屏。文案改写等你点头后再动 locale。
- **先红**：未写「同屏可见」的 e2e。本轮不假装有。
- **12/8**：账本写挡体验。未验证。

### FIX-C5｜包装日文档｜A 类文档｜今天可合

- **现状（事实）**：`first-package-written-risk-acceptance.md:13` 仍写「包装日…顺延（新日待填）」。同页第 24 行已写 12/8 邀请 DMG。`first-package-open-gate-v2.md:12,34` 仍写 12/08 收工日顺延、新日待填。
- **最小改法**：只改这几句为「包装日仍是 2026-12-08」。不改四闸、不改成长体验是否齐。
- **先红**：`rg "新日待填" focus-tiger/docs/audit/first-package*.md` 在 `ab357520` **命中** = 红。改完应 0 命中。
- **触碰已拍板**：只消掉「顺延」旧句，对齐本回合 12/8。

---

## 先红后绿对照（给实现旁支用）

| 单 | 在 `ab357520` 上预期 |
|---|---|
| FIX-CONFIDE 常量 false | 红 |
| FIX-CRISIS 中文全文相等 | 红 |
| FIX-CRISIS 危机可见句不含 A-18 | 未跑 |
| FIX-SIGNIN 关闸无 account 行 | 现有单测可能已绿 |
| FIX-C5 无「新日待填」 | 红（文档检索） |
| HAND-O1/O2/O3 | 无「你已确认」；不得用 CI 绿代替 |

---

## 覆盖与未覆盖

**覆盖了**：`ab357520` 上的挂载常量、safety-01 全文、Sign in 顶行与邀请关闸、O1/O2/O3 的合入事实与 TRACKER 状态、O4 本机句子模块存在、O5 订阅行注释、C5 两处「新日待填」、觉察 A/B 路由名单。

**没覆盖**：没有浏览器手测；没有跑 `test:smoke` / 相关 e2e；没有重探生产结账；没有读 #1994 以外的未合旁支。当前聊天窗口检出是别的功能旁支，仓库相对链接可能不是这份。请用本旁支网页稿。
