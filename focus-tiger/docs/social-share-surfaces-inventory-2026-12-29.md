# Samatia 欧美主流社交媒体一键分享 · 全功能面盘点报告（2026-12-29）

- **核对基准**：`/workspace/samatia-develop`，`develop` HEAD `aa6ff1768`（2026-12-29 11:49 北京时间）
- **核对结论**：历史 Brief（`task-growth-content-pack-decision.md`、`task-journey-daily-card.md`）明确记录 `Save image` 原本就是为了让用户把纪念图发到社媒，当时只是暂未做一键分享。当前仓库**尚无任何 PDF/SVG 导出或打印能力**；共有 **9 类现有出图入口 + 1 类自定义仪式链接** 最适合首批直接接入统一社媒一键分享组件。

---

## 一、首批直接接入（9 类现有出图入口 + 1 类自定义仪式链接 = 10 处）

底层第 1、2、3、5、6、8、9 类共用 `downloadCanvasPng`（`focus-tiger/src/core/dailyZenQuote.js:519`），可统一抽出「返回 Blob / Canvas」并挂载同一套离线社媒分享弹层/工具栏（X / LinkedIn / Reddit / Threads + Instagram 4:5 + 保存高清 PNG / 复制图片 + 默认关闭的可选轻页脚 `Made with Samatia · twinsology.com`）。

| 序号 | 功能面 | UI 入口 | 源码位置 | 现状格式 | 接入要点与顺手发现的问题 |
|---:|---|---|---|---|---|
| **1** | **旅程日卡 Journey Daily Card** | `⋯ → Records → Journey log` 每条练习旁 | `src/ui/JourneyLogUI.js` / `src/core/journeyDailyCard.js` | PNG `720×960` | 含日期、分钟、静语，不含日记文字；保留原有保存按钮，Instagram 另排 4:5 防裁字 |
| **2** | **静默画卷 Mindfulness Scroll** | `⋯ → Records → Yin's Collections → Memory scroll` | `src/ui/FocusCoinsPanelUI.js` / `src/core/mindfulnessScroll.js` | PNG `720×1280` | 阶段/年度回顾最契合 LinkedIn；**注意分享预览不得触发写入本地保存历史** |
| **3** | **阿寅珍藏器物卡 Piece Card** | `⋯ → Records → Yin's Collections` 已获得器物 | `src/ui/FocusCoinsPanelUI.js` / `src/core/collectionPieceCard.js` | PNG `1080×1350` | 天然 4:5，直接适配 4 大平台 + Instagram |
| **4** | **同行珍藏 Keepsakes** | `⋯ → Records → Practice marks` / 请茶 / Sanctuary 解锁页 | `src/ui/PracticeMarksPanelUI.js`、`idleBadgePackButtons.js`、`TipJarUI.js`、`SanctuaryUnlockUI.js` | 原始 PNG | 保留原图保存，并增加带珍藏的 4:5 合成纪念卡分享 |
| **5** | **芥子须弥纪念印 & 静思典藏印** | `⋯ → Quiet gifts → Mustard Seed · Sumeru` | `src/ui/MustardSeedSealCardUI.js` / `src/core/saveMustardSeedSealImage.js` | PNG `1080×1350` | **发现隐蔽缺陷**：静思典藏印（`ca-01-…`）复用此卡但导出函数只查芥子须弥列表，接入时需先修好 |
| **6** | **今日静语 A Quiet Line** | `⋯ → Quiet gifts → A Quiet Line` | `src/ui/DailyZenQuoteCardUI.js` / `src/core/dailyZenQuote.js` | PNG `1080×1350` | 天然 4:5，最适合日常发 X / Threads / Instagram |
| **7** | **壁纸 Wallpapers** | `⋯ → Quiet gifts → Wallpapers` | `src/ui/DigitalWallpapersCardUI.js` / `src/core/saveDigitalWallpaper.js` | 原图 PNG（5 张） | 保留原壁纸下载，Instagram 另出 4:5 版；同步更新旧验收 `SCENARIO_TESTS.md` U3-9 与 7 处 “not social share” 旧注释 |
| **8** | **静修空间纪念明信片 Quiet Room Postcard** | 练习结束 Reflection 页 + My Practices 导入预览 | `src/ui/quietRoomPostcardSheet.js` / `quietRoomPostcardExport.js` | PNG `1600×1000` | 已有预览弹层，最适合改造成统一分享预览；**现有 `twinsology.com` 页脚默认开启，需统一改为默认关闭** |
| **9** | **已购艺术品纪念卡 Art Collection Chosen Piece Card（限定预览合成卡）** | `⋯ → Quiet gifts → Yin's Art Collection` → `Save image` | `src/ui/ArtCollectionPanelUI.js` / `src/core/artChosenPieceCard.js` | PNG `1080×1350` | 仅接这张合成纪念卡，并**强制改用公开预览图绘制**（严禁接入点击画作下载付费高清原图的入口） |
| **10** | **自定义仪式分享 Custom Rituals / My Practices** | `⋯ → Practice & moments → My Practices → Share` + 官网 `share.html` | `src/ui/CustomRitualsLibraryPanelUI.js` / `customRitualShareClient.js` / `marketing-site/share.html` | 公开链接 + 文案 | 最适合 X / LinkedIn / Reddit / Threads 带链接分享 + 可选仪式卡；**发现问题**：`buildPracticeShareUrl` 用当前页面 origin 拼接，在打包后 Mac App 里可能拼出 `focus-tiger://app/…`，对外发帖必须统一用 `https://twinsology.com/share.html?practiceShare=…` |

---

## 二、第二批扩展与规划中的新功能面

1. **`Personal Growth Portfolio`（My Journey / My Year of Becoming）**：仓库目前尚无文档或代码占位；立项开发时直接复用上述统一社媒分享组件，并在此补齐本机离线矢量 PDF 生成。
2. **已存在但目前仅展示、未做存图的荣誉纪念物**：
   - 共修赠画 `CoPracticeGiftArtCardUI.js`（文案切片里已有 `Save image` 词条但未接线）；
   - 修行纪念印 `PracticeImprintCardUI.js`；
   - 已获得的最高成就 `SupremeKeepsakeShelfUI.js`、扩展珍藏器物 `KeepsakeArtifactSeriesShelfUI.js`、59 件瓷器 `PorcelainCollectionShelfUI.js`（未获得项禁止分享）。
3. **Records 统计摘要类（不含私密文字）**：7 日热力图（`WeeklyPracticeHeatmap.js`）、Practice Paper / Growth Journey 时长摘要（默认绝不带入私密日记与自评文字）。

---

## 三、明确排除、禁止接入社媒一键分享的导出功能

- **完整练习数据明文 JSON 备份 & 加密云备份**（`LocalPracticeDataUI.js`、`practiceBackupLocalIo.js`）
- **脱敏统计 JSON**（`RetentionTelemetry.js`）
- **付费艺术品高清原图**（`ArtCollectionPanelUI.js:376-403`）及**请茶谢礼高清图**（`teaGiftHd.js`）
- **单条自定义仪式 `.samatia-practice.json` 导入导出文件**（公开分享走可撤销链接）
- **日历提醒 `.ics` 文件**（`icsReminderExport.js`）
- **所有私密日记、反思原文、Inner Mirror、Thought Drop 对话、危机求助记录与阿寅记忆**（默认 100% 私密，危机态绝不引导公开分享）
- **Focus Circle 6 位私人暗号 / 旁座 8 位码**（最多 8 人私人小圈，不建议默认公开转发暗号）

---

## 四、技术收口提示
- 桌面端 `desktop/ipcGuard.js:93` 已允许 `desktop:open-external` 打开 `https://` 外链，但 **Electron 桌面端剪贴板写入高清 PNG（`navigator.clipboard.write` / Electron `clipboard.writeImage`）** 需在 Mac 真机上实测确认一次，确保点按钮后 `Cmd+V` 100% 稳定贴图。
