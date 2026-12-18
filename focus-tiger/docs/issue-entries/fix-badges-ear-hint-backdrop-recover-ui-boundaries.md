---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/badges-ear-hint-backdrop-recover-ui-boundaries · Wave 12-G 徽章 / 聆听耳 / 遮罩 / 通知 UI 运行时边界

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。未标已验，待 Armstrong 人工确认。未 push、未开 PR。

基线：`87faf838b6a380f737643134c88e61434076db81`。

## 范围

白名单 10 个 UI 文件：`SanctuaryEnsoMarkChrome.js`、`BadgeAwardMomentUI.js`、`homeLayoutV2JourneyStageTips.js`、`ConfideEarChromeUI.js`、`ft-onboarding-hint-bubble.js`、`overlayBackdrop.js`、`LandscapeSuggestUI.js`、`HomeMemorabiliaSlotUI.js`、`CalmActionRecoverCardUI.js`、`inAppNotificationBoot.js`。

## 明确 P1 与修复

| 文件 | 缺陷 | 修复 |
|---|---|---|
| `src/ui/SanctuaryEnsoMarkChrome.js` | 构造函数在 `handlers.storage` 缺省时直接读取 `globalThis.localStorage`，受限存储（浏览器禁用站点数据 / 沙箱 iframe）下 getter 抛 `SecurityError`。`main.js` 启动时无 storage 构造该 chrome，异常会中断后续启动。 | 先取注入 storage；缺省时在 `try/catch` 内读取全局 `localStorage`，异常回落 `null`（下游 `shouldShowSanctuaryEnsoMark({ storage: null })` 安全返回未解锁）。 |
| `src/ui/inAppNotificationBoot.js` | `attachLotusPondRuntime` 包装的 `notePracticeMinutes` 直接求值 `typeof localStorage !== 'undefined' ? localStorage : null`，受限存储下抛 `SecurityError`，导致莲池练习分钟记录（`orig`）根本不被调用，练习时长丢失。 | 在 `try/catch` 内读取，异常时 `storage = null`，分钟记录与通知桥接照常执行。 |

## 体检后无需修改

- `BadgeAwardMomentUI.js`：重入时直接 `onSettled`；异步流程 `try/finally` 保证 `finish()` 释放 dim、移除 keydown 监听；`back.finished` 已 `catch`。无明确 P0/P1。
- `homeLayoutV2JourneyStageTips.js`：按 li 与 document 各只接线一次；提示文本用 `textContent`。无明确缺陷。
- `ConfideEarChromeUI.js`：`destroy()` 解除 locale 订阅并移除按钮；不读存储。无明确缺陷。
- `ft-onboarding-hint-bubble.js`：`disconnectedCallback` 移除自身监听；Lit 模板自动转义。无明确缺陷。
- `overlayBackdrop.js`：dim 引用用 Set 去重；淡出 timer 回调检查 `is-visible`，重新显示后不会误隐藏。无明确缺陷。
- `LandscapeSuggestUI.js`：storage 由调用方注入，读写在 gate 内有 `try/catch`；`destroy()` 断开 MutationObserver 与 locale 订阅；文案只在变化时写入避免 observer 循环。无明确缺陷。（白名单外 `main.js:1234` 传入 storage 时直接求值 `typeof localStorage`，受限存储下同样会抛 `SecurityError`，本刀未越界修改。）
- `HomeMemorabiliaSlotUI.js`：slot 缺失直接返回；预览读取走 `safeLocalStorage()`。无明确缺陷。
- `CalmActionRecoverCardUI.js`：`hide()` 清理 show/hold/fade 三个 timer，淡出 timer 只移除旧节点；`destroy()` 解除 locale 订阅。无明确缺陷。

## 测试与门禁

- 新增回归 `src/ui/badgesEarHintBackdropRecoverBoundaries.test.js`：6 条；修前 3 条失败（两处 `SecurityError`）→ 修后 6/6 通过。
- 显式运行 24 个相关单测文件（23 个既有 + 1 个新增）：121 tests / 121 pass / 0 fail。轻量 worktree 排除了 `public/ui`，`sanctuaryEnsoMark.test.js` 的素材存在性检查需要它，故测试期间临时软链 `public/ui`，测完 `rm -f` 并 `git sparse-checkout reapply`。
- `npm run audit:entry-signal-lint` → OK（title baseline 26，无行号漂移）
- `npm run docs:check` → OK
- `npm run build` → ✓ built（随后已删除 `dist/`）
- 未跑全量测试或全量 E2E。
