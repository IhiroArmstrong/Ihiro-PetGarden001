---
ledger: 首包 · 核心切片剩余 zh 英文残留补齐为简体中文
kind: progress
status: 待合入
updated: 2026-12-27
---

# fix/zh-core-slices-remaining-keys（2026-12-27，Asia/Shanghai）

分支 `fix/zh-core-slices-remaining-keys`，基线 `origin/develop` `ef48c21f1`。只补齐下列 5 个核心切片 `zh` 段里仍为英文的键，`en` / `ja` 未改。未 push、未开 PR、未标已验。

## 改动

| 切片 | 键 | 原文 | 新文案 |
|---|---|---|---|
| `home-layout-v2-design-freeze.json` | `zh.HOME_V2_RIGHT_SIT_YIN` | Sit with Yin | 与 Yin 同坐 |
| `home-layout-v2-design-freeze.json` | `zh.HOME_V2_RIGHT_THOUGHT_DROP` | Thought Drop | 觉察一句 |
| `home-layout-v2-design-freeze.json` | `zh.HOME_V2_RIGHT_GUIDED` | Guided meditation | 引导冥想 |
| `home-layout-v2-design-freeze.json` | `zh.HOME_V2_RIGHT_QUESTION` | Sit with a question | 带着一个问题静坐 |
| `home-layout-v2-design-freeze.json` | `zh.HOME_V2_RIGHT_PRACTICE_LOG` | Practice log | 练习记录 |
| `cold-start-quiet-sit.json` | `zh.COLD_START_GOAL_BREATH` | Follow your breath | 跟随呼吸 |
| `cold-start-quiet-sit.json` | `zh.COLD_START_GOAL_BROWSE` | Just looking | 只是看看 |
| `free-user-paid-feature-notice.json` | `zh.FREE_USER_PAID_FEATURE_NOTICE_CLICK` | Click here: | 点这里： |
| `free-user-paid-feature-notice.json` | `zh.FREE_USER_PAID_FEATURE_NOTICE_LINK` | Support Yin | 支持阿寅 |
| `growth-journey-your-focus.json` | `zh.YOUR_FOCUS_HEADING` | Your Focus | 你的当下主题 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_TITLE_BEGIN` | Begin | 起步 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_TITLE_NOTICE` | Notice | 看见 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_SUB_NOTICE` | Awakening Awareness | 觉察正在醒来 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_TITLE_PRACTICE` | Practice | 练习 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_TITLE_STEADY` | Steady | 安稳 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_TITLE_INTEGRATED` | Integrated | 融入 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_SUB_INTEGRATED` | Living the Practice | 让练习融入生活 |
| `growth-journey-your-focus.json` | `zh.JOURNEY_MENU_EXPLAIN_BODY` | …左侧自选的 Your Focus 是另一件事… | …左侧自选的「你的当下主题」是另一件事… |

`cold-start-goal-legacy-backup.json` 的 `zh` 段已全部是中文，未改。阶段主词沿用帮助中心中文「起步、看见、练习、安稳、融入」。`Thought Drop` 的中文可见名沿用隐私文案「觉察一句」。`Support Yin` 的中文入口名沿用「支持阿寅」。`Yin` 作为名字保留拉丁字母，与同切片已译句「与 Yin 安静同坐」一致。

## 既有测试

`src/ui/homeLayoutV2JourneyMenu.test.js` 原先断言 `zh.YOUR_FOCUS_HEADING` 仍为英文 `Your Focus`（日文化那一刀刻意不动 zh）。本刀按派单把该 zh 键译成中文，因此把这条断言改成新的中文，并加一条含汉字断言。断言数没有减少。

## 未改动

`en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`、`FocusCoinsPanelUI.js`、`ISSUE_LEDGER.md`。

## 回归

扩展 `src/locales/zhCoreSlicesTranslatedGuard.test.js`：保留原先 9 键锁定，并新增一条覆盖这 5 个切片的全部 `zh` 键——非空、含汉字、且不等于对应英文。
