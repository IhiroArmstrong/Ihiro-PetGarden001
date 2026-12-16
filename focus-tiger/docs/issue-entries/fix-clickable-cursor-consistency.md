---
ledger: 可点击控件里，文字上的光标从手型变成 I 型
kind: progress
status: 跟进中
updated: 2026-12-16
---

# fix/clickable-cursor-consistency

## 本支

- 根因核对：与 Clerkie 口令 / cursor-audit 一致。`GLASS_CARD_DECK_STYLE` 里可复制正文的 `cursor: text`（含 `:not(...)`）特异性压过 `button * { pointer }`；Preferences 行 `__title` 还会变成 grab。
- 新增 `GLASS_CARD_POINTER_CONTROLS`；正文 text / 标题 grab 规则排除控件及其后代。
- 控件及其任意后代一律 pointer（含 `__title`）；checkbox/radio 保持 pointer；真实文本框仍 text；disabled / aria-disabled 用 not-allowed。
- 单测锁住「按钮内 span 不能再落到裸 text 规则」。

## 仍须

- 人工悬停：Ground Exercise、Guided Meditation、Presence 行、Cold Start、宽屏 ⋯ 分组砖/Preferences/带锁行、Wallpapers/Cinema 图块标题、Reminder/Journey/Growth 可点标签（含勾选框）。正文仍可 I 型；禁用项非手型。
- 不标已验。
