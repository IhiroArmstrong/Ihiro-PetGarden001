---
ledger: 首包 · 英文系统 UI 去宗教词全量扫描与防回归守卫
kind: progress
status: 待合入
updated: 2026-12-28
---

# chore/en-ui-non-religious-copy-guard

分支 `chore/en-ui-non-religious-copy-guard`，基线 `origin/develop` @ `46e266695`。口径按 Armstrong 2026-12-27 拍板：英文系统 UI 去宗教词；知识库 / 问号帮助文章、反逻辑提问面板、既有影视 / 曲目标题、品牌名 `Yin's Sanctuary` 与免责声明 `not a zen master` 允许保留；中文 / 日文不改。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 扫描范围

合并后的英文文案：冻结的 `src/locales/en.json` + `src/locales/slices/*.json`（139 片），共 3156 个英文键，合并 0 错误。按词边界匹配 `Zen Space`、`Tea Sanctuary`，以及 zen / buddh* / temple / sacred / spiritual / divine / holy / sutra / mantra / monk / monastery / karma / nirvana / enlighten* / dharma / koan / chan / tao / dao / zazen / samatha / satori / sangha / shrine / prayer / pray / bless* / worship* / bodhi* 等。

## 扫描结果

- **`Zen Space` / `Tea Sanctuary`：0 处残余。** `#2734` 已把 `ZEN_SPACE_BACKDROP_TITLE` 改为 Quiet Space、`ZEN_SPACE_BACKDROP_PRESET_2` 改为 Tea Room；源码里的 “Zen Space” 只出现在注释、DOM id 与模块名中，不是界面文案。
- **允许保留（逐项核对）：**
  - 帮助中心 / 知识库：`HELP_CENTER_ARTICLE_KB_EDU_0026_BODY`、`..._0027_TITLE`、`..._0027_BODY`、`..._0028_BODY`（Zen philosophy / koan）、`HELP_CENTER_ARTICLE_KB_FUNC_0040_BODY`（classic koan）。
  - 反逻辑提问面板：`CI_EX1_FIREWALL_BODY`、`CI_EX1_QUESTION`、`CI_EX1_KNOWLEDGE`、`CI_EX1_SUPPORT_BRIDGE`、`CI_KOAN_MU_ABOUT`、`CI_KOAN_CYPRESS_ABOUT`、`CI_KOAN_WIND_FLAG_ABOUT`、`CI_KOAN_ONE_HAND_ABOUT`，以及阿寅导语 `YIN_SCENE_CI_INTRO`（“inspired by old Zen koans. They aren't religious.”）。
  - 既有影视 / 曲目标题：`AMBIENT_TRACK_DIVINE_LIFE_SOCIETY`（Divine Life Society）、`ZEN_CINEMA_FILM_TITLE`（Satori: The Flash That Changes Everything）、`ZEN_CINEMA_FILM_TITLE_WHAT_IS_ZEN`、`ZEN_CINEMA_FILM_TITLE_HUNDRED_FOOT_POLE`、`GUIDED_MEDITATION_LESSON_LONG_TITLE`（What is Zen (about 22 min)，对应引导课视频 `what-is-zen-ancient-wisdom`，源片名 “What is Zen: Ancient Wisdom & Guided Meditation”）。
  - 免责声明：`HINT_APP_PURPOSE_WELLNESS_BODY` 中 “Yin is a practice companion, not a zen master, and does not give dharma transmission or clinical care.”
- **普通系统 UI 中的真实残余：0 处。** 因此本支不改任何文案文件，不新增切片。
- **逐项看过、未列入禁词的边缘词：** Enso（`SANCTUARY_ENSO_MARK_*`，Sanctuary 购买印记名）、Sumeru（`MUSTARD_SEED_SEAL_*`、`YIN_COIN_CEREMONIAL_SUMERU`，纪念印 / 器物名）、incense memorial、desk offering。它们不在派单列出的宗教词里，属于既有藏品 / 印记名称；是否改名需 Armstrong 另行拍板，本支不动。
- 误报已排除：`Frozen in Love`（含 “zen” 子串）、`taotie`（含 “tao” 子串），守卫按词边界匹配。

## 本支改动（仅 2 个文件）

- 新增 `focus-tiger/src/locales/enUiNonReligiousCopyGuard.test.js`：
  - 合并 en.json 与全部切片后扫描英文文案，普通系统 UI 出现禁词即失败并列出键名；
  - 白名单按键级 / 前缀级 / 短语级限定：`HELP_CENTER_` 前缀或 `_KB_` 段；`CI_EX1_*` / `CI_KOAN_*` / `YIN_SCENE_CI_INTRO`；5 个逐键列出的影视 / 曲目标题；品牌名与免责声明只剥离短语本身，同一句里再出现 “Zen Space” 等仍会被抓到；
  - 断言逐键白名单的键仍存在，且 5 个标题键仍含当初豁免的词（否则提示移除过期豁免）；
  - 锁定 `ZEN_SPACE_BACKDROP_TITLE` = Quiet Space、`ZEN_SPACE_BACKDROP_PRESET_2` = Tea Room；
  - 自检扫描器能抓到禁词且不误伤子串。
- 本过程记录。

## 未改动

`en.json` / `zh.json` / `ja.json`、全部切片（含 `ics-reminder-export.json`、`growth-journey-stage-explanations.json`、`help-center.json`）、`localeSliceModules.js`、`productKnowledgeCatalog.json`、`ISSUE_LEDGER.md` 与产品代码。
