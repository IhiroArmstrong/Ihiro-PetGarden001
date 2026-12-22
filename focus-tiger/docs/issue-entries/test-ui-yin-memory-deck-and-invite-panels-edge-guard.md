---
ledger: Yin 个人记忆 / Yin 艺术收藏 / Why Samatia 卡组 / Zen Cinema / 下班邀请 / 今日方向横幅 6 个首包核心 UI 面板边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/ui-yin-memory-deck-and-invite-panels-edge-guard

基线：origin/develop 1d46bdf3f。纯离线 Node 单测（测试文件内自带最小 DOM stub，不依赖 jsdom / Chromium，不联网，桌面 IPC / fetch 全部 stub）。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| src/ui/YinPersonalMemoryUI.js | **发现并最小修复 1 个真实 P2（Forget 失败后记忆被静默隐藏）**。_onForget 先乐观移除该行并记入 _forgetting，再 await forgetYinPersonalMemoryEntry()；但 bridge 内部已 catch 桌面 IPC 异常并 resolve 一个空状态，所以 UI 的 catch 分支永远不会执行。结果：桌面端删除失败时，该行从面板消失，且 _forgetting 一直保留该 id，关闭再打开同一面板实例后 _refresh 仍按 _forgetting 过滤，用户看到的是「已忘记」，实际存储里记忆还在，之后仍可能被 Yin 回忆。修复前复现：forget IPC 抛 EIO → 行数 1 → 0，存储仍 1 条；关闭 → 重开 → 行数仍 0，存储仍 1 条。修法：forget 结束后重新 fetchYinPersonalMemoryState()，从 _forgetting 移除该 id，并以存储实际内容重绘；仍在存储中的条目会重新出现，可再次点击 Forget。修复后：同样操作行数恢复为 1，重开后仍为 1；重试成功后行数 0 并显示空态。其余稳健：无桌面 bridge 时 open() 拒绝；畸形条目被 schema 过滤不抛错；getState 失败回落空列表，不裸露底层错误；Forget 连点只发一次请求；denied 同意状态隐藏列表；淡出期间重开保持可见；destroy() 移除 keydown / pointerdown 监听。 |
| src/ui/YinArtCollectionPanelUI.js | 未发现真实 P1/P2。重复打开 / 关闭幂等，onOpen / onClose 各一次；淡出期间重开保持可见；损坏的已拥有 / 通知存储渲染不抛错；购买连点只发一次结账请求，网络失败显示温和的「Checkout could not open…」文案并解锁 _busy，不裸露 ECONNREFUSED；Esc 只在打开时关闭。小观察：关闭后 _detailId 保留，重开会停在上次的详情页（非错误，未改）。 |
| src/ui/WhySamatiaDeckUI.js | **发现并最小修复 1 个真实 P2（淡出期间迟到的点击 / 按键重复触发回调）**。close() 后卡片在 DOM 中保留到淡出结束；鼠标点击被 pointer-events: none 挡住，但已聚焦按钮上的 Enter / Space 仍会派发 click。_handleSkip / _handleLiveCta / _handleGoalChoice / _handleSecondaryChoice 都不检查 _open。修复前复现：手动打开 → Skip → 淡出期间再点 Skip、再点 P1 CTA → 日志 ['close','skip','skip','cta:p1-direct-sit']，即已关闭的引导卡又触发了一次跳过和一次开始直坐。修法：四个处理函数在 !this._open 或 this._yielded 时直接返回。修复后：同样操作日志保持 ['close','skip']。其余稳健：淡出期间重开保持可见；destroy() 移除 keydown 监听与根节点；翻页索引对越界值做 clamp。小观察：_setPage(NaN) 会把页码设为 NaN（所有调用方都传整数，实际不可达，未改）。 |
| src/ui/ZenCinemaCardUI.js | **发现并最小修复 1 个真实 P2（淡出期间再次点 Watch 会重复打开 YouTube）**。卡片样式是 pointer-events: auto，close() 后淡出期间仍可点击；_confirmOpen() 不检查 _open。修复前复现：打开 → 点 Watch（打开 1 次并关闭）→ 淡出期间再点 Watch → 外部打开次数 2。修法：_confirmOpen() 在 !this._open 时直接返回。修复后：外部打开次数保持 1；Cancel 后淡出期间点 Watch 不打开；重新打开后 Watch 正常。destroy() 移除 keydown / pointerdown 监听。 |
| src/ui/WorkEndInviteUI.js | **发现并最小修复 1 个真实 P2（淡出期间按钮仍可触发，且会留下残影卡片）**。hide() 非立即模式下把 this.root 置空并把淡出中的根节点留在 DOM 约 420ms，样式为 pointer-events: auto；按钮回调不检查是否仍是当前可见卡片。修复前复现：Not now → 淡出期间点 Yes → onAccept 被调用（日志 ['dismiss:dismiss','accept']），并且该点击进入 hide() 清掉了淡出定时器，600ms 后淡出根节点仍留在 DOM。destroy() 在淡出期间调用同样会清掉淡出定时器并留下残影节点。修法：记录 _fadingRoot；按钮回调只在 this._visible 且 this.root === root 时生效；立即隐藏 / destroy() 同时移除淡出中的根节点；淡出定时器结束后清掉 _fadingRoot。修复后：淡出期间点 Yes 不再触发 onAccept，淡出结束后节点被移除；淡出期间 destroy() 立即移除节点；Yes 连点只接受一次。 |
| src/ui/TodayDirectionOptionsBannerUI.js | **发现并最小修复 1 个真实 P2（淡出期间 CTA / 关闭仍触发回调）**。横幅样式 pointer-events: auto，hide() 后保留到淡出结束；CTA / dismiss 回调不检查 _visible。修复前复现：点关闭（回调里 hide()）→ 淡出期间点 CTA、再点关闭 → 日志 ['dismiss','cta','dismiss']。修法：两个回调在 !this._visible 时直接返回。修复后：日志保持 ['dismiss']。其余稳健：重复 show() 重置自动收起计时；hide() / dispose() 清理自动收起计时与 MutationObserver。 |

## 新增 / 修改文件

- 修改：src/ui/YinPersonalMemoryUI.js（Forget 后按存储实际内容校正显示）
- 修改：src/ui/WhySamatiaDeckUI.js（关闭 / 让位期间忽略 Skip、CTA、目标选择）
- 修改：src/ui/ZenCinemaCardUI.js（关闭后忽略 Watch）
- 修改：src/ui/WorkEndInviteUI.js（淡出中的卡片按钮失效；立即隐藏 / 销毁时移除淡出节点）
- 修改：src/ui/TodayDirectionOptionsBannerUI.js（隐藏后忽略 CTA / 关闭）
- 新增：src/ui/yinMemoryAndArtCollectionEdgeGuard.test.js（12 例）
- 新增：src/ui/deckCinemaInviteDirectionEdgeGuard.test.js（12 例）
- 新增：本条目

回归对照：把 5 个源文件换回基线版本后，新增单测 24 例中 10 例失败；修复后 24/24 通过。

未改 ISSUE_LEDGER.md。未标已验，待人工确认。
