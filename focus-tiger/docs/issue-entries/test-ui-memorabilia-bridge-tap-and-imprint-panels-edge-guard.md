---
ledger: 首页纪念物槽位 / 诚实桥接 CTA / 空闲 Yin 点击锚点 / 练习印记卡 / 邮件旅程空库提示条 5 个宽屏 UI 面板边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/ui-memorabilia-bridge-tap-and-imprint-panels-edge-guard

基线：origin/develop 1d46bdf3f。纯离线 Node 单测（测试文件内自带最小 DOM stub，不依赖 jsdom / Chromium，不联网）。收尾最后 5 个未审计的宽屏 *UI.js 面板（窄屏 LandscapeSuggestUI 不在范围内）。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| src/ui/HomeMemorabiliaSlotUI.js | 未发现真实 P1/P2。home v2 下空预览隐藏槽位；损坏的印记存储不抛错；进入按钮与卡片主体各转发一次 yin-coin；destroy() 清空槽位、置空引用，重复调用安全；无 slot 时构造 / sync 为空操作。 |
| src/ui/HonestyBridgeCtaUI.js | 未发现真实 P1/P2。hide() 后卡片保留约 280ms 淡出，但按钮回调进入 HonestyBridgeCtaController._answer()，控制器在 !_visible 时直接返回，因此淡出期点击 Yes/No 不会二次触发 accept/decline。淡出结束移除卡片与 backdrop；淡出期内重新 show() 后旧的淡出定时器因 _visible 为真不会拆掉新卡片；重复 show 只保留一个 root / backdrop；dispose() 卸载并退订 locale。 |
| src/ui/IdleYinTapAnchorUI.js | 未发现真实 P1/P2。未 armed 时点击不转发；armed 连点按次转发（main 侧 onTap 只重播耳朵抖动动画，属预期）；disarm 隐藏 root 与提示气泡，disarm 状态下提示不能显示；dispose() 移除 4 个 document pointer 监听、resize 监听与 root，重复 dispose 安全；提示布局定时器在隐藏 / dispose 后不再产生异常。 |
| src/ui/PracticeImprintCardUI.js | **发现并最小修复 1 个真实 P2（同一帧内关闭后，过期 rAF 把卡片重新淡入）**。open() 用 requestAnimationFrame 添加 is-open，回调不检查 _open。若 open() 之后、下一帧之前被关闭（Esc、其它成长卡片抢占、程序化 close），过期回调会重新加上 is-open：卡片在逻辑已关闭的情况下再次显示，此时 Continue / Esc / 背景点击都因 !_open 无效，直到 220ms 淡出定时器把它隐藏。修复前复现：open → 同步 close → 等一帧，root 与 backdrop 的 is-open 为 true。修法：rAF 回调开头若 !this._open 直接返回。修复后同样操作 is-open 保持 false。其余稳健：未获得 / 损坏存储 / 未知或原型链 catalogId 不开卡；未获得的档位不开；Continue 连点只触发一次 onClose；淡出期内重新打开保持打开；非法 awardedAt 字符串不崩溃。小观察：非法 awardedAt 字符串会让季节文案显示「Since fall NaN」（仅展示瑕疵，存储层只保留字符串未校验日期格式，未改）；没有 destroy()，keydown 监听与 locale 订阅随单例常驻（main.js 只创建一次，未改）。 |
| src/ui/EmailJourneyEmptyLibraryChipUI.js | 未发现真实 P1/P2。初始隐藏，无淡出；setVisible 只接受 true；可见时点击转发 onRestore（打开恢复面板本身幂等）；缺少 onRestore 时点击不抛错；destroy() 移除节点且幂等。 |

## 新增 / 修改文件

- 修改：src/ui/PracticeImprintCardUI.js
- 新增：src/ui/memorabiliaBridgeTapImprintEdgeGuard.test.js（15 例）
- 新增：本条目

回归对照：把 PracticeImprintCardUI.js 换回基线版本后，新增单测 15 例中 1 例（stale rAF）失败；修复后 15/15 通过。

未改 ISSUE_LEDGER.md。未标已验，待人工确认。
