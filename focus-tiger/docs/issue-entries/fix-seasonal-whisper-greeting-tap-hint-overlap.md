---
ledger: Grokie 派单 ask-7jogij 第 2 项 · 会员节日主题宽屏点验
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/seasonal-whisper-greeting-tap-hint-overlap · 节日短句下透出首页问候横幅 / 摸头提示

本支基于 `origin/develop` `592c9302f`。会员节日主题（F-093 感恩节、F-094 万圣节、F-095 新年）1280×800 `/?product=1` 点验时发现：节日短句 `#seasonal-theme-whisper` 显示期间，同一顶部居中位置的首页问候横幅 `#in-app-reminder-banner`（感恩节截图里透出 “Welcome. Whenever you feel like sitting, Yin is here.”）或首次摸头提示 `.idle-yin-tap-anchor__hint`（万圣节、新年截图里透出 “Try touching or tapping Yin's head”）从短句半透明底色后面透出来，两段文字叠在一起。未 push、未开 PR，不能标已验，待 Armstrong 人工确认。

## 根因

- 短句 z-index 17，问候横幅 z-index 16，摸头提示在其下；短句底色 `rgba(255, 252, 247, 0.88)` 半透明。
- 短句此前只对吹花欢迎气泡 `#flower-blow-welcome-bubble` 让位（`fix-welcome-bubble-seasonal-line-overlap`），不看问候横幅和摸头提示；问候横幅约在进页 14s 后出现，可能在短句已显示之后才叠上来。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/SeasonalThemeChromeUI.js` | 在短句样式段加 `@media (min-width: 900px)` 规则：`body:has(#seasonal-theme-whisper.is-visible)` 时把 `#in-app-reminder-banner` 与 `.idle-yin-tap-anchor__hint` 设为 `visibility: hidden !important`。只改可见性，不改 `hidden` 属性、不写已看过标记、不改计时；短句关闭或 9.5s 停留结束后 `:has()` 不再匹配，两者按原逻辑显示。窄屏（<900px）不变。 |
| `src/ui/seasonalLineGreetingTapHintOverlap.test.js` | 新增 3 条源码契约单测（修前 2 条失败）。 |

未改 `InAppReminderBannerUI.js`（首页问候开口 bundle 有改动）、`IdleYinTapAnchorUI.js`（问候/摸头提示重叠 bundle 有改动）、`main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。

## 验证

- 定向单测：新测试 3 条 + `seasonalLineWelcomeArbitration` / `seasonalTheme` / `SeasonalThemeChromeUI.q40` / `SeasonalThemeChromeUI.wash40` 共 46 通过。
- 1280×800 `/?product=1`：感恩节、万圣节、新年短句显示期间不再透出问候横幅或摸头提示；关闭短句后摸头提示恢复显示。截图见 `/workspace/fix101-holiday-themes-shots/`。

## 未做

- 未标已验、未 push、未开 PR
