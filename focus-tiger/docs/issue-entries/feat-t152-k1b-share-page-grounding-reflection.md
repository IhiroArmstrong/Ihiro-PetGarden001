---
ledger: T152-K1b · 分享落地页支持 grounding 与 reflection 自定义仪式步骤
kind: progress
status: 待合入
updated: 2026-12-29
---

# feat/t152-k1b-share-page-grounding-reflection（2026-12-29，Asia/Shanghai）

分支 `feat/t152-k1b-share-page-grounding-reflection`，基线 `origin/develop` @ `dbaa3861d`。只改 `marketing-site/share.js`、`marketing-site/share.test.js` 与本记录；不改 `marketing-site/share.html` 与 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

T152-K1 在自定义仪式与分享载荷中新增 `grounding` 与 `reflection` 步骤。分享落地页只接受原来 4 种步骤，收到含新步骤的分享时会判定内容无法展示。

## 改动

- 按 T152-K1 分享契约读取 `kind`（`grounding` / `reflection`）、`durationSec` 与可选 `text`（最多 120 字）。分享信封仍为 `custom-ritual-share`，`shareVersion` 与 `schemaVersion` 均为 1，最多 12 步。
- `grounding`：与 silence 步骤同样计入总时长，缺省或非法时长回落 60 秒，上限 86400 秒；可显示引导语。
- `reflection`：可无提示语；显示为可跳过的可选步骤。即使带有自动跳过倒计时，也不计入总时长。
- 新步骤提供 EN / JA / ZH 文案。默认跟随仪式 `locale`；T152-K1 分享契约只携带 `en` / `ja`，因此中文浏览器访客打开含新步骤的分享时，这两种新步骤显示中文。
- 用户文本沿用既有清洗与 `textContent` 渲染，忽略载荷中的额外标签字段。
- 原 4 种步骤 `breath` / `silence` / `bell` / `prompt` 的解析与展示保持不变。
