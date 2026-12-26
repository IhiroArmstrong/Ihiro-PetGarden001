---
ledger: 清单 #13 · 5 格转化漏斗第 3–4 格 opt-in 上报扩展
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/wire-funnel-steps-3-4-opt-in-callsites

状态：**跟进中**（未标已验）。基线 `origin/develop` `aad46f65b`。未改 `ISSUE_LEDGER.md` 已有行。

## 背景

`#2645` 已加入 `app_first_launch`、`first_practice_complete`、`local_ai_trial_used`、`local_ai_trial_exhausted` 四个里程碑事件与幂等辅助方法，但尚未接到实际调用点。本刀补接线。

## 调用点

- 启动入口：`src/core/RetentionTelemetry.js` 的 `RetentionFunnelStore.noteAppOpen()`（`main.js` 启动末尾已调用，本刀不改 `main.js`）。进入时调用新模块 `noteMonetizationFunnelAppLaunch()`，整体 try/catch，不影响留存记账。
- `app_first_launch`：启动时 `appFirstLaunchOnce()`，按已存计数去重，每台设备只记一次。
- `first_practice_complete`：启动时在 `DailyCompletionStore.prototype.recordCompletion` 与 `PracticeDaysStore.prototype.markToday` 上各包一层（只包一次，原返回值不变）。前者覆盖计时达标、Honesty 补登、微仪式 / 60 秒起步、自定义仪式；后者在分钟数 > 0 时覆盖引导冥想等只写练习日的路径。`DailyCompletionStore.js` 已被待推 bundle 占用，故不直接改它。记录走 `firstPracticeCompleteOnce()`，只记一次；无效时长（返回 null）与 0 分钟的 markToday 不计。
- `local_ai_trial_used` / `local_ai_trial_exhausted`：免费本机 AI 试用由 Electron 主进程在生成成功后直接 `localStorage.setItem('samatia.free-local-ai-trials.v1', …)` 写入渲染进程，渲染侧没有函数被调用。启动时在该 localStorage 实例上包一层 `setItem`，写入该 key 后读取已用次数，把匿名 `local_ai_trial_used` 计数补齐到实际已用次数（上限 3）；已用满 3 次时 `localAiTrialExhaustedOnce()` 只记一次。Thought Drop 与 Reflection 共用这一个计数，不会重复计。启动时也会补齐上次启动前已消耗的次数。

## 口径

- opt-in：沿用 `#2645` 合同。本地只存匿名计数；上传仍由 `monetizationFunnelUpload.js` 把关，Privacy 漏斗 opt-in 关闭（默认）时不构造载荷、不发网。
- 去重：三个 once 事件按已存计数去重；`local_ai_trial_used` 只补差、上限 3，重复同步不会增加。
- 零 PII：里程碑事件只存事件名、时间戳，track / source / layout 为空；不传目标、日记、对话文本或标识。

## 测试

- 新增 `src/core/monetizationFunnelSteps34Callsites.test.js`：经 `noteAppOpen` 走真实单例，覆盖重复启动、重复完成、微仪式路径、试用第 1/2/3 次与第 3 次用尽后不重复、启动补齐、零 PII、opt-in 关/开上传。
- 定向单测 Node 24 与 Node 20 均通过。

## 未做

- 未跑浏览器 / Playwright；未标已验。
- Ritual Flow 完成不写 DailyCompletionStore / PracticeDaysStore，不计入 first_practice_complete。
