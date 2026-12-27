---
ledger: 首包 · 核心切片 9 条 zh 英文残留补齐为简体中文
kind: progress
status: 待合入
updated: 2026-12-27
---

# fix/zh-core-slices-untranslated-copy（2026-12-27，Asia/Shanghai）

分支 `fix/zh-core-slices-untranslated-copy`，基线 `origin/develop` `5cafaa0ad`。只补齐下列 9 个 `zh` 键，`en` / `ja` 与同切片其它键未改。未 push、未开 PR、未标已验。

## 改动

| 切片 | 键 | 原文 | 新文案 |
|---|---|---|---|
| `home-layout-v2-design-freeze.json` | `zh.HOME_V2_WHERE_COPY` | Come practice once today | 今天来练习一次吧 |
| `cold-start-quiet-sit.json` | `zh.COLD_START_GOAL_MINDFULNESS` | Mindfulness & meditation | 正念与冥想 |
| `cold-start-quiet-sit.json` | `zh.COLD_START_GOAL_MINDFULNESS_HINT` | Sit quietly with Yin, no guidance | 与 Yin 安静同坐，无需引导 |
| `cold-start-quiet-sit.json` | `zh.COLD_START_DIRECT_SIT_HINT` | Next time, Sit with Yin can start with a short arrival. That can make settling easier. | 下次与 Yin 同坐时，可以先做一段简短的到场。这样更容易安顿下来。 |
| `cold-start-goal-legacy-backup.json` | `zh.CSGLB_OPTIONS_ARIA` | Choose what you would like to do today | 选择你今天想做的事 |
| `free-user-paid-feature-notice.json` | `zh.FREE_USER_PAID_FEATURE_NOTICE_LEAD` | Would you like a deeper, more complete experience? | 想要更深入、更完整的体验吗？ |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_SUB_BEGIN` | Beginning the Journey | 开始这段旅程 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_SUB_PRACTICE` | Cultivating Practice | 培养练习 |
| `growth-journey-your-focus.json` | `zh.GROWTH_JOURNEY_FOCUS_SUB_STEADY` | Finding Inner Steadiness | 寻找内在的安稳 |

同切片里仍是英文的其它 `zh` 键（例如 `COLD_START_GOAL_BREATH`、`FREE_USER_PAID_FEATURE_NOTICE_CLICK`、`GROWTH_JOURNEY_FOCUS_SUB_NOTICE`）不在本刀范围，未改。`brand-human-within-tagline.json` 与 `samatia-display-name.json` 刻意保留英文，未改。

## 既有测试

`src/ui/freeUserPaidFeatureNotice.test.js` 原先断言 `zh` 引导句与英文相同（注释写明 zh 切片镜像 en）。本刀按派单把该 `zh` 键译成中文，因此把这条断言改成「zh 不等于 en，且含汉字」，断言数没有减少。付费提示的运行时仍把 `zh` 解析为 `en`（`resolveFreeUserPaidFeatureNoticeLocale`），界面行为不变。

## 未改动

`en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`、`zen-space-backdrop.json`、`voice-input-ja.json`、`ISSUE_LEDGER.md`、产品 `.js`。

## 回归

新增 `src/locales/zhCoreSlicesTranslatedGuard.test.js`，锁定上述 9 个 `zh` 键非空、含汉字、且不等于对应英文。
