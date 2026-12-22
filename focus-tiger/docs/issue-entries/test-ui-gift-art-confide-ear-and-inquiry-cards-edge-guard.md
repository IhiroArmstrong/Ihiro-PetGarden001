---
ledger: 共修赠画卡 / 倾诉耳朵入口 / 观照提问 / 书桌开始邀请 / 数字壁纸卡 / 邮件旅程坐毕提示 6 个 UI 卡片与入口条边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/ui-gift-art-confide-ear-and-inquiry-cards-edge-guard

基线：origin/develop 1d46bdf3f。纯离线 Node 单测（测试文件内自带最小 DOM stub，不依赖 jsdom / Chromium，不联网）。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| src/ui/CoPracticeGiftArtCardUI.js | 未发现真实 P1/P2。close() 立即 hidden，无淡出期；缺失 / 未知 / 原型链 pieceId 不开卡；关闭按钮连点只触发一次 onClose 并释放 Esc 层；已打开时再传非法 pieceId 保持当前画作。小观察：没有 destroy()，locale 订阅随单例常驻（main.js 只创建一次，未改）。 |
| src/ui/ConfideEarChromeUI.js | 未发现真实 P1/P2。初始隐藏，sync() 跟随 canShow；canShow 为假时点击不开并重新隐藏；destroy() 幂等、移除按钮并退订 locale。连点会多次调用 onOpen，但 ConfideToYinUI.open() 在已打开时直接返回，且耳朵入口在面板打开后隐藏，未构成重入 bug。 |
| src/ui/ContemplativeInquiryUI.js | **发现并最小修复 1 个真实 P2（淡出期间按钮仍生效，会写入记忆 / 改变步骤）**。close() 后卡片保留到淡出结束且 pointer-events:auto；_btn、浏览列表行、坐中 ♪ 按钮的回调都不检查 _open。修复前复现：坐中 → close() → 淡出期间点 End early → 步骤变为 landing，存储 visitCount 0 → 1、satQuestionIds 写入 ex1；Turn off 连点 onMenuVisibilityChange 触发 2 次。修法：三类按钮回调在 !this._open 时直接返回。修复后：同样操作步骤保持 firewall，存储不变，Turn off 只通知 1 次。小观察：destroy() 在坐中调用不清 onSitEnd / 音乐会话，也不弹出 Esc 层，但仓库内没有调用方，未改。 |
| src/ui/DeskStartInviteUI.js | **发现并最小修复 1 个真实 P2（淡出期间按钮仍触发，且留下残影卡片）**。与上一刀 WorkEndInviteUI 同款：hide() 非立即模式把 this.root 置空并把淡出节点留在 DOM 约 420ms；按钮回调不检查是否仍为当前卡片。修复前复现：Not now → 淡出期间点 Yes → 日志 ['dismiss:dismiss','accept','dismiss:dismiss']；该点击进入 hide() 清掉淡出定时器，600ms 后残影仍在 DOM；淡出期间 destroy() 同样留下残影。修法：记录 _fadingRoot；按钮只在 this._visible 且 this.root === root 时生效；立即隐藏 / destroy() 同时移除淡出节点。修复后：日志保持 ['dismiss:dismiss']，淡出结束与 destroy 后节点均为 0。 |
| src/ui/DigitalWallpapersCardUI.js | **发现并最小修复 2 个真实 P2**。(1) 淡出期间 Save 仍可点：close() 后点 Save 会再次发起保存下载。修复前：保存次数 1 → 2。修法：Save / 缩略图点击在 !this._open 时返回，_confirmSave 也拒绝未打开状态。修复后保持 1。(2) 保存进行中关闭并重新打开卡片，旧保存成功返回后 if (info?.ok) this.close() 会把新打开的卡片关掉。修复前：重开后 open 变 false，onClose 记录 2 次。修法：open / close 递增 _openEpoch，保存开始时记录 epoch，返回时仅当仍打开且 epoch 未变才关闭。修复后：重开的卡片保持打开。其余稳健：Save 连点只保存一次；默认 saveDigitalWallpaperImage 内部捕获网络错误并返回 ok:false，不裸露底层报错，卡片保持打开并解锁按钮；destroy() 移除 keydown / pointerdown 监听。小观察：注入的 saveImage 若抛错会产生未处理的 Promise 拒绝（生产未注入，默认实现不抛，未改）。 |
| src/ui/EmailJourneySitCompletePromptUI.js | **发现并最小修复 1 个真实 P2（淡出期间按钮仍触发，且留下残影提示）**。与 DeskStartInviteUI 同款。修复前复现：Not now → 淡出期间点 Save → 日志 ['dismiss','save','dismiss']；淡出定时器被清掉，残影留在 DOM；淡出期间 destroy() 留下残影。修法：同 DeskStartInviteUI（_fadingRoot + _isCurrentRoot 守卫；hide() 在 root 已为空的提前返回分支里，立即隐藏时也移除淡出节点）。修复后：日志保持 ['dismiss']，节点被移除。Honesty bridge 让位逻辑的既有测试保持通过。 |

## 新增 / 修改文件

- 修改：src/ui/ContemplativeInquiryUI.js
- 修改：src/ui/DeskStartInviteUI.js
- 修改：src/ui/DigitalWallpapersCardUI.js
- 修改：src/ui/EmailJourneySitCompletePromptUI.js
- 新增：src/ui/giftArtEarInquiryEdgeGuard.test.js（11 例）
- 新增：src/ui/deskInviteWallpapersSitPromptEdgeGuard.test.js（13 例）
- 新增：本条目

回归对照：把 4 个源文件换回基线版本后，新增单测 24 例中 12 例失败；修复后 24/24 通过。

未改 ISSUE_LEDGER.md。未标已验，待人工确认。
