---
ledger: 点右侧滚动条，卡片闪一下、跳一下
kind: progress
status: 跟进中
updated: 2026-12-16
---

# fix/glass-card-scrollbar-jump

## 本支

- 根因核对：与 Clerkie 口令一致。`installGlassCardDeck` 的 `pointerdown` 把滚动条当成可拖空白；立刻写 `left`/`top` 并把 `transform` 清成 `none`。Journey log 等卡片用 `translate(-50%)` 居中且 `transition` 含 transform，于是先向左跳约半宽再滑回；`setPointerCapture` 还会抢走滚动。
- `glassCardPointerOnScrollbar`：从事件目标上溯到卡片，若落在任一滚动容器的滚动条槽上则不开始拖卡。
- `glassCardSnapDragOrigin`：真正拖卡时先 `transition: none`，落定位置后再恢复（去掉内联 transition），打开/关闭的样式表过渡仍在。
- 单测：滚动条槽判定（含嵌套滚动容器）、snap 时短暂关掉 transition。

## 仍须

- 人工：Journey log / Growth Journey / Help Center / Five moments 点右侧滚动条不闪不跳，拖滚动条能滚内容；拖标题仍可移卡且不先跳。
- 不标已验。
