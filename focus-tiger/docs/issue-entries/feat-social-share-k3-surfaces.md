---
ledger: "#30 欧美主流社交媒体一键分享 K3 · 第二批 5 处展示面接线"
kind: progress
status: 待合入
updated: 2026-12-29
---

# #30 K3 社媒分享接入 · 第二批 5 处展示面（2026-12-29，Asia/Shanghai）

分支 `feat/social-share-k3-surfaces`，基线 `origin/develop` @ `dbaa3861d0b80110fb3033fae556b3297ebf1288`。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。不 push、不开 PR。

复用 #30 K1 的 `src/core/socialShare/*` 与 `src/ui/SocialShareSheetUI.js`。全程离线：零云端上传、零第三方 API、零新增 localStorage 键。页脚 `Made with Samatia · twinsology.com` 默认关闭，可手动开启。

## 改动

| 文件 | 说明 |
|---|---|
| `src/ui/socialShareK3Surfaces.js` | 新增：5 处展示面的分享卡构建（`renderCanvas({ includeFooter })`）、`samatia-*.png` 分享文件名、公开仪式链接归一化、K3 文案读取 |
| `src/locales/slices/social-share-k3.json` | 新增三语文案（EN/ZH/JA），由模块直接 import，不改冻结主 JSON 与 `localeSliceModules.js` |
| `src/ui/DailyZenQuoteCardUI.js` | A Quiet Line 增加暖米毛玻璃 **Share** 次按钮，打开统一分享面板 |
| `src/core/dailyZenQuote.js` | 保存文件名 `focus-tiger-quiet-line-*` → `samatia-quiet-line-*`；更新旧注释 |
| `src/ui/DigitalWallpapersCardUI.js` | Wallpapers 增加 **Share**，分享 4:5 合成卡；原尺寸壁纸下载不变 |
| `src/core/saveDigitalWallpaper.js` | 更新旧注释（下载逻辑不变） |
| `src/core/digitalWallpapersCatalog.js` | 壁纸下载文件名 → `samatia-wallpaper-*.png` |
| `src/ui/quietRoomPostcardSheet.js` | 明信片弹层增加 **Share**，打开统一分享面板；沿用明信片自身的页脚选择（默认关闭） |
| `src/ui/ArtCollectionPanelUI.js` | 已拥有并选中画作时显示 **Share**，只用公开预览 `sheet.previewSrc` 合成纪念卡；付费高清原图下载入口未改 |
| `src/core/artChosenPieceCard.js` | 纪念卡保存文件名 → `samatia-art-piece-*.png` |
| `src/ui/CustomRitualsLibraryPanelUI.js` | 链接分享成功后，分享链接行出现 **Share to social**，打开统一分享面板，附公开链接 `https://twinsology.com/share.html?practiceShare=…` 与简洁练习卡；Focus Circle 句子与 `.samatia-practice.json` 不加社媒分享 |
| `src/core/practiceExperienceRegistry.js` | 同步 quiet-line / wallpaper / art-piece 文件名前缀登记 |
| `marketing-site/share.html` | 补 OG / Twitter 卡片 meta（Samatia 品牌），落地页内容不变 |
| `docs/SCENARIO_TESTS.md` / `docs/SCENARIO_TESTS_GWT.md` | U3-8 文件名改为 `samatia-wallpaper-*.png`；U3-9 由「禁止一键社交分享」改为记录 K3 的用户主动 Share 面板 |
| 相关单测 | 文件名断言同步为 `samatia-*`；新增 `src/ui/socialShareK3.test.js` |

## 边界

- 不给备份、统计 JSON、付费高清原图、`.samatia-practice.json`、`.ics`、私密日记/危机记录或 Focus Circle 邀请码加社媒分享。
- 付费高清原图下载文件名 `focus-tiger-art-<sheetId>.png` 保持原样（不触碰该入口）。
- 按钮沿用既有暖米毛玻璃次按钮样式；分享面板本身沿用 K1 的暖赭金主按钮 / 暖米毛玻璃次按钮。
- Electron 桌面端剪贴板写 PNG 仍需 Mac 真机确认一次。
