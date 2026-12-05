---
id: nightly-explore-harness-stabilize
kind: feature
status: 进行中 · 旁支待合
updated: 2026-12-05
---

夜间探索 harness 稳定化（H）+ 窄屏降级：默认 1280×900 宽屏；窄屏与全菜单窄屏段须 `FT_EXPLORE_INCLUDE_NARROW=1`；develop workflow 只跑 12/8 gate。伴侣窗 420 不加宽；`companion-window-narrow-scroll.spec.js` 用 mouse.wheel 验 honesty / companion 进视口，并断言点击后面板（honesty `#honesty-check-in`、companion `.session-start-dock__panel`）；另跑 420×560。companion/honesty 的 E5 无信号 **待证实**（不是已证实的分类器漏认）。E6、E7 第二期，当前未实现。results.json 不进 git。有意 skip：全菜单窄屏段默认不跑；伴侣窗 spec 跳过 `local-acceptance`（CI 用 chromium）。PR 描述须含 `Test-Weakening-Ack`。
