# fix/presence-signals-onopen

| 宽/窄点「在场信号」不得 onOpen 崩溃 | UI可见 | 待人工测试 | **主路径（宽 1280×900 · `?product=1`）**：Idle → ⋯ → 记录组 → 点「在场信号」。1 秒内出现在场信号面板；控制台没有 `Cannot read properties of undefined (reading 'onOpen')`。**回流（窄 375×667）**：抽屉里同一行再点一次，面板仍打开、同样没有这条错。**自动化**：`e2e/presence-signals-onopen.spec.js`（先红后绿）；控制台守卫允许名单不再收录此项。 | 夜间探索 / 宽屏登录行守卫旁注：点这一行必报 onOpen。 | — | — | `http://127.0.0.1:5173/?product=1` · `[data-proxy=presence-signals]` · `#presence-signals-panel` | 2026-12-05 |
