# feat/return-after-gap-welcome-line

| 功能 | 类型 | 状态 | 测试步骤 | 用户反馈 | 严重度 | 处理承诺 | 本地访问路径 | 最后更新日期 |
|---|---|---|---|---|---|---|---|---|
| 断练回访横幅 vs Practice Study 邀请卡 / 方向更新条 | UI/交互 | 待人工测试 | ① 宽屏 EN，`cold-start-goal-options-seen.v1="2"`，有资格出 Practice Study 邀请：首页约 9–10 秒邀请卡出现时，`#in-app-reminder-banner` 不得盖在下面仍可见，且 `return-after-gap-welcome-shown.v1` 不得提前写成今天。关邀请后再看横幅是否仍可按「同日一次」规则出现。② 1280 宽屏 EN 关掉冷启动小册、以及 375 窄屏 JA：`optsSeen=1` 且屏幕上没有方向更新条时，回访横幅应能弹出，`shown` 不得一直为 null。专注中仍不打断。 | 模拟点击复测：邀请卡盖住横幅并提前写 shown；optsSeen=1 空闲首页被永久判 busy。 | — | — | 本分支 Vite 首页 | 2026-12-18 |
