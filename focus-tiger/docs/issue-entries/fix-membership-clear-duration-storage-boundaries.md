---
ledger: Wave 11-D · 会员凭证/结账、清空用户数据、专注时长、上次练习与首页 V2 钩子存储边界
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/membership-clear-duration-storage-boundaries
---

# fix/membership-clear-duration-storage-boundaries · Wave 11-D

## 范围

体检 12 个模块：focusDuration、focusTigerUserDataClear、homeLayoutV2PracticeHooks、homeMemorabiliaPreview、homeSanctuaryNavGate、idlePracticeBadges、lastHomePractice、localSentence/localSentencePolicy、localStorageCapacityAudit、localeGreeting、membershipCheckout、membershipDeviceCredential。

碰撞核对：/workspace 下全部 .tar / .tar.gz 合集（含 pr2159-waves3B-10R-52bundles.tar、waves10O-* 与 waves11* 各合集）及全部独立 .bundle、branch-bundles/ 下的 bundle，共 944 个 bundle 文件（92 个不同 HEAD），逐个按该 bundle 自身与 87faf838 的 merge-base 取改动文件；并核对在途 worktree 的已提交与未提交改动（sparse 排除或素材软链不计）。合计 405 个不同文件，与本刀 12 个白名单文件及最终改动文件交集为 0。

## 问题与修复

1. focusDuration.js（P1）：savePreferredFocusDurationMinutes / savePreferredOpenEndedFocus 吞掉 setItem 失败，不保留未落盘偏好。实测配额满时选 45 分钟写失败，随后读取回到旧的 25；再切到开放计时，savePreferredOpenEndedFocus 以存储旧值为底写入，25 + open 落盘，45 分钟的选择丢失（共同练习继续位在开放模式后还会用 loadPreferredFocusDurationMinutes 设置目标时长）。按存储对象用 WeakMap 保留未落盘的原始 JSON；三个读取函数优先使用它；存储内容与之一致或写入并回读确认成功后清除。
2. localeGreeting.js（P1）：markLocaleGreetingPlayed 写失败后，resolveLocaleGreetingPlay 读到旧状态，同一天再次切换到该语言会重复播放问候动画；之后标记另一语言时以旧状态为底写回，先前语言的记录丢失。按存储对象保留未落盘状态，读取时同一天内与存储合并；存储已包含这些语言或写入并回读确认成功后清除；跨天后丢弃未落盘副本。
3. membershipCheckout.js（P1）：confirmMembershipReturnQuery 在服务端确认后调用 markMembershipFromPayment，底层 writeEntitlementCache 吞掉配额失败，函数仍返回 unlocked: true / outcome: 'success'。实测配额满时返回 success，但本地订阅仍未解锁；main.js 据此播放付款感谢形象，desktopCheckoutConfirm 据此清除待确认标记。确认写入后回读权益缓存，订阅 periodEndsAt 与写入值不一致且非终身用户时返回 outcome: 'failed'。
4. localSentence/localSentencePolicy.js（P1）：writeLocalSentenceBackup 吞掉写失败并返回状态。它由「原子导入」importPracticeSnapshotAtomic 调用，日记 / Thought Drop / Confide 原句写失败时导入仍返回 ok: true，备份里的原句没有恢复。写入后回读，抛错或静默不落盘时抛出 local_sentence_backup_write_failed，让原子导入回滚并返回失败。

写入后都回读一次，静默不落盘的存储同样按写失败处理。

## 未改（记录）

- membershipDeviceCredential.js（P2）：persistMembershipDeviceCredentialFromBody 写失败仍返回 true，调用方都不看返回值；凭证未落盘时云端权益刷新走保留缓存的宽限路径，账单门户会提示缺少凭证。损坏值、数组、__proto__ 键均安全。
- lastHomePractice.js（P2）：写失败后读取回到旧的上次练习类型；目前产品代码只写入、没有读取调用（UI 仅 import），暂无可见影响。默认存储访问在 try 内。
- homeLayoutV2PracticeHooks.js（P2）：recordLastHomePracticeFromDefaultStorage 用 typeof localStorage 取默认存储，localStorage 被禁用时抛 SecurityError，会使五时刻 / 接地练习的选择处理中断；产品入口 main.js 启动时已直接访问 localStorage，定级 P2。
- homeSanctuaryNavGate.js（P2）：已看标记写失败后 shouldShowHomeSanctuaryNavPulse 仍为 true；导航脉冲绘制已在 L2 移除，暂无可见影响。
- focusTigerUserDataClear.js：委托 localStateKeys.clearAllFocusTigerLocalState（范围外），单键 removeItem 失败被忽略，仍返回全部键名，清空可能不完整却看似成功（范围外，P2）。
- localeGreeting.js（P2）：默认参数直接读 globalThis.localStorage，存储被禁用时抛 SecurityError；调用链上游 sceneAnimationDispatcher 的默认参数同样直接读取（范围外）。
- idlePracticeBadges.js、membershipCheckout.js 的只读函数默认参数同样直接读 localStorage，调用方均显式传入 storage（P2）。
- homeMemorabiliaPreview.js、localStorageCapacityAudit.js：只读，损坏值安全回退。无 P0/P1。
- membershipCheckout.js（P2）：markMembershipFromPayment 接受无法解析的 periodEndsAt 字符串（如 'abc'），权益判定把它当作有效订阅；来源是服务端确认响应。
- 备份恢复或其它模块直接改写这些键时，若本会话有未落盘副本且内容不同，读取仍优先副本，直到存储与之一致或下一次写入成功（P2，与前几刀同类处理一致）。

## 本地验证

- 基线：10 个相关单测文件 44/44 通过。
- 新增 src/core/membershipClearDurationBoundaries.wave11d.test.js 13 条。
- 未标已验。
