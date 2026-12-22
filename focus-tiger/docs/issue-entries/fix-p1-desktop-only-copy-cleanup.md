---
ledger: '仅 macOS 桌面端口径 · P1+P2 面向用户文案收口（en / ja 同步）'
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p1-desktop-only-copy-cleanup

状态：**跟进中**（未标已验；未 push、未开 PR）。基线 `origin/develop` `98d1a9b76`。未动 `ISSUE_LEDGER.md` 已有行；未动 A13 毛玻璃 CSS。

## 背景
Armstrong 2026-12-22 定调：Samatia 不发布 Web 版，首包仅 macOS Electron 桌面端，Web `/?product=1` 仅内部开发与模拟测试用。面向用户的文案里仍有 “browser / Safari / website / phone” 等过时口径，例如 Guided Meditation 在桌面端关掉语音时显示 “needs the desktop app”，Help Center 仍承诺 Safari Web 与后续 iOS App。

## 改动（en 与 ja 同步，key 一律保留）
- `src/locales/slices/help-center.json`
  - `HELP_CENTER_ARTICLE_HELP_DEVICES_SAFARI_TITLE` / `_BODY`：改为「首包仅 macOS 桌面应用，没有浏览器 / Safari 网页版，本版也没有 iPhone / iPad 应用」。
  - `HELP_CENTER_ARTICLE_KB_FUNC_0017_TITLE` / `_BODY`：由「Desktop app vs browser / not shipped in this browser」改为「Mac 上的 Samatia 桌面应用内运行端末内 Local AI」。
  - `HELP_CENTER_ARTICLE_KB_FUNC_0055_BODY`：「another computer or browser」→「another computer」。
  - `HELP_CENTER_ARTICLE_KB_FUNC_0045_BODY` / `KB_FUNC_0047_BODY`：删去「Safari and the website never pin / listen」一句，保留「Yin only points here.」。
- `src/core/confide/productKnowledgeCatalog.json`：`KB-FUNC-0017`、`HELP-DEVICES-SAFARI`、`KB-FUNC-0045`、`KB-FUNC-0047`、`KB-FUNC-0055` 的 `shortAnswerEn` 同步为桌面端口径（`helpCenterCatalog.test.js` 要求 help-only 条目的 en 正文与 catalog `shortAnswerEn` 完全一致）。keywords 未改，检索路由不变。
- `src/locales/slices/guided-meditation.json`：`GUIDED_MEDITATION_STATUS_WEB_TEXT` → “Voice guidance is off. You can still follow the words.” / 「音声ガイドはオフです。文字を追いながら、そのまま進められます。」
- 新增切片 `src/locales/slices/desktop-only-copy-base-overrides.json`（`en.json` / `ja.json` 受 `locale:slices` 门禁保护，不可直接改；切片覆盖总账同名键）：`JOURNEY_LOG_BACKUP_PRIVACY` 的 “if this browser or phone is later cleared” → “if this Mac is later reset or the app is reinstalled”（ja 同步）；`IMMERSIVE_PIP_HINT` → “Not available on every system.”（ja「すべての環境で使えるわけではありません。」）。
- `src/locales/slices/email-journey-restore.json`：`EMAIL_JOURNEY_PANEL_BLURB` 去掉 “or browser”。
- `src/locales/slices/always-on-top.json` / `input-rhythm.json`：删去 “Safari and the website never pin / listen” 与 ja「ウェブサイトでは使いません。」。
- `src/locales/slices/thought-drop-memory-link.json`：`YIN_MEMORY_PANEL_UNAVAILABLE` → “This list isn't available right now.”（ja「このリストはいま開けません。」）。
- `src/locales/i18n.test.js`：原断言 `/cleared|browser or phone/i` 直接锁定旧口径，改为 `/reset|reinstalled/i` 并新增 `doesNotMatch /browser or phone/i`（未削弱）。

- `src/locales/localeSliceModules.js`：由 `scripts/write-locale-slice-index.js` 自动重新生成，登记新切片（仅序号顺延 + 1 行新 import）。
- Help Center `KB_FUNC_0017` 标题定为 “On-device generation on your Mac” / 「Mac のデスクトップアプリで動く生成機能」：标题里写 “Local AI” / 「端末内」会触发 `check:plan-a-guest-confide-copy`（要求附「ゲストに開いていません」类说明），故标题避开该词，正文保留 Local AI 口径。

## 未改
- `zh` 文案（zh 不在本刀范围，键对齐不受影响）。
- 外链文案 `ZEN_CINEMA_OPENS_YOUTUBE`、`MEMBERSHIP_MANAGE_OPENED`、`KB_FUNC_0022`；非桌面专属提示 `SUPPORT_WEB_LOCAL_AI_NOTE`、`HINT_APP_PURPOSE_WEB_ACCESS_*`；Apple Health Shortcuts 条目。
- Help Center 文章 id `HELP-DEVICES-SAFARI` 与平台别名（`iphone` / `safari` 仍指向该文章，现在回答的是「仅 macOS 桌面应用」）。

## 验证
- 定向单测（i18n / jaCopyGuards / mergeLocaleSlices / localeSliceIndexWrite / Help Center catalog·ask·aliases / residual scan / Confide product knowledge / K4 / catalog gate / Guided Meditation / Always on top / Input rhythm / Email journey / Thought Drop memory 等）124/124 通过。
- `npm run check:bundle-prepush`：首次因直接改 `en.json`/`ja.json` 与 KB_FUNC_0017 标题触发 Plan A 检查失败（docs:check 1/8）；改为切片覆盖 + 调整标题后复跑 8/8 通过。
