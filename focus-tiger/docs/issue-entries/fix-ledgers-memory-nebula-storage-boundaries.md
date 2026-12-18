---
ledger: Wave 10-X · 账本、修行记忆、Confide 记忆与 Nebula/V2 存储的配额/损坏值/原型污染边界
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/ledgers-memory-nebula-storage-boundaries
---

# fix/ledgers-memory-nebula-storage-boundaries · Wave 10-X

## 范围

体检 13 个模块：coPracticeSessionJoinLedger、confide/confideFavorableDisagreementLedger、confide/confideMemoryList、confide/confidePreferenceHonesty、customRitual/customRitualBackup、dailyNoticing/dailyNoticingMemory、focusCoinsLedger、focusEssenceLedger、healthShortcutLogPreference、homeLayoutV2Phase2Stores、inviteOutcomeStore、journeyPracticeMemory、mindflowNebula/mindflowNebulaStore。

碰撞核对：/workspace 下全部 .tar 合集（含 pr2159-waves3B-10R-52bundles.tar 与 waves10O-* 各合集）及全部独立 .bundle，逐个按该 bundle 自身与 87faf838 的 merge-base 取改动文件；并核对在途 worktree 的已提交与未提交改动。与本刀 13 个白名单文件及最终改动文件交集为 0。

## 问题与修复

utils/Storage.js 的 setStorage 会吞掉 setItem 的 QuotaExceededError / SecurityError，所以调用方的 try/catch 接不到写失败。

1. coPracticeSessionJoinLedger.js（P1）：writeSessionDurationOfferRows 写后只比较行数。完成一场会原地改行，行数不变，所以配额满时 completeCoPracticeTimedSession 仍返回 true，但完成分钟没有落盘。之后下一场开始时以存储里的旧行为底重写，这场的完成记录就永久丢失；共修赠图的 B 日判定 isTimedSessionBJoin 也读不到这场。开始一场时若写失败，行同样丢失，之后完成时找不到该行，返回 false。改为按内容回读比对，写失败返回 false，并按存储 key 保留未落盘的行；读取优先返回该副本，写成功后清除。clearSessionDurationOfferRecords 原来写失败也返回 true，改为回读确认为空才返回 true。
2. inviteOutcomeStore.js（P1）：recordInviteOutcome 写失败返回 false，但不保留未落盘记录；之后下一条记录成功写入时以旧存储为底，丢掉上一条。改为写失败时按存储 key 保留未落盘记录，读取优先返回该副本，下次写成功后一并落盘并清除。clearInviteOutcomeRecords 写失败也返回 true，改为回读确认为空才返回 true。原有单测「does not persist when localStorage write is a no-op」断言写失败后读取为空，按新行为改为断言存储为空、会话内仍能读到该记录，并补上下次写成功后一并落盘的断言。
3. dailyNoticing/dailyNoticingMemory.js（P1）：writeDailyNoticingDayRecord 吞掉写失败，没有保留；当天记录写失败后，第二天写入会以旧历史为底，丢掉当天记录。按存储对象用 WeakMap 保留未落盘历史，写成功后清除。
4. journeyPracticeMemory.js（P1）：writeJourneyLogExtended 吞掉写失败，没有保留。sourcesSeen 不会从历史重建，实测第二天新增的来源写失败后，第三天同步以旧值为底，sourcesSeen 仍只有第一个来源，practice-variety 里程碑不再解锁。按存储对象用 WeakMap 保留未落盘的 memories / sourcesSeen，写成功后清除。

## 未改（记录）

- focusCoinsLedger.js、focusEssenceLedger.js：纯函数，不读写存储。损坏的日状态（字符串、null、超大值）被 nonNegInt 收敛或只会让当日封顶提前，不抛错；__proto__ 键不污染原型。cloneDay 遇到字符串日状态会带上数字下标键，P2。
- customRitual/customRitualBackup.js：规范化后才处理，损坏结构回退空库，__proto__ 键不污染。backupPayloadContainsUserAudioBytes 遇到循环引用或 BigInt 会抛错，但入参来自 JSON 备份，实际不会出现，P2。
- confide/confideMemoryList.js、confide/confidePreferenceHonesty.js、confide/confideFavorableDisagreementLedger.js、homeLayoutV2Phase2Stores.js：不直接读写本地存储，无 P0/P1。
- healthShortcutLogPreference.js、mindflowNebula/mindflowNebulaStore.js：读写都有 try/catch，写失败返回 false。无 P0/P1。
- inviteOutcomeStore.js（P2）：ts 为 Infinity 时写入后变成 null，该行在下次读取时被规范化丢弃。
- dailyNoticingMemory.js（P2）：promptIds 若是字符串，会被当作字符数组取首字符当提示 id。
- journeyPracticeMemory.js（P2）：writeJourneyLog 在 journeyLogGate.js（范围外）同样吞掉写失败，旅程条目本身仍可能在配额满时丢失。

## 本地验证

- 基线：15 个现有单测文件 89/89 通过。
- 新增 src/core/ledgersMemoryNebulaBoundaries.wave10x.test.js 6 条。
- 未标已验。
