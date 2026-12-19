---
ledger: '#2283 后续 · 1280×800 Mindful Theater 首屏第 2 行右卡标题末行仍被网格底边裁切'
kind: progress
status: 跟进中
updated: 2026-12-19
---

# fix/zencinema-1280-grid-clip

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `7652543b2`。一 PR 一事：只改 `ZenCinemaCardUI.js` 网格 `max-height` 上限与对应定向单测；未动 `ISSUE_LEDGER.md`。

## 根因
#2283 把 `.zen-cinema-card__grid` 上限从 `min(42vh, 280px)` 提到 `min(56vh, 296px)`，但其几何估算偏低。1280×800 实测第 2 行右卡（《The Rarest Porcelain on Earth…》）底边在网格顶下方 311.2px，加 3px 底部留白需 ≥314.2px；第 3 行从 319.2px 开始。

## 改动
- `max-height: min(56vh, 296px)` → `min(56vh, 316px)`。
- 定向单测 `td03ClusterHZenCinemaClipSelection.test.js` 新增按实测几何的断言（上限 ≥ 315px 且 < 319px，保留滚动提示）。

## 验证
- 定向单测 `td03ClusterHZenCinemaClipSelection.test.js` + `ZenCinemaCardUI.test.js`：5/5 通过。
- 1280×800 与 1440×900 `/?product=1` 模拟点击：首屏 4 张卡标题完整、选中态琥珀描边完整、无横向溢出。模拟测试 ≠ 人工已验。
