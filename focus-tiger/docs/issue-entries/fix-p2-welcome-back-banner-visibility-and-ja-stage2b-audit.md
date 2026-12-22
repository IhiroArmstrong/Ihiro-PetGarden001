# fix/p2-welcome-back-banner-visibility-and-ja-stage2b-audit — 跨日回访横幅竞态与日语 Stage 2b 约束核查

- 基线：origin/develop 205b6b402185de4bc7904bd6f462a64d5b3ac591
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：代码 + 离线单测已完成，待推 bundle；**未标已验**，不替 Armstrong 拍板。
- 未改：ISSUE_LEDGER.md、TEST_TRACKER.md、src/main.js、任何 locale 文件、Wave 11 新单测 confideStage2bTextConstraints.test.js。

## 线索 1（U6b U6-10）跨日 Welcome back 横幅静默消失 —— 真实 P2，已修

- 遮挡来源：src/ui/SeasonalThemeChromeUI.js 注入的样式，在 @media (min-width: 900px) 下
  body:has(#seasonal-theme-whisper.is-visible) #in-app-reminder-banner { visibility: hidden !important }。
  季节语停留 SEASONAL_WHISPER_HOLD_MS = 9500ms（淡出后再约 360ms 移除）。注释写明本意是「只做视觉隐藏，不改 hidden 属性、不写 seen、不改计时；季节语离开后 :has() 不再匹配，横幅照常显示」。
- 根因：src/ui/InAppReminderBannerUI.js show() 在下一帧加 is-visible 后调用 shouldNoteInAppReminderBannerDisplayed()，
  其内部 isInAppReminderBannerPaintedVisible() 看到 computed visibility === 'hidden' 即判为「没真正显示」，于是 hide({ silent: true }) 收回横幅，且不写 focus-tiger.return-after-gap-welcome-shown.v1。
  这个自检原本用于窄屏被其它横幅盖住的情况，没有区分「被季节语临时视觉隐藏」。收回后横幅自身 _visible=false，季节语结束时没有任何逻辑再调 show()；main.js 的 syncInAppReminderBanner 只在启动、visibilitychange、状态切换等时机触发。所以若宽屏跨日回访时首页欢迎/问候横幅恰好在季节语的约 9.5s 窗口内尝试展示，就会整次访问都看不到（除非之后碰巧再 sync）。
- 修法（只改 InAppReminderBannerUI.js，不碰 main.js / SeasonalThemeChromeUI.js / reminderPreference.js）：
  - 新增导出 isSeasonalWhisperCoveringReminderBanner(doc, win)：#seasonal-theme-whisper 已连接、未 hidden、带 is-visible，且视口 ≥ 900px（优先 matchMedia，退化用 innerWidth）。
  - show() 帧回调里若自检不通过：当原因是「横幅确实被 CSS 隐藏 + 季节语在宽屏展示中 + 不是 email sit-complete 提示覆盖」时，静默收回但记下 messageKey，并启动 250ms 轮询；否则维持原有静默收回。
  - 轮询发现季节语不再 is-visible（淡出开始即恢复可见，或被 × 提前移除）后停表并用原 messageKey 重新 show()，此时正常展示、朗读并写 shown 标记。
  - 外部 hide()（忙时、用户关闭、状态切走）与 dispose() 会清掉轮询，不会迟到重现；无定时器泄漏。冷启动首卡 hold 逻辑不变。
  - 同一横幅承载的普通提醒横幅若在季节语期间尝试展示，同样延后到季节语结束后展示。
- 回归：src/ui/seasonalWhisperWelcomeBannerHold.test.js（9 条）：宽屏 CSS 规则存在；无季节语时立即展示并写标记；季节语展示中触发 → 等待、不展示、不朗读、不写标记 → 季节语淡出后展示并写标记且停表；季节语被提前移除后回来；等待中外部 hide 取消等待、不迟到重现；dispose 清表；窄屏不受影响；普通提醒横幅同样延后；非季节语原因的隐藏仍按原样静默收回。

## 线索 2（Wave 11）confideStage2bTextConstraints 日文「以前の記録」误判 —— 观察属实，影响有限且保守；是否调整属产品决定，本刀不改，已补锁测

- 源码：src/core/confide/confideStage2bTextConstraints.js 的 ZH_NEIGHBORHOOD 含「以前」，collectClauseSpans() 同时扫中文与英文词表，函数签名只有 text，没有任何 locale 参数。
- 调用链：confideSemanticStage2b.js decideConfideStage2bShadow() 调 evaluateConfideStage2bTextConstraints(text)，同样不接收 locale；ConfideToYinUI.js 调 applyConfideStage2bLive({ text, route, source, literalCoarse, semanticCoarse, semanticMode, stage2bMode }) 也没有传 locale。所以上游没有按 ja 分流，日文文本会进入这套约束。
- 实测：「以前の記録」「以前 記録」「以前の記録はどこで見られますか」「以前の練習記録」均返回 { ok: false, reason: 'past_recall_without_function_word' }；中文对照「以前记录在哪里看」通过。原因是日文「記録」不在中文功能词表（记录 / 练习 …）里。
- 影响范围：该约束只会阻止 Stage 2b 把 gray 提升为 functional（decideConfideStage2bShadow 返回 wouldPromote:false），不会改路由到安全/攻击类，不会报错。Stage 2b live 默认 shadow（FT_CONFIDE_STAGE2B_ROUTING 默认 shadow），默认配置下只影响 shadow 日志里的 stage2bReason；只有 PO 灰度把 Stage 2b 设为 live 时，这类日文问法才会少一次提升，继续走原本的 gray 回复。属于保守漏提升，不是错误回复或崩溃。
- 结论：不是上游已分流的「非实际影响」，但也不是会造成错误回复的 P1/P2；是否为 ja 增加功能词（記録 / 練習 / どこ 等）或按语言分流，Wave 11 已记为「需产品确认」，本刀不替 Armstrong 拍板，未改 confideStage2bTextConstraints.js 及其 desktop 副本 l1SemanticStage2bTextConstraints.js。
- 锁测：src/core/confide/confideStage2bJaBoundaryLock.test.js（6 条）：上述 ja 句子当前被拦；中文对照通过；不含中文邻域词的 ja 句子不被拦；约束与 shadow 决策、UI 调用均无 locale 输入；被拦的 ja 句子不会被提升；renderer 与 desktop 两份约束实现保持一致。

## 验证

- 定向单测：新增 2 个文件 + 既有相关单测（见汇报）。
- npm run check:bundle-prepush：见汇报。
- 与 /workspace/next-batch-bundles/ 现有全部 bundle（含 Wave A tar 内 7 个）零文件交集：见汇报。
