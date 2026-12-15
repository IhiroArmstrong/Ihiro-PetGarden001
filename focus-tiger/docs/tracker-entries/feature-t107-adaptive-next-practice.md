# feature/t107-adaptive-next-practice

| T107 按体验选下一练 | UI可见 | 待人工测试 | **主路径（宽 1280×900 · `?product=1`）**：Sit → 跳过到达 → 结束进 Reflection → 点顺：0–1 秒内见 `[data-testid=adaptive-next-practice]` 与一条建议 chip；点 chip 才开下一练，不自动开表。点「先不用」建议消失。点倦：见短一档或「先停一下」，不加码。跳过打卡：无新建议或只回显上次。Preferences → How Yin may speak 关掉适应 → 不再出现本刀建议。**窄屏 375**：建议不另开遮罩。**付款 FAB**：不变。**自动化**：`node --test src/core/adaptiveNextPractice.test.js`；e2e `awaken-check-in.spec.js` 锁顺之后 chip 出现。 | — | — | — | `http://127.0.0.1:5173/?product=1` · `#tiger-reflection-moment` · `[data-testid=adaptive-next-practice]` | 2026-12-06 |
