---
id: fix-narrow-idle-last-home-practice-import
kind: feature
title: Narrow idle shell imports lastHomePractice helpers
updated: 2026-12-09
status: 进行中 · 旁支 fix/narrow-idle-last-home-practice-import
---

Phase 2（#2036）把 `beginPracticeLabelForKind` 写进窄屏壳，漏了 `lastHomePractice.js` 导入。`init()` 抛 `ReferenceError`，Loading 遮罩不掉。本片只补 import + 源码回归断言。
