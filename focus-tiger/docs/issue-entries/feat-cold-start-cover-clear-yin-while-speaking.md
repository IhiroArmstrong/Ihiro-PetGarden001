---
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/cold-start-brand-line-yin-speaks · 冷启动封面说话时去掉整屏毛玻璃

叠在 `5478dba64`（冷启动品牌语朗读）之上。PO Armstrong 2026-12-21 11:06：凡是小老虎开口说话的功能，画面里的小老虎必须清晰，不能被毛玻璃盖住。未 push、未开 PR、未合，不标已验。

## 改动

- `focus-tiger/src/ui/WhySamatiaDeckUI.js`：`_syncPageVisibility()` 在封面显示（`_onCover`）时给本小册自己的背景 `#why-samatia-deck-backdrop` 加 `why-samatia-deck-backdrop--cover-clear`，离开封面（Continue 进入小册页、手动 `?` 重看）即移除。该修饰类只把 `backdrop-filter` 置为 `none`，保留原有轻微压暗。小册内页与其他面板的毛玻璃不变。封面卡片仍在底部，布局未动。
- `focus-tiger/src/ui/coldStartBrandLineSpeech.test.js`：新增 3 条（封面去模糊、离开封面恢复、手动重看保留模糊、CSS 只指向本背景）。

未改 `main.js`、`overlayBackdrop.js`、`coldStartBrandLineSpeech.js` 朗读逻辑、口型防抖、账本与追踪表。
