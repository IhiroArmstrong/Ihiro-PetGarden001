# 产品定位文案：现有位置与建议加句

- 日期：2026-12-23（Asia/Shanghai）
- 基线：`origin/develop` `ac8afe6c8`（2026-12-23 16:12 +0800）
- 方式：只读 `git show` / `git grep`，未改仓库
- 状态：待 Armstrong 确认表述与放置位置。确认前不交给 Grokie。

## 现有写产品定位的地方

1. **问号按钮打开的产品简介卡** `#onboarding-app-purpose`（`OnboardingHintsUI.js`：点或悬停「?」只出这张卡）。
   - 标题：`HINT_APP_PURPOSE_TITLE`。显示名覆盖后为 “What Samatia is” / 「Samatia（サマティア）」。
   - 正文 `HINT_APP_PURPOSE_BODY`：
     - en: “A quiet digital culture for people who want to live more consciously. Practice alone. Grow quietly. Meet others who do the same. Local first: no ads, no data mining. Your reflections stay on this device.”
     - ja: 「もっと意識的に生きたい人のための、静かなデジタル文化。ひとりで実践する。静かに育つ。同じ道を歩む人と出会う。…」
   - 卡内另有医疗免责、Help Center 链接、Why Samatia 链接。**这是最合适加一句的位置。**
2. **Help Center `KB-EDU-0005`「The five stages of the Growth Journey」**：已写五阶段从起步到把平静带入日常生活，Integrated 为 “Integrated in Daily Life”。适合作为第二处，接在这篇文章末尾。
3. **Help Center `KB-EDU-0002`「What is mindfulness?」**：讲正念是一般身心健康用语，不是医疗。可加，但主题是解释词，不如 0005 贴定位。
4. **Why Samatia 故事小册** `why-samatia-deck.json`：五页分别是安静的书桌、任务之间、带着一个问题坐、向 Yin 说一句、没有连续打卡压力。是场景介绍，不宜把定位句塞进每一页。
5. **品牌句**：`BRAND_HUMAN_WITHIN_TAGLINE` = “What Makes Us Human Is Still Within Us.”；`BRAND_YIN_WAY_TAGLINE` = “Walking the Yin Way?”。这是品牌口号，不建议改成定位说明。

## 建议表述

Armstrong 原意：系统的终极目标是帮助用户实现世俗意义的 Mindful Living & Inner Growth；帮助用户逐渐把觉察、平静和智慧带入生活，与宗教无关。

推荐（面向用户，不用 “ultimate goal / 终极目标”，也不说 “our system”）：

- en: Samatia is here for Mindful Living & Inner Growth, in a secular sense: to help you gradually bring awareness, calm, and wisdom into everyday life. It is not tied to any religion.
- ja: Samatia は、宗教とは関係のない、日常のための Mindful Living & Inner Growth を支えます。気づき、落ち着き、知恵を、少しずつ生活のなかへ運んでいくためのものです。

备选（更贴近原句）：

- en: Samatia’s aim is Mindful Living & Inner Growth in a secular sense: helping you gradually bring awareness, calm, and wisdom into daily life. It is unrelated to religion.
- ja: Samatia の目指すところは、世俗的な意味での Mindful Living & Inner Growth です。気づき、落ち着き、知恵を少しずつ生活に取り入れていくことを助けます。宗教とは関係ありません。

## 建议放置

- **推荐**：只加在问号简介卡正文之后，并在 Help Center `KB-EDU-0005` 五阶段文章末尾加同一句。两处都是用户会去看“这是什么 / 成长旅程是什么”的地方。
- 不改品牌口号，不在 Why Samatia 每一页重复，不在各面板问号说明里到处加。

## 已同意、待与定位句一起交给 Grokie 的四点

1. 选完 Your Focus 后，在首页常驻显示这一阶段的生活方式说明（推荐先做）。
2. 把用户自己标记的「改变」和最近几条每日觉察笔记，只读放到成长旅程详情；保持本机，删除后同步消失。
3. 改掉详情里偏「只标记坐了多久」的句子，说清 Your Focus 是用户自选方向，并保留「不是等级」。
4. 去掉每日卡片兜底句 “Minutes sat. Nothing extra.”

## Armstrong 2026-12-23 17:38 确认

- 采用推荐表述，但删除英语和日语中关于宗教的那句。
- 同意只加两处：问号简介卡正文后面，以及 Help Center 五阶段文章 KB-EDU-0005 的末尾。
- 最终英文：Samatia is here for Mindful Living & Inner Growth, in a secular sense: to help you gradually bring awareness, calm, and wisdom into everyday life.
- 最终日语：Samatia は、世俗的な意味での、日常のための Mindful Living & Inner Growth を支えます。気づき、落ち着き、知恵を、少しずつ生活のなかへ運んでいくためのものです。
- 连同已同意的四点展示改动，交给 Grokie 核对并安排。
