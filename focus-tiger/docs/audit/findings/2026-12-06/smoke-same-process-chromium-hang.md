# 本机冒烟：同一 Chromium 被前一条长用例拖住（2026-12-06）

> **状态**：根因已收口 · **本轮不改代码**  
> **归属**：T111（冒烟每文件新开 Chromium）  
> **不是**：产品回归 · 不是网络挂了 · 不是 keep-alive · 不是重媒体 stub · 不是 #1986 的重试修好了根因

## 为何入库

12/8 前不修。远端 `test:pr-smoke` 是绿的；本机靠 `FT_OPEN_SHELL_RELIABLE` 重试也能过。若不把对照写进仓，以后又会从头查 stub / CLOSE_WAIT / 加超时。

## 已证伪（不要再开这些刀）

| 假设 | 对照 | 结论 |
|---|---|---|
| 重媒体没 stub 导致打开超时 | 只装静音 stub，仍是同两条失败 | 假 |
| 裸 `CI=1` 全过 = 已修好 | `CI=1` 同时打开 retries / workers / helper 二次打开 | 不能当证据 |
| 静态服 keep-alive / CLOSE_WAIT | 旁路 curl 1ms 仍 200；`Connection: close` 对照仍卡 | 假 |
| #1986 `FT_OPEN_SHELL_RELIABLE` | 打开失败再试一次 | **掩盖第一次超时**，根因仍在 |

相关已合：[#1986](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1986)（本机 pre-push 对齐 CI 开壳重试）。

## 成立的对照（不设 `CI`、不设 `FT_OPEN_SHELL_RELIABLE`）

实验链：`handtest-row-18-19-pref-catalog-absent` → `handtest-ticket-1-pref-sheet-back` 的 row 15。`--workers=1 --retries=0`。静态服 `:5199`。基线 `origin/develop` 临时工作树（做完已拆，无产品 commit）。

| 跑法 | 目录缺席 | 设置壳第 15 行 |
|---|---|---|
| **同一次** Playwright（同一浏览器进程） | 过（约 21.7s） | **败**：`page.goto` 45s / `domcontentloaded` |
| **两次** Playwright（第二次全新浏览器进程，静态服复用） | 过（约 21.8s） | **过**（约 2.4s） |

同进程失败、分进程全过 → 根因是**同一条 Chromium 被前一条长用例占住**。卡死那几十秒里，`chrome-headless-shell` 有一个子进程 CPU 持续约 **900%**（本机多核），主进程接近 0%。不是在等一个永远不来的网络包。旁路打同一端口仍马上 200。

## 本机 flaky 数量

T107 旁支本机冒烟曾报 **21 passed · 3 flaky**，种类仍是开壳超时，不是那刀产品。此前常见 2 条失败。数量在涨，说明冒烟里长用例变多、被拖住的概率变大。这支持尽快做进程隔离，但**合并只认远端 `test:pr-smoke`**，禁止靠「本机 flaky 归 E′」放行。

## 修法方向（实现日才动代码）

最小改法：冒烟 **每个文件（或每条用例）新开浏览器进程**。禁止再加重试、加长超时、再动 keep-alive 当修法。

「撤补丁会红」的机械闸在实现日设计：至少锁「同文件链在隔离关闭时复现超时、隔离打开时过」。本文件只留证据，不写脚本。
