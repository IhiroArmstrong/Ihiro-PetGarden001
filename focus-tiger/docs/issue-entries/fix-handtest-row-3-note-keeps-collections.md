---
ledger: 11/27 手测 26 条原话：窄修法已合仍红；须先红后绿、发布门闩不挡合并
kind: progress
status: 跟进中
updated: 2026-12-06
---

# 行 3 · 点音符不关收藏窗

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支只修「打开收藏后点音符，收藏仍须可见」。

核对基线：`origin/develop` tip 开工为 `cd742bd6`（#1993 已合）。

## 回退实测

父树 = 本支第一个产品 commit 的父提交（`cd742bd6`）。新断言叠到父树须红，叠到本支须绿。

| 检查 | 父树 `cd742bd6` | 本支 | 有效锁？ |
| --- | --- | --- | --- |
| `FocusCoinsPanelUI.test.js`「note click must not outside-dismiss」 | **红**（无 `shouldIgnoreOutsideDismissTarget`） | **绿** | **是** |
| e2e `row 3: opening the note does not close collections`（`is-visible` 仍在） | **红**（#1993 明文：加强 `is-visible` 会红 develop） | **绿**（本机 `test:e2e:changed` 该 spec **10 passed**） | **是** |

## 本支做了什么、还剩什么

- **已做**：收藏卡空白处关闭把音符当空白；点音符不再关 `#yin-coin-panel`。
- **未做**：其它已开窗被音符关掉（行 3 后半「练习也停」已有有效锁）；收藏区杂行（另刀）；全菜单 / 安装包 / 截图。
