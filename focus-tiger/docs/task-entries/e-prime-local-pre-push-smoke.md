---
id: e-prime-local-pre-push-smoke
kind: feature
status: 进行中 · 旁支待合
updated: 2026-12-05
---

E′：本机 `pre-push` 的 `test:e2e:smoke` 与 CI 对齐——重媒体 stub、`FT_OPEN_SHELL_RELIABLE`（:5199 探活 + helper 双次 goto + Playwright retry 1）。消除「前一条长用例后 row 15 / Sign in 打开超时」的假红，便于 PR-1 推送。