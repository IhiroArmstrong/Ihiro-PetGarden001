---
ledger: '5173 第 41 项 · 金光时左栏 “Someone is sitting quietly.” 与旁字重叠'
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/presence-gold-glow-overlap-wide

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `9e1578821`。未动 `ISSUE_LEDGER.md`，未改 `main.js`。

## 根因
宽屏 Home v2 下，「Someone is sitting quietly.」/「{n} are sitting quietly.」（`#quiet-together-lanterns` 说明）与上方圆圈在场说明（`#focus-circle-presence`）被居中放在舞台底部，按视口底部固定偏移定位（`bottom: --ft-v2-bottom + 108px / 160px`）。空闲问候 `#ft-home-idle-greeting`（“Whenever you are ready.”）则按舞台高度比例定位：`top = --ft-v2-top + stageH * 0.822`。两者锚点不同，窗口越高，灯笼说明越往下压到问候语上：
- 1280×800：说明底边 604，问候顶 595，重叠约 9px；
- 1440×900：说明底边 704，问候顶 677，重叠约 27px（说明几乎被问候语盖住）。

「偶发」来自窗口高度不同；`?debugLanterns=1` 可稳定复现。灯笼是金色小灯，即记录里的「金光」。

## 改动
- `src/core/quietTogetherLanternLayout.js`：新增按问候语顶边计算的 bottom 表达式（问候顶 + 8px 间距）。
- `src/ui/QuietTogetherLanternsChrome.js`：宽屏 desktop/tablet 下 `bottom: max(旧偏移, 问候顶上方 8px)`，只会上移、不会下移。
- `src/ui/FocusCirclePresenceChrome.js`：同样处理，并保持比灯笼高 52px 的叠放关系。
- 新增定向单测 `src/core/quietTogetherLanternLayout.greetingClearance.test.js`。
- 窄屏（phone）规则未改。

## 验证
- 定向单测 30/30 通过；`npm run docs:check` 通过。
- `/?product=1&debugLanterns=1`，EN/JA × 1440×900、1280×800、1440×1080、1280×720：修复后灯笼说明底边都在问候顶上方 8px，无重叠。
