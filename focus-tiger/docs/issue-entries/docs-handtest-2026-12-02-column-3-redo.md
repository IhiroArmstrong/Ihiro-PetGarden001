---
ledger: 11/27 二十六行收工改为全绿且用户点过；12/8 只是检查点
kind: progress
status: 跟进中
updated: 2026-12-02
---

# 11/27 二十六行 · ③ 重做（拷检查到合并前源码）

> 不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。不改已合的 [handtest-2026-11-27-26-row-reconciliation.md](../audit/handtest-2026-11-27-26-row-reconciliation.md)（[#1943](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1943)）。  
> 方法：把**处理 PR 合并拍**上的检查文件，拷到该 PR 的 `mergeCommit^1` 再跑。父树上失败 = **RED**（锁住了）。父树上通过 = **INVALID**（没锁住，须重写）。import / 缺导出 = **CANNOT_LOAD**（不是绿）。  
> 脚本：[run-column3-pre-merge-red.sh](../../scripts/run-column3-pre-merge-red.sh)（只跑 `node --test`）。e2e 另用 `RUN_E2E_LOCAL=true npm run test:e2e:changed -- <spec>`。

## SHA

| PR | merge | parent |
| --- | --- | --- |
| [#1921](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1921) | `73482dea` | `0ee1eaac` |
| [#1926](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1926) | `bb9e2918` | `cc454022` |
| [#1935](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1935) | `b0105b10` | `46e84358` |
| [#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942) | `95210daf` | `8ab95d61` |
| [#1865](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1865) | `13df927c` | `b81876a4` |

## 同 SHA 双环境（行 1、4、11）

对象 SHA：`8ab95d61`（含 #1935，不含 #1942）。

| 环境 | 证据 | 结果 |
| --- | --- | --- |
| 夜间 | [run 46719628538](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/actions/runs/46719628538) · `junit-full-e2e-shard-2` · `handtest-ticket-2-click-visible.spec.js` · tests=3 · failures=0 | 绿 |
| 本机 | `/tmp/ft-column3-p1942u` HEAD `8ab95d61` · `RUN_E2E_LOCAL=true npm run test:e2e:changed -- e2e/handtest-ticket-2-click-visible.spec.js --project=chromium` · 3 passed（约 22s） | 绿 |

**改记**：这三行在 SHA `8ab95d61` 上不再写「未验证」。夜间整场红是别的文件（例如 `health-shortcut-log`），不是这三条。2026-12-01 本机退出码 1 与夜间对不上，按这次同 SHA 对照视为环境/过期树，不是产品失败。

**仍不是「原话已修好」**：你尚未在固定 QA 树点过；而且下面 ③ 证明这三条 e2e 在 #1935 **之前**已经绿，锁不住 11/27 原话。

## ③ 结果

| 行 | 检查 | 父 SHA | ③ | 含义 |
| --- | --- | --- | --- | --- |
| 1、4、11 | `handtest-ticket-2-click-visible.spec.js`（来自 `b0105b10`） | `46e84358` | **INVALID**（3 passed / 18.1s） | 修前就绿；夜间/本机绿不能当成锁 |
| 3 | e2e `row 3: opening the note…`（来自 `95210daf`） | `8ab95d61` | **INVALID**（passed 1.7s） | 该条 e2e 在 #1942 前已绿 |
| 5、17 | e2e `row 5 + 17: Voice toggle and track list…` | `8ab95d61` | **RED**（`#system-tts-announcements-toggle` hidden，13.7s） | 锁住了「要不要出声 / 曲目单」可见性 |
| 8 | `guidedMeditationSpeech.test.js`（#1942） | `8ab95d61` | **RED** | 锁住辅导声门闩的单测面，不是整句原话 e2e |
| 3 | `idleSecondaryPanels.test.js` · `outsideDismissGuard.soundscape.test.js` | `8ab95d61` | **RED** | 单测锁「开音符不关其它窗」；e2e 同行 INVALID |
| 8 辅 | `systemTtsBridge.test.js` | `8ab95d61` | **CANNOT_LOAD**（`canOfferPracticeVoice` 等） | 不是绿 |
| 16 | `WideIdleMoreMenu.test.js` 侧栏再点 | `0ee1eaac`（#1921 父） | **RED**（本回合 `/tmp/c3-p1921.out`：fail 2 = embed CANNOT_LOAD + 本条） | 对该拍有效 |
| 16 | 同上 | `cc454022`（#1926 父） | 绿 | #1921 已合进该父；不算新锁 |
| 19 | `preferencesCenterCatalog.test.js` omit mindflow | `cc454022` | **RED** | 锁目录省略，不是菜单肉眼 |
| 9 | `growthJourneyDetailRhythm.test.js` 无 T58/T62 勾选 | `b81876a4` | **RED**（本回合 6 tests · 1 fail） | 只锁「没有那两框」，不是「三框/莲花累计」原话 |
| 14、15、20、22、26 | `preferenceSheetEmbed.test.js` | `0ee1eaac` / `cc454022` | **CANNOT_LOAD** | 新导出在父树上没有；不是绿 |
| 23 | `glassCardDeck.test.js` | `cc454022` | **CANNOT_LOAD** | 同上 |
| 23 辅 | `WideIdleMoreMenu.test.js` registers wide menu sheets | `cc454022` | **RED** | 锁登记，不是「跑到底下、拖不动」观感 |

未列入本表的行（2、6、7、10、12、13、18、21、24、25）本来就没有可拷的原话检查。行 8 的 **e2e** 仍缺；单测 RED 不能代替。

## 夜间单跑（发布门闩的机器半边）

新 workflow：[focus-tiger-handtest-original-sentence.yml](../../../../.github/workflows/focus-tiger-handtest-original-sentence.yml)

- 只跑 `handtest-ticket-2` 与 `handtest-ticket-3`
- UTC 02:30 + `workflow_dispatch`
- **不是**合入闸
- 邀请制首包发出前，该 job 在当时 `origin/develop` tip 须绿（`WORKFLOW.md` 第 7 款）
- `schedule` 只读默认分支 YAML：cron 从本片合进 `develop` 之后才生效。合入后可手动 dispatch 一次做底

**注意**：该 job 若绿，仍可能只是 INVALID 检查在绿。行 1/4/11 与行 3 的 e2e 须重写后，这个 job 才真正锁原话。

## 本支做了什么、还剩什么

- **已做**：③ 方法落地；含 #1942；1/4/11 同 SHA 双环境改记绿；独立夜间任务文件。
- **未做**：补 21/7/18/8 原话检查；重写 INVALID（1/4/11 e2e、行 3 e2e）；行 25 / 12 实现；你点单 1。
