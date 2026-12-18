---
ledger: Wave 10-U · CalmAction / PresenceField / Audio Cue 本地存储边界与定时器竞态体检
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/calm-action-presence-audio-cue-boundaries
---

# fix/calm-action-presence-audio-cue-boundaries · Wave 10-U

## 范围

体检 12 个模块：`CalmActionArriveStore`、`CalmActionRecoverStore`、`CalmActionReflectStore`、`CalmActionTransitionStore`、`presence-field/presenceFieldStore`、`presenceFieldMode`、`presenceFieldSession`、`sessionCuePreference`、`SessionCueController`、`sessionIntervalScheduler`、`ambientAudition`、`ambientEntitlement`。

碰撞核对：`pr2159-waves3B-10R-52bundles.tar`（52 个）、`waves10O-10S-5bundles.tar`（5 个）与 `/workspace/*.bundle` 全部独立 bundle，逐个按该 bundle 自身与 `87faf838` 的 merge-base 取改动文件，并核对 3 个在途 worktree（375 签到面板、乙 10-C、丙 10-T）的已提交与未提交改动；与本刀 12 个白名单文件交集为 0。

## 问题与修复

1. **`sessionCuePreference.js`（P1）**：`persistSessionCuePref` 吞掉 `setItem` 的 `QuotaExceededError` / `SecurityError` 并返回新偏好，但没有保留未落盘副本。四个写入函数都先 `readSessionCuePref` 再合并，所以写入失败后，下一次改另一项提示音设置会以存储里的旧值为底，把刚改的设置丢掉。实测配额满时：选「间隔 3 分钟」→ 打开开始/结束铃总开关 → 间隔回到 0；再拖提示音音量 → 总开关也回到关。`SessionCueController._pref` 随之被旧值覆盖，本场间隔磬不再响。按存储对象用 `WeakMap` 记录未落盘偏好；读取优先返回该副本，写入成功后清除。

## 未改（记录）

- 四个 `CalmAction*Store.js`：纯内存选句，不读写本地存储，无定时器。无 P0/P1。
- `presenceFieldStore.js`：读写均有 `try/catch`，写失败返回 `false`，面板回弹并提示保存失败。无 P0/P1。
- `presenceFieldMode.js`、`sessionIntervalScheduler.js`：纯函数，`NaN` / `Infinity` / 负数输入被收敛或判为 disabled。无 P0/P1。
- `ambientAudition.js`：查询参数时长解析对非法值回退默认并夹在上下限内。无 P0/P1。
- `ambientEntitlement.js`、`presenceFieldSession.js`、`SessionCueController.js`：默认参数直接读 `globalThis.localStorage` / `localStorage`，存储被禁用时 `SecurityError` 会抛出；但产品入口 `main.js` 在更早处已直接读 `localStorage`，且调用方都显式传入 storage，定级 P2。
- `SessionCueController.js`（P2）：结束铃播放中若开始铃响起（开始铃开启时快速开下一场），结束铃的 `onCueEnded`（停环境音）因 epoch 失效被跳过；`cancelPending` 不移除 `ended` / `error` 监听，提前 Rise 多次会累积失效监听（旧监听按 epoch 直接返回，不会误触发）。记入二期。
- `presenceFieldSession.js`（P2）：`destroy` 之后若仍被 `tick`，可见状态下会重新挂上光瓣节点；取决于调用方生命周期。

## 本地验证

- 基线：10 个现有单测文件 64/64 通过。
- 新增 `src/audio/calmActionPresenceAudioBoundaries.wave10u.test.js` 3 条。
- 未标已验。
