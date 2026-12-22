---
ledger: 日文 guided-meditation / help-center 切片英文漏翻收口
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-ja-guided-and-help-center-copy

状态：**跟进中**（未标已验；只跑定向单测、`check-locale-slices.js` 与 `check:bundle-prepush`，未做人工 UI 走查）。基线 `origin/develop` `0830bd915`。

## 背景

上一刀 `fix/p2-ja-locale-slices-parity-audit` 全量巡检时发现 `slices/guided-meditation.json` 与 `slices/help-center.json` 里仍有面向用户的日文英文残留，当时这两个文件被其他待推包占用，留待文件空闲后处理。本刀只改这两个切片的 `ja` 字段。

## 已修清单（ja 改动前 → 改动后）

| key | 文件 | 改动前 | 改动后 | 依据 |
|---|---|---|---|---|
| `GUIDED_MEDITATION_BUSY_HINT` | guided-meditation | まず今の坐、**Honesty**、呼吸、… | まず今の坐、**正直チェックイン**、呼吸、… | `HONESTY_FEATURE_TITLE` = 正直チェックイン |
| `HELP_CENTER_ARTICLE_KB_FUNC_0061_BODY` | help-center | …暗号化されない、**Privacy** で削除できる。…ホームの説明 → **Privacy** →…、**Journey** の各回記録とは別です。 | …暗号化されない、**「プライバシー」**で削除できる。…ホームの説明 → **「プライバシー」** →…、**「旅の記録」**の各回記録とは別です。 | `PRIVACY_SHEET_TITLE` = プライバシー；`JOURNEY_LOG_MENU_LABEL` = 旅の記録 |
| `HELP_CENTER_ARTICLE_KB_FUNC_0057_BODY` | help-center | 記録 / **Journey** には… | 記録 / **旅の記録**には… | `JOURNEY_LOG_MENU_LABEL` = 旅の記録 |
| `HELP_CENTER_ARTICLE_KB_EDU_0006_BODY` | help-center | **Practice marks**（トラバッジ）…「⋯ → 記録 → **Practice marks**」 | **稽古のしるし**（トラバッジ）…「⋯ → 記録 → **稽古のしるし**」 | `PRACTICE_MARKS_MENU_LABEL` = 稽古のしるし |
| `HELP_CENTER_ARTICLE_KB_FUNC_0064_BODY` | help-center | …→ 続けて **Reflection**。…茶や **Sanctuary** 購入バッジ… | …→ 続けて**振り返りへ**。…茶や**サンクチュアリ**購入バッジ… | `PRESENCE_SIGNALS_PANEL_KIND_REFLECTION` = 振り返り；`SANCTUARY_BADGES_BESIDE_LABEL` = サンクチュアリのしるし |
| `HELP_CENTER_ARTICLE_KB_FUNC_0065_BODY` | help-center | …**Reflection** に小さな次の一歩… | …**振り返り**に小さな次の一歩… | 同上 |
| `HELP_CENTER_ARTICLE_KB_FUNC_0056_BODY` | help-center | 同梱のスターター 3 本：**Morning arrive**、**Emotional reset**、**Work transition**。 | 同梱のスターター 3 本：**朝の到着**、**こころのリセット**、**仕事からの切り替え**。 | `CUSTOM_RITUALS_STARTER_*_TITLE` 的日文名 |
| `HELP_CENTER_ARTICLE_KB_EDU_0010_BODY` | help-center | 練習 → **Thought Drop**（…）。**Thought Drop** はこの版では… | 練習 → **「寅と話す」**（…）。**「寅と話す」**はこの版では… | `CONFIDE_MENU_LABEL` = 寅と話す |
| `HELP_CENTER_ARTICLE_KB_FUNC_0008_BODY` | help-center | （既定は **Here & Now**）。**Here & Now**（stay）• 開始前に **Arrival** の儀式… **Flow State**（acrossTools）• **Arrival** があります。 **Offline Space**（stepAway）• **Arrival** を飛ばし… | （既定は**「いま・ここ」**）。**いま・ここ**（stay）• 開始前に**到着**の儀式… **フロー**（acrossTools）• **到着**の儀式があります。 **オフラインの場**（stepAway）• **到着**の儀式を飛ばし… | `COMPANION_MODE_STAY/ACROSS_TOOLS/STEP_AWAY` = いま・ここ / フロー / オフラインの場；`FIVE_MOMENTS_ARRIVE` = 到着。括号内内部 id（stay / acrossTools / stepAway）与中文同口径保留 |
| `HELP_CENTER_ARTICLE_KB_FUNC_0053_BODY` | help-center | …カードは **live HUD** です。…状態語は段階に応じて **Calm / Focusing / Celebrating / Asleep** と変わります。…正式な **Focusing** 中は… | …カードは**ライブ HUD** です。…状態語は段階に応じて**「穏やか / 集中中 / お祝い / 眠り」**と変わります。…正式な**集中中**は… | `STATE_IDLE/FOCUSING/CELEBRATE/DORMANT` = 穏やか / 集中中 / お祝い / 眠り |
| `HELP_CENTER_ARTICLE_HELP_BUY_COLLECTIONS_BODY` | help-center | 「阿寅の蒐集」（扇の **Collection**、またはメニュー） | 「阿寅の蒐集」（扇の**コレクション**、またはメニュー） | `SANCTUARY_NAV_COLLECTION` = コレクション |
| `HELP_CENTER_ARTICLE_KB_FUNC_0027_BODY` | help-center | …**Yin** と座ることはいつでもできます。**Yin** はここへの道だけ示し… | …**寅**と座ることはいつでもできます。**寅**はここへの道だけ示し… | 同片其余 ja 文均称「寅」 |
| `HELP_CENTER_ARTICLE_KB_FUNC_0028_BODY` | help-center | …**Yin** と座るのに必須ではありません。**Yin** は道だけ示し… | …**寅**と座るのに必須ではありません。**寅**は道だけ示し… | 同上 |
| `HINT_APP_PURPOSE_WHY_SAMATIA_LINK_ARIA` | help-center | **Why Samatia** のストーリーを開く | **「Samatia の考え方」**のストーリーを開く | 可见链接 `HINT_APP_PURPOSE_WHY_SAMATIA_LINK` = Samatia の考え方 |
| `HELP_CENTER_ARTICLE_KB_EDU_0003_TITLE` | help-center | **Focus sit** と瞑想 | **集中の坐**と瞑想 | 同片 ja 用「集中」指 focus |
| `HELP_CENTER_ARTICLE_KB_FUNC_0018_BODY` | help-center | • **Stay with Yin**：… • **Across tools / Step away**：… | • **いま・ここ**：… • **フロー / オフラインの場**：… | `COMPANION_MODE_*` 日文模式名 |

共 16 个 key（guided-meditation 1 个、help-center 15 个）。

## 判定为合理、不改

- `Idle`（`HELP_CENTER_ARTICLE_KB_EDU_0008/0011/0012_BODY`）：中文同样保留英文「Idle」，`HINT_HONESTY_BRIDGE` 的 ja 也写作「Idle」，按全产品口径保持一致。
- `Growth Journey`、`Focus tiger`、`calm joy`（`KB_EDU_0005`）：上一刀已判定中文同样保留英文，属沿用栏目名 / 括注。
- `Support Yin`（`KB_EDU_0013_BODY`）：ja 的 `FREE_USER_PAID_FEATURE_NOTICE_LINK` 按既有锁定保留 "Support Yin"。
- 「問いとともに坐る（Sit with a question）」：括号内为英文原名括注，中文同样保留。
- 品牌 / 平台 / 技术名词与快捷键：Samatia、Mac、macOS、AI、Local AI、JSON、UI、HUD、OS、Pro、Apple Health、HealthKit、SDK、App Store、Setapp、Safari、iPhone、iPad、YouTube、WeChat、Windows、Linux、VoiceOver、Esc、Command/Control 等；`min(7, …)` 为公式写法；`stay` / `acrossTools` / `stepAway` 为括号内内部 id。

## 改动文件

- `focus-tiger/src/locales/slices/guided-meditation.json`（仅 ja）
- `focus-tiger/src/locales/slices/help-center.json`（仅 ja）
- `focus-tiger/src/locales/jaGuidedAndHelpCenterCopyGuard.test.js`（新增）
- `focus-tiger/docs/issue-entries/fix-p2-ja-guided-and-help-center-copy.md`（本文件）

未碰：`localeSliceModules.js`、上一刀 4 个切片（growth-journal / privacy-practice-study-sheet / ritual-recipe-a2-edit / ja-mixed-ui-copy）、`en.json`、`zh.json`、`ja.json`、两个切片内的 en / zh 字段、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/main.js`。

## 护栏单测

`src/locales/jaGuidedAndHelpCenterCopyGuard.test.js`（8 条）：两片 en/zh/ja 键集合一致；ja 占位符与 en 一致、含日文字符、不等于 en；16 个已修 key 不再回退为英文残留；已修 key 使用对应日文产品术语；en / zh 原文保持。
