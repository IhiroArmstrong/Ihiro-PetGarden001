---
ledger: 11/27 手测行 2 句子默认只存本机
kind: progress
status: 跟进中
updated: 2026-12-03
---

# 行 2 · 句子默认只存本机

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。

## 判据

日记、随手记下的句子、倾诉原文默认只在本机；可删；进本机备份文件；原文不上云。危机句不写入。

## 已完成部分

#1910、#1916 已把非危机的觉察一句默认写入 `focus-tiger.growth-journal.v1`。那一截不重做。

## 本支

- 三类句子走同一个本机键，来源标记为 `diary` / `thought-drop` / `confide`。
- 本机备份文件增加 `localSentences`。不进入练习备份白名单，也不进入云快照。
- 隐私页仍可删除。文案改为：本机备份文件会带上，云快照不会。

## 还没做

你还没在固定验收页亲手点过。每日觉察 Continue 写本机日记的检查见 `e2e/handtest-row-2-daily-noticing-sentence.spec.js`（本支）。
