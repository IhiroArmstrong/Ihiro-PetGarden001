# T167 · 首页右边栏第 1 位改为 HACP · Human-AI Co-Practice（人机共修 / 人機共修） Brief

> **状态**：已立项，待实现。本 Brief 只记录方案与分刀边界，不代表功能已合入，也不标已验。
> **核对基线**：`origin/develop` @ `db0fd66ce85e7d8844ad3a0d7ff19ec87f94399e`（2027-01-02）。
> **类别**：B 类（首包体验；无外部基础设施依赖）。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t167-human-ai-co-practice-hacp.md`
> **关联 Epic**：`Relates to #1495（人机共修）`

Epic 核对：`focus-tiger/docs/planning/task-lines-issue-map.md`「人机共修 · 切片」把 T55 / T56 / T63 / T64 / T67 / T68 挂在父 Epic **#1495**；`focus-tiger/docs/planning/epic-bodies-po-2026-11-01.md` 写明 #1495 是「人机共修（Co-Practice）：人与 Yin 一起练」。T167 的对外名称就是 Human-AI Co-Practice / 人机共修 / 人機共修，因此主挂 **#1495**。首页右边栏本身属于首页布局（#793 栖居壳层），本条只改第 1 位入口的名称与子菜单，不改首页布局契约。仓库现有对照表尚未单列 T167，以上是按名称与父线对照得出的挂靠，供后续台账补登。

---

## 1. 目标

把首页右边栏第 1 位从 `Sit with Yin` 换成 **HACP · Human-AI Co-Practice**（简体 **人机共修**，日文 **人機共修**）。右边栏仍然一共 **5** 张卡，不增到 6 张。原来的 `Sit with Yin` 不删除，改为 HACP 的第 1 个子菜单，原有五步静坐路径保持可达。

当前主干（本基线）右边栏五卡见 `focus-tiger/src/ui/homeLayoutV2DesignFreezeSkeleton.js` 的 `HOME_V2_SKELETON_RIGHT_ROWS`：

1. `Sit with Yin`（`HOME_V2_RIGHT_SIT_YIN`）
2. Thought Drop
3. Guided
4. My Personal Rituals（T134-K5）
5. Grounding

T167 只替换第 1 位的标题与打开方式，第 2–5 位保持不动。

## 2. 命名

| 语言 | 右边栏第 1 位 |
|---|---|
| EN | `HACP · Human-AI Co-Practice` |
| ZH | `人机共修` |
| JA | `人機共修` |

英文用户可见文案不用宗教词。收藏类对外不用 Badge。默认 100% 私密；不做排行榜、连续打卡或积分。

## 3. 六个子菜单

打开 HACP 后是 6 个子菜单，顺序固定：

1. `Sit with Yin` — 原右边栏第 1 位的五步静坐，入口下沉到这里。
2. `Mindful Transitions` — 3 个按键的微过渡。
3. `Companion Rhythm` — 无压力的节律建议。
4. `Today's Quiet Question` — 今日安静一问。
5. `Quiet Inquiry` — 4 组世俗主题。
6. `Gentle Shared Theme` — 每周一个安静共修主题。

## 4. 分刀

### T167-K1 · 入口与节律（修复甲）

- 右边栏第 1 位改为 HACP 三语名称，右边栏保持 5 张卡。
- HACP 打开上述 6 个子菜单；`Sit with Yin` 为第 1 项，并继续打开现有五步静坐。
- `Mindful Transitions`：提供 3 个按键的微过渡，用于活动之间的短暂停顿。不新增长流程，不强迫走完。
- `Companion Rhythm`：给出无压力的节律建议。不催促、不打分、不设连续天数红线。

### T167-K2A · 安静体验（修复乙）

- `Today's Quiet Question`：每天一个安静的问题，可看可不答，不记分。
- `Quiet Inquiry`：4 组世俗主题，用日常语言，不引入宗教术语。
- `Gentle Shared Theme`：每周一个安静共修主题。默认 100% 私密，分享只由用户主动选择。无排行榜、无连续打卡、无积分。

### T167-K2B · Brief 入仓与帮助中心 / 知识库同步（本刀）

- 新增本 Brief。
- 在帮助中心切片、产品知识目录和 `product-knowledge-base.md` 三处同步 HACP 及 6 项子能力的 EN / JA / ZH 说明。
- 不改前端 UI、`src/main.js`、冻结的 `en.json` / `ja.json` / `zh.json`。

## 5. 帮助中心与知识库（T167-K2B）

新增词条 `KB-FUNC-0084`–`KB-FUNC-0089`：

| ID | 覆盖 |
|---|---|
| `KB-FUNC-0084` | HACP · Human-AI Co-Practice / 人机共修 / 人機共修；右边栏第 1 位；仍为 5 张卡；`Sit with Yin` 为第 1 个子菜单；列出 6 项 |
| `KB-FUNC-0085` | `Mindful Transitions`，3 个按键的微过渡 |
| `KB-FUNC-0086` | `Companion Rhythm`，无压力节律建议 |
| `KB-FUNC-0087` | `Today's Quiet Question` |
| `KB-FUNC-0088` | `Quiet Inquiry`，4 组世俗主题 |
| `KB-FUNC-0089` | `Gentle Shared Theme`，每周安静共修主题，默认私密 |

三处文件：

1. `focus-tiger/src/locales/slices/help-center.json`
2. `focus-tiger/src/core/confide/productKnowledgeCatalog.json`
3. `focus-tiger/docs/product-knowledge-base.md`

子菜单的具体按键文案与 4 组主题名称，以 T167-K1 / T167-K2A 合入后的界面为准。本 Brief 不另编未给出的按钮名或主题名。

## 6. 边界与不许碰

- K2B 不改 `src/ui/*`、`src/main.js`。
- 不改冻结的 `en.json` / `ja.json` / `zh.json`，不改 `localeSliceModules.js`。
- 不改 `ISSUE_LEDGER.md` 已有行。
- 不把未实现能力写成已经上线可点验。帮助文案描述的是 T167 方案；界面由 K1 / K2A 落地。合入顺序若帮助先于界面，需在发布前再对一次真实入口。
- 不标已验。

## 7. 官方品牌定位文案（2027-01-02 并入 T167-K2B）

英文原文逐字保留：

    Samatia
    Powered by HACP
    Human-AI Co-Practice
    A new way for humans and AI to grow together through mindfulness, reflection, and daily practice.

同步位置：

1. 问号 `?` 打开的是独立简介卡 `#onboarding-app-purpose`，与帮助中心不是同一张面板。简介卡最上方增加品牌定位区。
2. 帮助中心首页（目录页）标题下方、搜索区上方增加同一品牌定位区；打开单篇文章时隐藏。
3. `KB-FUNC-0084` 的帮助正文、目录短答和 `product-knowledge-base.md` 收录该定位原文，并保留 `Powered by HACP` 检索词。
4. 官网 `marketing-site/index.html` 与 `marketing-site/ja.html` 在 Hero 下方、下一段内容之前放置该宣言，不放进首屏 Hero 内部。

ZH / JA 为克制翻译。日文品牌名写成 `Samatia（サマティア）`，因为帮助中心日文守卫要求日文文案含日文字符且不得与英文完全相同。英文四处仍逐字保留 `Samatia`。
