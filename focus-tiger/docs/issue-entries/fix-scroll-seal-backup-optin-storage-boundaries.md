---
ledger: Wave 11-F · 正念卷轴、芥子印、练习聚合/印记、备份开关与漏斗/深链应用的存储边界
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/scroll-seal-backup-optin-storage-boundaries
---

# fix/scroll-seal-backup-optin-storage-boundaries · Wave 11-F

## 范围

体检 13 个模块：mindfulnessScroll、momentWhispersGate、monetizationFunnelOptIn、monetizationFunnelUpload、monetizationIntentFunnel、mustardSeedSeal、newsletter/newsletterDigestSeen、practiceAggregate、practiceBackup/emailJourneySitCompletePrompt、practiceBackup/practiceBackupOptIn、practiceDeepLinkApply、practiceImprint、practicePaperFacts。

碰撞核对：/workspace 下全部 .tar / .tar.gz 合集（含 pr2159-waves3B-10R-52bundles.tar、waves10O-* 各合集）及全部独立 .bundle、branch-bundles/ 下的 bundle，共 961 个 bundle 文件（967 个 head、93 个不同 HEAD），逐个按该 bundle 自身与 87faf838 的 merge-base 取改动文件；并核对在途 worktree 的已提交与未提交改动。合计 408 个不同文件，与本刀 13 个白名单文件及最终改动文件交集为 0。

## 问题与修复

1. mindfulnessScroll.js（P1）：appendMindfulnessScrollSave 的 setItem 没有 try/catch。配额满时 QuotaExceededError 从 saveMindfulnessScroll 抛出（图片其实已下载），调用方 saveScroll 的 await 变成 rejected，成功/失败提示都不显示；保存记录也丢失。改为捕获异常，按存储对象用 WeakMap 保留未落盘的保存记录，读取时与存储按 id 合并；写入后回读确认，下一次写成功后清除。
2. momentWhispersGate.js（P1）：markMomentWhisperSeen → writeMomentWhispersSeen 吞掉写失败，下一次 readMomentWhispersSeen 读到旧值，同一会话里已看过的时刻低语会再次出现；标记另一个时刻时以旧值为底写回，先前的标记丢失。按存储对象保留未落盘的已看标记，读取时合并。
3. newsletter/newsletterDigestSeen.js（P1）：writeLastSeenNewsletterDigestId 吞掉写失败，下一次同步读到空或旧 id，同一期 NEWSLETTER-DIGEST 会重复写入站内通知。按存储对象保留未落盘的 lastDigestId。
4. practiceBackup/emailJourneySitCompletePrompt.js（P1）：recordEmailJourneySitCompletePromptDismiss 写失败返回 false，但调用方忽略返回值，也没有内存记录；「永久关闭」的坐后邮件恢复提示在同会话下一次坐完又出现。写失败或静默不落盘时记住已关闭，读取报告 dismissed: true。返回值改为以回读结果为准。
5. mustardSeedSeal.js（P1）：persistSealState 吞掉写失败，markMustardSeedSealRevealed 返回新状态，但下一次读取回到旧存储，已揭示的诗偈又变成未揭示，仪式后会重复自动弹出；之后揭示下一则时以旧列表为底写回，先前那则丢失。clearMustardSeedSealState 的 removeItem 失败时旧状态仍在。按存储对象保留未落盘状态或「已清除」记录，读取时合并已揭示 id。
6. practiceImprint.js（P1）：persistPracticeImprintState 吞掉写失败。syncPracticeImprintAwards 写失败后下一次读取回到旧存储，同一批纪念印被当作 newlyAwarded 再次返回；markPracticeImprintRevealed 写失败后该印仍是未揭示，仪式后重复自动弹出。clearPracticeImprintState 失败时旧状态仍在。处理方式同第 5 条。
7. practiceBackup/practiceBackupOptIn.js（P1）：writePracticeBackupOptIn / clearPracticeBackupOptIn 吞掉失败。用户关闭云备份（disablePracticeBackupAndDeleteCloud 或面板清除）时若 removeItem/setItem 失败，读取仍是 enabled + 凭证，canPracticeBackupUpload 仍为 true，之后的静默上传继续。按存储对象保留未落盘的目标状态或「已清除」，读取优先使用它。
8. monetizationFunnelOptIn.js（P1）：writeMonetizationFunnelOptInState 吞掉写失败。用户在隐私面板关闭意愿漏斗上传后，若写失败，isMonetizationFunnelOptInEnabled 仍为 true，flushMonetizationFunnelUpload 继续上传；之后的上传元数据补丁也会以旧的 enabled: true 写回。按存储对象保留未落盘状态，读取优先使用它。

写入后都回读一次，静默不落盘的存储同样按写失败处理。未落盘副本在存储内容与之一致、存储被其它写入改动（如备份恢复）、或下一次写入成功后清除。

## 未改（记录）

- monetizationIntentFunnel.js（P2）：record 写失败后计数不落盘，下一次从旧值累加，本地漏斗计数偏少；存储里的 counts 若含 constructor 键会保留在对象自有属性上，未污染 Object.prototype，上传前 sanitize 会过滤。
- monetizationFunnelUpload.js：flush 有 inFlight 去重与节流；默认参数直接读 globalThis.localStorage，存储被禁用时可能抛 SecurityError，但调用为 fire-and-forget（P2）。
- practicePaperFacts.js：setPracticePaperHidden 写后回读，失败返回 false，调用方据此不继续；损坏日期/分钟被过滤。无 P0/P1。
- practiceAggregate.js：只读聚合，数值均做有限性与非负处理。无 P0/P1。
- practiceDeepLinkApply.js：纯函数，不读写存储。无 P0/P1。
- 损坏 JSON、数组冒充对象、__proto__ 键：13 个文件读取均安全回退，未发现原型污染。
- 备份恢复或其它模块直接改写这些键时，若本会话有未落盘副本且存储未被改动，读取仍优先副本（P2，与前几刀同类处理一致）。

## 本地验证

- 基线：14 个相关单测文件 117/117 通过。
- 新增 src/core/scrollSealBackupOptinBoundaries.wave11f.test.js 19 条。
- 未标已验。
