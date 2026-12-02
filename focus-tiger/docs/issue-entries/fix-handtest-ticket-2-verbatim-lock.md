---
ledger: 11/27 手测 · 单 2 点了必须看见
kind: progress
status: 跟进中
updated: 2026-12-02
---

# 单 2 · 原话锁（行 1 / 4 / 11；行 21 未锁上）

来源：11/27 附加截图 + PO 当面确认。主基准 `e8c17d96`。窗末 `fc5d76ae` 未跑。

## 截图与当面确认

| 行 | 窗 | 页里 | 进路 | 机器结果（Chromium / `e8c17d96` → 本支） |
| --- | --- | --- | --- | --- |
| 1 | 正常宽 1280×900 | 收藏空（无图无句）；空态句在 DOM 但当时看不见 | Idle 记忆轨打开收藏 | **先红**：内层 `min-height: 0`。本支 `12rem` **绿** |
| 4 | 同 | 无 QA 参数 | 记忆轨 Inspiration | **先红**：`#ft-wide-more-radial` 仍可见。本支 **绿** |
| 11 | 同 | Idle，没在静坐，底下没有 Pause HUD | ⋯ 菜单 Daily noticing → Continue | e2e HUD 路径在基准上也绿；截图关句 “Thank you for pausing here.” 用文案单测先红，本支改关句后绿 |
| 21 | 同 | 已入圈 · `sessionMinutes=10` · Arrival→Here&Now · 墙钟≥60s 再 Rise | Rise → Skip Reflection → 留痕迹点一项 | **先红**：点短语无 picker 反馈。进路 SSOT `e2e/helpers/handtest-focus-circle-witness-path.js` · row 21 e2e |

URL 只用 `?product=1`。不种收藏 SKU。

## 配方

[e2e/handtest-ticket-2-click-visible.spec.js](../../e2e/handtest-ticket-2-click-visible.spec.js)
