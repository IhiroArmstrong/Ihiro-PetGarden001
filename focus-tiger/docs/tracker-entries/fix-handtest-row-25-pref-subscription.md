# fix/handtest-row-25-pref-subscription

| 单 5 行 25 设置无订阅约价 | UI/交互 | 待人工测试 | **自动化**：`e2e/handtest-row-25-pref-subscription.spec.js`（宽屏 Preferences 无 Subscription / 约价；Support FAB 仍可见）。`preferencesCenterCatalog.test.js` · `idleChromeOrchestration.test.js`。**人只补**：固定 QA 树 ⋯ → Preferences 滚到底，确认无订阅行；点右上 Support 仍能开会员卡。仪式锁行仍可开同一张卡。 | 11/27 原话「设置底部订阅和大约价格删掉；付款只走 Support」 | — | — | http://127.0.0.1:5173/?product=1 · `#yin-support-fab` · `#ft-wide-more-menu [data-proxy=membership]` 应为 0 | 2026-12-02 |
