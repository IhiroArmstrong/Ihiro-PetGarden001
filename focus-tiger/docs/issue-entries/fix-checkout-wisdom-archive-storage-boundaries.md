---
ledger: Wave 11-C · 桌面结账待确认、自定义仪式完成、每日智慧/禅语与遥测/归档本地存储边界
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/checkout-wisdom-archive-storage-boundaries
---

# fix/checkout-wisdom-archive-storage-boundaries · Wave 11-C

## 范围

体检 14 个模块：cloudPresenceDegradedHint、coldStartGoalSessionRuntime、collectionsBehavioralScarcity、confideHelpEntryTelemetry、confideObservationTelemetry、contemplativeArchiveSeal、customRitualCompletion、dailyWisdom、dailyZenQuote、debugScenarioReset、desktopCheckoutConfirm、desktopCheckoutPending、entrySignalDiscoveryIdlePass、eveningPracticeFacts。

碰撞核对：/workspace 下全部 .tar 合集（含 pr2159-waves3B-10R-52bundles.tar 与 waves10O-* 各合集）及全部独立 .bundle、branch-bundles/ 下的 bundle，逐个按该 bundle 自身与 87faf838 的 merge-base 取改动文件；并核对在途 worktree 的已提交与未提交改动（sparse 排除造成的素材「删除」不计）。与本刀 14 个白名单文件及最终改动文件交集为 0。

## 问题与修复

1. desktopCheckoutPending.js（P1）：markDesktopCheckoutPending 吞掉 sessionStorage.setItem 的失败，也不保留标记。桌面壳靠这个标记在窗口重新获得焦点或每 2.5 秒轮询时确认外部 Stripe 结账；写失败后 readDesktopCheckoutPending 读到空，已付款的结账不会在壳内确认。clearDesktopCheckoutPending 的 removeItem 失败时旧标记仍在，确认成功后再次轮询会重复判定成功、重复播放感谢。按 sessionStorage 对象用 WeakMap 保留未落盘的标记或「已清除」记录；读取优先使用它；存储内容与之一致后清除。写入后回读，静默不落盘同样按失败处理。未落盘标记仍按 2 小时窗口过期。
2. contemplativeArchiveSeal.js（P1）：markContemplativeArchiveSealRevealed 写失败后返回新状态，但下一次 readContemplativeArchiveSealState 读到旧存储，已揭示的印章又变成未揭示，仪式后 shouldAutoReveal 再次为真，同一印章重复自动弹出；之后揭示下一枚时以旧列表为底写回，先前那枚丢失。按存储对象用 WeakMap 保留未落盘的已揭示 id，读取时与存储合并；存储已包含这些 id 或写入并回读确认成功后清除；clearContemplativeArchiveSealState 同时丢弃未落盘副本。
3. cloudPresenceDegradedHint.js（P1）：maybeShowCloudPresenceDegradedHint 直接调用 sessionStorage.getItem / setItem，没有 try/catch。sessionStorage 被禁用（SecurityError）时异常从 quietTogetherPresence / focusCirclePresence 的网络失败 catch 块里抛出，使在场轮询请求变成 rejected。改为捕获异常，并用模块内标记保证本会话最多提示一次。

## 未改（记录）

- desktopCheckoutConfirm.js：自身不直接读写存储，经 desktopCheckoutPending 读写，随第 1 条一并修好。
- dailyZenQuote.js（P2）：writeDailyZenQuotePoolV2 写失败后，「今日已打开」标记丢失，hasOpenedInsightSparkToday 返回 false；当日句子按日期确定，内容不变。
- dailyWisdom.js：委托 DailyWisdomStore（范围外）。DailyWisdomStore 实例每次新建，_read 会用存储旧值覆盖内存态，写失败后当日句子可能重选（P2，范围外）。
- customRitualCompletion.js：委托 DailyCompletionStore / PracticeDaysStore / LotusPondStore（范围外），每次调用新建实例，写失败时完成记录不落盘但仍返回 recorded: true（范围外，记录）。
- confideHelpEntryTelemetry.js（P2）：计数写失败后下一次从旧值累加，计数偏少；count 为 Infinity 时读出 Infinity。仅本地遥测。
- confideObservationTelemetry.js（P2）：summarizeConfideObservationEvents 中 chipId 为 constructor / __proto__ 时计数显示异常；未污染 Object.prototype。仅遥测汇总。
- entrySignalDiscoveryIdlePass.js（P2）：streak 为 Infinity 时保持 Infinity；跟踪器缓存在内存中，同一实例不受写失败影响。
- eveningPracticeFacts.js：写入失败返回 false，读取无内存副本；损坏值、非法小时/分钟均被过滤。无 P0/P1。
- coldStartGoalSessionRuntime.js、collectionsBehavioralScarcity.js、debugScenarioReset.js：无 P0/P1。debugScenarioReset 仅调试路径，removeItem 已有 try/catch。
- 备份恢复或其它模块直接改写这些键时，若本会话有未落盘副本且内容不同，读取仍优先副本，直到存储与之一致或下一次写入成功（P2，与前几刀同类处理一致）。

## 本地验证

- 基线：17 个相关单测文件 88/88 通过。
- 新增 src/core/checkoutWisdomArchiveBoundaries.wave11c.test.js 12 条。
- 未标已验。
