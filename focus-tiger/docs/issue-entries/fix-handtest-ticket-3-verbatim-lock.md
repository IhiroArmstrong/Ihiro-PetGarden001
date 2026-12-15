---
ledger: 11/27 手测 · 单 3 音符面板
kind: progress
status: 跟进中
updated: 2026-12-02
---

# 单 3 · 原话锁（行 3 / 5 / 8 / 17）

来源：[docs-handtest-2026-11-27-ledger.md](./docs-handtest-2026-11-27-ledger.md)。产品窄修 [#1942](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1942) 已合 develop；本支只补**会先在基准上红**的原话 e2e。

主基准：`e8c17d96`（2026-11-27 18:06 开测前最后一拍）。窗末对照：`fc5d76ae`（21:51，手测窗口内最后一拍）——**可选**二次核对，不是单独排期任务；未跑不挡本 PR。

**不是本支**：行 21 留痕迹（单 2 另做进路，禁止混进单 3）。

## ③ 与基准预期（develop 上已有的 column-③ 结论）

| 行 | 检查 | 父树 `e8c17d96` 预期 | 含义 |
| --- | --- | --- | --- |
| 3 | 收藏不关 + 引导冥想不停 | 行 3 旧 e2e 在 #1942 父上 **INVALID**；本支加「冥想进行中点音符」 | 锁住「练习也停」 |
| 5 | `#system-tts-announcements-toggle` 可见 | **红**（Voice 块隐藏） | 真锁 |
| 17 | 曲目列表 ≥3 行可见 | 通常随 5 一起断言 | 真锁 |
| 8 | Voice 开 + 引导冥想 `speechSynthesis` | 单测面在 #1942 父上 **RED**；本支补 e2e | 锁住辅导声到正念 |

URL 只用 `?product=1`。宽窗 1280×900。

## 配方

[e2e/handtest-ticket-3-note-panel.spec.js](../../e2e/handtest-ticket-3-note-panel.spec.js)