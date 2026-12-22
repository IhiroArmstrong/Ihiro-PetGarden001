---
ledger: 日文 locale 主表与切片 EN/JA 对齐巡检：Privacy / Circle / Pass / Focus 漏翻收口
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p2-ja-locale-slices-parity-audit

状态：**跟进中**（未标已验；只跑定向单测与 `check:bundle-prepush`，未做人工 UI 走查）。基线 `origin/develop` `0830bd915`。

## 巡检范围与方法

- 范围：`src/locales/en.json`、`ja.json`（总账）+ `src/locales/slices/*.json` 共 109 片，按 `mergeLocalePack` 合并后的实际生效字典（en 2543 键 / ja 2543 键）比对；同时单独核对总账与每片自身。
- 临时只读 Node 巡检脚本跑完即删，不提交。

## 巡检统计

| 项目 | 结果 |
|---|---|
| ja 缺键（合并后 / 总账 / 各片） | 0 / 0 / 0 |
| ja 多出键 | 0 |
| ja 空串 | 0 |
| 占位符失配 | 1（`SESSION_END_OBSERVED_MINUTES`，判定为有意，见下） |
| ja 与 en 完全相同（排除 `jaCopyGuards` 白名单） | 0 |
| ja 无日文字符（排除白名单） | 0 |
| 真实面向用户漏翻英文（本刀修复） | 5 |
| 真实漏翻但位于其他待推 bundle 占用文件（未改，留待后续） | 2 |
| 总账 ja 旧值含英文、但已被切片覆盖（用户看不到） | 若干，见下 |

## 占位符

- `SESSION_END_OBSERVED_MINUTES`：EN `About {minutes} {minuteUnit} this sitting.`，JA `今回はおよそ {minutes} 分でした。`，ZH `这一场大约 {minutes} 分钟。`。日文没有单复数单位，单位直接写成「分」，与中文同口径，属有意设计，不改。护栏单测把它列为唯一允许差异，并锁住 JA 仍含 `{minutes}` 且后接「分」。

## 已修 5 处（改动前 → 改动后）

| key | 所在文件 | 改动前（ja） | 改动后（ja） |
|---|---|---|---|
| `GROWTH_JOURNAL_ASK_BODY` | `slices/growth-journal.json` | 書き留めた文はこの端末に残ります。**Privacy** で削除できます。… | 書き留めた文はこの端末に残ります。**「プライバシー」**で削除できます。… |
| `PRIVACY_SHEET_DEFAULT_STORAGE` | `slices/privacy-practice-study-sheet.json` | …練習リサーチ（任意・初期オフ・**Privacy** のチェックとは別入口）… | …練習リサーチ（任意・初期オフ・**「プライバシー」**のチェックとは別入口）… |
| `RITUAL_RECIPE_EDIT_FOCUS` | `slices/ritual-recipe-a2-edit.json` | **Focus** の長さ | **集中**の長さ |
| `CLOUD_PRESENCE_NETWORK_HINT` | 原仅在总账 `ja.json`；本刀在 `slices/ja-mixed-ui-copy.json` 新增覆盖 | 接続が不安定です。静かな同席の灯と **Circle** の表示が更新されない場合があります。… | 接続が不安定です。静かな同席の灯と**「私の輪」**の表示が更新されない場合があります。… |
| `WALLPAPER_SAVE_NOTE` | 原仅在总账 `ja.json`；本刀在 `slices/ja-mixed-ui-copy.json` 新增覆盖 | 端末に画像を保存します。アカウント・お茶・**Pass** は不要です。 | 端末に画像を保存します。アカウント・お茶・**サンクチュアリ**は不要です。 |

说明：
- 「プライバシー」对应 `PRIVACY_SHEET_TITLE` / `HINT_APP_PURPOSE_PRIVACY` 的日文页名；「私の輪」对应 `FOCUS_CIRCLE_MENU_LABEL`；「集中」对应同片 `RITUAL_RECIPE_EDIT_MOMENT_FOCUS`；「サンクチュアリ」与中文「Sanctuary」及日文圣域系列用词一致。
- 两个总账键没有直接改 `ja.json`（切片规则禁止在功能改动里改总账），而是沿用 `ja-mixed-ui-copy.json` 既有的「切片覆盖总账旧英文残留」做法。新增覆盖时 en / zh 逐字复制总账现值，因此 en / zh 生效文案零变化。
- 未新增或删除切片文件，`localeSliceModules.js` 不变。

## 发现但未改（文件被其他待推 bundle 占用）

- `GUIDED_MEDITATION_BUSY_HINT`（`slices/guided-meditation.json`，Wave A `fix-p1-desktop-only-copy-cleanup.bundle` 占用）：「まず今の坐、**Honesty**、呼吸、グラウンド、または傾聴を終えてから…」。Honesty 应为「正直チェックイン」。
- `HELP_CENTER_ARTICLE_KB_FUNC_0061_BODY`（`slices/help-center.json`，同一 Wave A bundle 占用）：「…暗号化されない、**Privacy** で削除できる。」
- 同一 help-center 片内还有若干英文功能名残留（Growth Journey、Focus sit、Practice marks、Idle、Reflection、Collection、live HUD、Morning arrive 等），一并留给该文件空闲后处理。
- `email-journey-restore.json` 同样被占用，本刀未改。

## 判定为合理、不改

- 品牌 / 产品 / 技术名词：Samatia、Yin、Mac、AI、Local AI、JSON、Stripe、Electron、Apple Health、App Store、Setapp、YouTube、Thought Drop 等。
- 英语语音指令本身（用户要说的英文口令）：`VOICE_ADJUST_REFUSE`、`YIN_VOICE_*`、`HINT_APP_PURPOSE_VOICE_ACCESS_BODY` 中的 Yes / Cancel / Pause 等；`VOICE_COMMAND_*` 按 `jaCopyGuards` 白名单保留英文。
- 快捷键名（Control-Option、Esc、Return、Enter）、音频格式（MP3 / M4A）、影片 / 环境音曲名、版权署名。
- `Growth Journey`、`calm joy`：中文同样保留英文，视为沿用的栏目名 / 括注。
- `system_tts.toggle_hint`（总账 ja 含旧称 Confide）：代码实际显示的是 `SYSTEM_TTS_TOGGLE_HINT`，该键当前未被界面引用；且键名不是大写蛇形，不能放进切片，只能改总账，故不改。
- 总账 `ja.json` 中被切片覆盖的旧值（如 `MENU_GROUP_NOT_ALONE` 的 "You are not alone"、voice-input 系列英文）合并后不生效，且总账对齐须单独 PR，本刀不动。

## 改动文件

- `focus-tiger/src/locales/slices/growth-journal.json`
- `focus-tiger/src/locales/slices/privacy-practice-study-sheet.json`
- `focus-tiger/src/locales/slices/ritual-recipe-a2-edit.json`
- `focus-tiger/src/locales/slices/ja-mixed-ui-copy.json`
- `focus-tiger/src/locales/jaLocaleSlicesParityGuard.test.js`（新增）
- `focus-tiger/docs/issue-entries/fix-p2-ja-locale-slices-parity-audit.md`（本文件）

未碰：`localeSliceModules.js`、`en.json`、`zh.json`、`ja.json`、`src/main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`。

## 护栏单测

`src/locales/jaLocaleSlicesParityGuard.test.js`（12 条）：切片合并无错；合并后与总账 ja 不缺键、不多键；ja 无空串；每片 en/zh/ja 键集合一致；en/ja 占位符集合一致（仅允许上述有意差异）；ja 不等于 en、含日文字符；以及上面 5 个已修 key 不再回退为英文。
