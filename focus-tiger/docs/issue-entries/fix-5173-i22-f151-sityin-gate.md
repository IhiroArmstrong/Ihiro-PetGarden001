---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/5173-i22-f151-sityin-gate · I-22 / F-151 / Sit with Yin 解绑 / 窄屏抽屉焦点

本支修四项互不撞文件的问题：Daily noticing 卡统一样式（I-22）、Thoughts & Notes（本机成长日记）删除补二次确认（F-151）、`Sit with Yin` 解绑 Quiet Together 显示条件（#2123 续修）、窄屏 Sit options 抽屉关闭前移出焦点。不改 ISSUE_LEDGER.md 已有行。不能标已验，待 Armstrong 人工确认。

基线：origin/develop 3aba61ca。

## 改动

| 项 | 文件 | 改动 |
|---|---|---|
| #2123 续修 | src/ui/homeLayoutV2RightWire.js | `quiet-together` 右栏行（文案为 Sit with Yin）显示条件改为恒真，不再调用 `isQuietTogetherEnabled()`；激活路径仍点 `#btn-focus` 进 Arrival。 |
| I-22 | src/ui/DailyNoticingUI.js | 去掉 actions 区第二层毛玻璃套层；根卡补与站内一致的内边距；按钮/输入去掉浏览器默认 outline，改用柔和 `focus-visible`（`#5c7a6c`）。 |
| F-151 | src/ui/privacyJournalClearConfirm.js + OnboardingHintsUI.js + growth-journal.json | Privacy 页「删除本机日记」先进入 Confirm/Cancel 确认态；确认后才 `clearGrowthJournalEntries`。不改自动保存策略，不碰 Confide 固定回答文件。 |
| 窄屏抽屉 | src/ui/releaseFocusBeforeAriaHide.js + NarrowIdleShell.js | `closeSheet` 在 `aria-hidden="true"` 之前把抽屉内焦点移到 grabber（或 blur）。 |
| 基线漂移 | docs/audit/entry-signal-native-title-baseline.json | OnboardingHintsUI 增行后原有 `bubble.title` 行号漂移；`audit:entry-signal-lint --write-baseline` 刷新（未新增原生 title）。 |

## 测试

- `node --test src/ui/homeLayoutV2RightWire.test.js`
- `node --test src/ui/DailyNoticingUI.test.js`
- `node --test src/ui/privacyJournalClearConfirm.test.js src/ui/OnboardingHintsPrivacyJournalClear.test.js`
- `node --test src/ui/releaseFocusBeforeAriaHide.test.js`
- `npm run audit:entry-signal-lint` · `npm run docs:check` · `npm run build`
- 不跑全量 E2E。`src/main.js` 行数保持基线不变。

## 未做 / 待确认

- 未标已验。
- 待在 `http://127.0.0.1:5183/?product=1` 宽/窄屏模拟点击验证。
