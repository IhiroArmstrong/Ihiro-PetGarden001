# fix/home-v2-right-hidden-rows

| 功能 | 类型 | 状态 | 测试步骤 | 用户反馈 | 严重度 | 处理承诺 | 本地访问路径 | 最后更新日期 |
|---|---|---|---|---|---|---|---|---|
| 首页 v2 右栏 Thought Drop 恢复 | UI/交互 | 待人工测试 | **主路径（宽屏 · `?product=1`）**：右栏五卡顺序 Sit with Yin → Thought Drop → Guided → Question → Practice log；Thought Drop **无** `hidden`，点卡 0–1 秒内见 `[data-testid=confide-to-yin-card]`（非仅危机 toast）。`?confide=1` 时倾听耳仍可见，Thought Drop 卡仍可见可点。点 Sit with Yin 仍打开安静地在一起；`?homeLayout=off` 仍为旧首页。**自动化**：`e2e/home-layout-v2-1c.spec.js` · `homeLayoutV2RightWire.test.js` · `confideUserVisibilityGate.test.js`。**不测**：重开 Local AI 自动生成。 | — | — | — | `http://127.0.0.1:5174/?product=1` · `http://127.0.0.1:5174/?product=1&confide=1` · `[data-testid=ft-home-v2-skeleton-right-thought-drop]` | 2026-12-16 |
