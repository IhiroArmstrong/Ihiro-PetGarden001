# fix/handtest-ticket-2-verbatim-lock

| 功能 | 类型 | 状态 | 测试步骤 | 用户反馈 | 严重度 | 处理承诺 | 本地访问路径 | 最后更新日期 |
|---|---|---|---|---|---|---|---|---|
| 单 2 原话锁（11/27 行 1、4、11、21） | UI/交互 | 待人工测试 | **自动化锁**：e2e/handtest-ticket-2-click-visible.spec.js（宽 1280×900；行 1/4/11；行 21 入圈 Sit≥60s Rise 留痕迹点一项关窗或见失败原因 · helper `e2e/helpers/handtest-focus-circle-witness-path.js`）。**人只补**：固定 QA 树按原话点这四行。夜间单跑绿不算发布证据。 | 11/27 附加截图 + 当面：窗是正常宽度；收藏当时空；觉察从菜单进；行 21 入圈后 Sit Rise | — | — | http://127.0.0.1:5173/?product=1 · `[data-testid=focus-circle-witness-picker]` | 2026-12-02 |
