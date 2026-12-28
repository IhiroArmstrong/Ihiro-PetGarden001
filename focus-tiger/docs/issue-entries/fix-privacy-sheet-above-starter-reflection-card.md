---
ledger: Testie T38 P2-1：60 秒起手式 Reflection 小卡未关闭时打开 Privacy 面板，小卡（z-index 36）压在 Privacy 下半部并遮住 Back
kind: progress
status: 待合入
updated: 2026-12-28
---

# Privacy 面板打开时让起手式 Reflection 小卡让位（T38 P2-1，2026-12-28，Asia/Shanghai）

分支 `fix/privacy-sheet-above-starter-reflection-card`，基线 `origin/develop` `df954ce00`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

Testie T38 宽屏走查：60 秒起手式 Reflection 小卡尚未关闭时打开 Privacy 说明页，小卡（`z-index: 36`，约 420×168，靠底部）叠在 Privacy 面板（`z-index: 29`）下半部，遮住正文末尾和 `Back`。JA 下两次都看到。用户仍能点小卡上的关闭，但 Privacy 的 Back 被挡住。

## 层级守卫核对

- `src/ui/z-index-tokens.css` 的 `--z-privacy-sheet: 29` 与 `src/ui/zIndexLayers.js` 的 `PRIVACY_SHEET: 29`、`docs/Z_INDEX.md` 必须一致。
- `scripts/check-z-index-tokens.js` 要求 CSS 变量与 `Z` 1:1；`scripts/z-index-literal-check.js` 要求产品 z-index 都登记在 `Z_INDEX.md`。
- 在途包 `feat-t132-three-breaths-global-hotkey` 已占用 `focus-tiger/docs/Z_INDEX.md`，本刀不能改它。因此不抬 Privacy 层级，也不改 `z-index-tokens.css`。
- 起手式文件 `coldStartSixtySecondStarter.js` / `coldStartSixtySecondStarterBootstrap.js` 在途 `feat-t127-k2-yin-voice-daily-scenes` 占用，本刀不改。

## 改动

沿用 T28 P1-1「小卡在更高优先级弹层打开时让位、关闭后再回来」的思路，但让位做在 Privacy 一侧，且不把小卡移出 DOM：

- `src/ui/OnboardingHintsUI.js`
  - Privacy 从用途卡打开，或独立打开（含 `ft:open-privacy-sheet`）时，给仍可见的起手式 Reflection 小卡（`data-testid="cold-start-sixty-starter-reflection"`）加上 `hidden`，并标记 `data-ft-privacy-yielded="1"`。节点和文案留在原处。
  - 不移除节点：起手式控制器在小卡已显示、常规 Reflection 未打开时，若发现小卡不在 DOM，会当成用户已关闭并停止守护。隐藏而不移除可避免误判。
  - Privacy 打开期间用 `MutationObserver` 观察 `body` 子树的 childList。若小卡在 Privacy 打开后才出现（例如常规 Reflection 关闭后起手式重新挂上小卡），同样让位。
  - Back、独立关闭、背景关闭、用途卡收起、`dispose()` 都会恢复：只把带本标记且仍在文档中的小卡取消 `hidden`。Privacy 期间已被起手式移除的小卡不会被重新挂上。
  - 打开前就已经 `hidden` 的小卡不打标记，关闭 Privacy 后仍保持隐藏。其它弹层（如 `#tiger-reflection-moment`）不改。
  - Privacy 仍是 `Z.PRIVACY_SHEET`（29），小卡仍是 `Z.NAV_FAN`（36）。
- `src/ui/privacySheetStarterReflectionYield.test.js`：6 条定向单测。

## 范围

只改 `OnboardingHintsUI.js`，新增上述单测与本记录。未改 `z-index-tokens.css`、`Z_INDEX.md`、起手式两个文件、`ISSUE_LEDGER.md`、locale 文件。未做浏览器点击走查。
