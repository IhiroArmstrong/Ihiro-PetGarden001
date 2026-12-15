---
ledger: 11/27 手测 26 条原话：窄修法已合仍红；须先红后绿、发布门闩不挡合并
kind: progress
status: 跟进中
updated: 2026-12-06
---

# 行 7 · 收藏区不画非收藏行

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支只修宽屏组表里「我的常用」下面无标题的组行被看成收藏。

核对基线：`origin/develop` tip 开工为 `cd742bd6`。

## 为何 #1992 没红

`#1992` 只读 `.ft-wide-more__section[data-group="MENU_GROUP_MY_FAVORITES"]` 里的 `data-proxy`。现网把当前组的未收藏行画在**下一个**无组标题的 section 里（`skipRadialDuplicateHeader`），测试看不见它们。

## 回退实测

父树 = `cd742bd6`。

| 检查 | 父树 | 本支 | 有效锁？ |
| --- | --- | --- | --- |
| `shouldSkipRadialDuplicateGroupHeader` 单测 | **绿**（新函数） | **绿** | 契约 |
| `WideIdleMoreMenu.test.js` 须调用该函数 | **红** | **绿** | **是** |
| e2e 无标题续行不得含未收藏 proxy | **红**（父树 `skipRadialDuplicateHeader` 把组行画成无标题续行） | **绿**（本机 `test:e2e:changed` **2 passed**） | **是** |

## 本支做了什么、还剩什么

- **已做**：组表同时出现「我的常用」时，当前组保留标题，未收藏行不再贴在收藏区下面无标题。
- **未做**：点音符不关收藏（另 PR）；全菜单 / 安装包 / 截图。
