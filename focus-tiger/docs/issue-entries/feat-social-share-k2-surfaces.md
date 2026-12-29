---
ledger: "#30 欧美主流社交媒体一键分享 K2 · 第一批 5 处展示面接线"
kind: progress
status: 待合入
updated: 2026-12-29
---

# #30 K2 社媒分享接入 · 第一批 5 处展示面 + 剩余 samatia-*.png 文件名统一（2026-12-29，Asia/Shanghai）

分支 `feat/social-share-k2-surfaces`，基线 `origin/develop` @ `5802dffb3645b62e308c42aa5e6b2b55e8598464`。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。不 push、不开 PR。

复用 #30 K1 的 `src/core/socialShare/*` 与 `src/ui/SocialShareSheetUI.js`，沿用 #30 K3 的 `src/ui/` 分享卡构建模式（`src/ui/socialShareK2Surfaces.js`），不引入 `src/core → src/ui` 依赖。全程离线：零云端上传、零第三方 API、零新增 localStorage 键。页脚 `Made with Samatia · twinsology.com` 默认关闭，可手动开启。

## 改动

| 文件 | 说明 |
|---|---|
| `src/ui/socialShareK2Surfaces.js` | 新增：5 处展示面的分享图构建（`renderCanvas({ includeFooter })`）、`samatia-*.png` 分享文件名、暖米毛玻璃 Share 次按钮与珍藏 Share 按钮挂载、K2 文案读取 |
| `src/locales/slices/social-share-k2.json` | 新增三语文案（EN/ZH/JA），由模块直接 import，不改冻结主 JSON 与 `localeSliceModules.js` |
| `src/ui/JourneyLogUI.js` | 旅程日卡：每条练习行在 Save image 旁增加 **Share**；原保存按钮不变；日记行不加分享 |
| `src/core/journeyDailyCard.js` | 保存文件名 `focus-tiger-daily-card-*` → `samatia-daily-card-*` |
| `src/ui/FocusCoinsPanelUI.js` | 静默画卷与已获得器物卡各增加 **Share**；画卷分享只读渲染草稿，不调用保存、不写保存历史 |
| `src/core/mindfulnessScroll.js` | 保存文件名 `focus-tiger-mindfulness-scroll-*` → `samatia-mindfulness-scroll-*` |
| `src/core/collectionPieceCard.js` | 保存文件名 `focus-tiger-collection-piece-*` → `samatia-collection-piece-*`；保留 #2873 的 `YIN_COIN_PIECE_CARD_FOOTER` 文案 |
| `src/ui/idleBadgePackButtons.js` | 新增 `openKeepsakeSocialShare`：打开统一分享面板，分享 4:5 暖宣纸珍藏卡 |
| `src/ui/PracticeMarksPanelUI.js` / `src/ui/TipJarUI.js` / `src/ui/SanctuaryUnlockUI.js` | 每枚珍藏下方增加 **Share**；点珍藏本身仍保存原图 |
| `src/ui/MustardSeedSealCardUI.js` | 芥子须弥纪念印与静思典藏印（`ca-01-…`）卡片增加 **Share**，复用保存用的画布构建 |
| `src/core/saveMustardSeedSealImage.js` | 保存文件名 `focus-tiger-mustard-seed-*` → `samatia-mustard-seed-*` |
| `src/core/practiceExperienceRegistry.js` | 同步 daily-card / mindfulness-scroll / mustard-seed 文件名前缀登记 |
| 相关单测 | 文件名断言同步为 `samatia-*`；新增 `src/ui/socialShareK2.test.js`（含静默画卷分享预览 0 次历史写入断言） |

## 边界

- 不给备份、统计 JSON、付费高清原图、`.samatia-practice.json`、`.ics`、私密日记/危机记录或 Focus Circle 邀请码加社媒分享。
- Share 按钮为暖米毛玻璃次按钮（`buttonStyles.js` 的 `SECONDARY_BTN_*`）；分享面板本身沿用 K1 的暖赭金主按钮 / 暖米毛玻璃次按钮。
- `docs/TEST_TRACKER.md` 中历史手工测试行仍记录旧 `focus-tiger-*.png` 文件名，本次未改历史行。
- Electron 桌面端剪贴板写 PNG 仍需 Mac 真机确认一次。
