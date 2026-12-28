---
ledger: T128 官网第一屏 + App 内 ? 帮助文案聚焦修正（选项 A）
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/t128-marketing-hero-and-help-copy-focus · T128 首屏与 ? 帮助文案聚焦

Relates to T128。分支 `feat/t128-marketing-hero-and-help-copy-focus`，基线 `origin/develop` `26e2f7c8d`。只出本地 bundle，未 push、未开 PR、未标已验。不改 `ISSUE_LEDGER.md` 已有行。

## 口径

Armstrong 拍板选项 A：官网第一屏只留聚焦的定位，其余能力移到首屏下方按节奏展开；App 内问号（?）三处入口 EN / ZH / JA 对齐到同一句核心定位。纯文案与首屏结构收敛，零业务逻辑改动。

## 官网（`marketing-site/index.html`、`marketing-site/ja.html`）

- `header.hero` 在品牌宣言与品牌副句之后只保留 3 句：
  - EN：`A personal space on your Mac for mental clarity and inner growth.` / `Between meetings, after long screen hours, or whenever your mind feels scattered — step into a quiet room to reset and settle back into yourself.` / `Not a Pomodoro timer. Not another noisy meditation app.`
  - JA：`心の静けさと内面の成長のための、Mac の中のパーソナルスペース。` / `会議のあと、長い画面作業の合間、気が散ったときに——自分のペースで静かに整える場所。` / `ポモドーロタイマーでも、急かす瞑想アプリでもありません。`
- 保留 `Get early access` / `早期アクセスを申し込む`、`Write to Yin`、三条轻标签、`See the companion` 与邮箱。品牌宣言 `What Makes Us Human Is Still Within Us.` 与 `A quiet tiger. A few minutes. Back to yourself.` 原样保留（契约测试锁定为不改）。
- 原首屏里的品类主钩子、副标、`Walking the Yin Way?`、`with Yin · 阿寅`、陪伴介绍、训练心念句、隐私句**没有删除**，整体移到首屏下方新区块 `Inner Growth` 内。
- 首屏下方新增两个区块，顺序为 `Mindful Daily Rituals`（呼吸、静坐、接地、短暂仪式）→ `Inner Growth`（与情绪共处、自我觉察、离线本地 AI、长期练习）→ 既有 Why Samatia → Focus Circle 无言同席 → … → 隐私与本地 AI → 定价（`$99.99 Sanctuary Lifetime` 不变）。复用既有 `why-samatia` 样式，不改 `styles.css`。
- 契约测试同步：`slice0-contract.test.js` 的品牌顺序用例改为要求 tagline 与 companion 行位于首屏下方的 Inner Growth 区块（仍要求先后顺序与只出现一次）；`category-positioning-zero-chat.test.js` 改为要求旧主钩子与副标逐字保留在 Inner Growth 区块，并新增用例锁定首屏恰好 3 句聚焦文案、展开顺序与英文无宗教词。未改 `responsive-contract.test.js` 的 `.dmg` 守门。

## App 内 ? 三处入口

- `HINT_APP_PURPOSE_BODY`（切片 `co-practice-copy.json`）：首句聚焦 Mental Reset 与 Mac 上的个人空间，随后两点 `Mindful Daily Rituals` 与 `Inner Growth`，再明确「不是传统番茄钟，也不是喧闹的普通冥想应用」。`HINT_APP_PURPOSE_WELLNESS_BODY` 免责声明（`not a zen master, and does not give dharma transmission`）未动。
  - 为满足既有守卫，末尾保留一句隐私短句（`No ads. Your reflections stay on this device.` 及 ZH / JA 对应句，`privacyNoticeCopy.test.js` 要求），并把 Inner Growth 一点里的「local AI confiding / 本地 AI 倾诉」改写为不触发 Plan A 访客倾诉扫描的说法（`private AI replies that stay on your Mac` / `只留在这台 Mac 上的离线 AI 回应`）。
- `HELP_CENTER_INTRO`（切片 `help-center.json`）：开头改为同一句核心定位；后面原有的 Thought Drop / 访客说明与 `Samatia Pro or Yin's Sanctuary (Lifetime)` 口径原样保留（`helpCenterSanctuary99FirstPackCopy.test.js` 与 Plan A 扫描要求）。
- `WHY_SAMATIA_DECK_P1_TITLE` / `WHY_SAMATIA_DECK_P1_BODY`（切片 `why-samatia-deck.json`）：第 1 页只讲个人空间与 Mental Reset。该切片被云端冻结表 `cloud/src/lib/tasteUiCopySlicesFreeze.ts` 逐键镜像，故同步更新冻结表中对应 6 个值，`remoteLayerFreezeParity.test.ts` 保持一致。后续页不变。
- 未改 `en.json` / `zh.json` / 冻结 `ja.json`，未提交 `localeSliceModules.js`，未改 `main.js` 或业务逻辑。
- 新增 `src/locales/t128HeroHelpCopyFocus.test.js`：锁定合并后三语三处入口的定位句、两点顺序与品类区分句，并确认免责声明仍在。`co-practice-copy.test.js` 与 `whySamatiaDeckT128CopySync.test.js` 的旧文案断言改为锁定新文案。

## 未做

- 未做浏览器截图走查；未部署官网。本记录不等于人工已验。
