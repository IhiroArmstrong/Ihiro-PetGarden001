# fix/return-after-gap-resync-on-dismiss

| 功能 | 类型 | 状态 | 测试步骤 | 用户反馈 | 严重度 | 处理承诺 | 本地访问路径 | 最后更新日期 |
|---|---|---|---|---|---|---|---|---|
| 断练回访横幅 vs 邮箱坐完提示卡 | UI/交互 | 待人工测试 | Mac 宽屏：关掉 Practice Study 邀请卡后若 `#email-journey-sit-complete-prompt` 仍在，顶部 `#in-app-reminder-banner` 不得露出，且 `return-after-gap-welcome-shown.v1` 不得提前写成今天。点邮箱提示卡 Not now（或保存后卡片消失）后 1–2 秒内回访横幅干净弹出并写入当日 `shown`；同日刷新不重复。专注中仍不打断。 | 模拟点击：邮箱提示卡盖住回访横幅却仍提前写 shown。 | — | — | 本分支 Vite 首页 | 2026-12-19 |
