# fix/home-v2-right-hidden-rows

| 功能 | 类型 | 状态 | 测试步骤 | 用户反馈 | 严重度 | 处理承诺 | 本地访问路径 | 最后更新日期 |
|---|---|---|---|---|---|---|---|---|
| 首页 v2 右栏闸关行真隐藏 | UI/交互 | 待人工测试 | **主路径（宽屏 · `?product=1`）**：右栏第一张是 Sit with Yin，点了 0–1 秒内打开安静地在一起。Thought Drop 卡看不见、点不到。地址加 `?confide=1` 后仍看不见 Thought Drop 卡，但倾听耳可见；点 Sit with Yin 仍打开安静地在一起。关 `homeLayout=off` 后旧首页不变。**自动化**：`homeLayoutV2DesignFreezeSkeleton.test.js`（hidden 行 `display:none`）、`e2e/home-layout-v2-1c.spec.js`（可见性 + 点击）。**不测**：Electron 首包倾诉卡、把倾诉改成右栏第一行。 | — | — | — | `http://127.0.0.1:5174/?product=1` · `http://127.0.0.1:5174/?product=1&confide=1` · `[data-testid=ft-home-v2-skeleton-right-sit-yin]` · `[data-testid=ft-home-v2-skeleton-right-thought-drop]` | 2026-12-16 |
