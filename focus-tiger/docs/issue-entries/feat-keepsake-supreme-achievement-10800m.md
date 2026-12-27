---
ledger: "#26 最高成就珍藏：累计真实修炼 10,800 分钟且进入 integrated 长期同行阶段，挂载金银双徽章"
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/keepsake-supreme-achievement-10800m

分支 `feat/keepsake-supreme-achievement-10800m`，基线 `origin/develop` @ `b89b065e4`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 规则（Armstrong 2026-12-27 拍板）

- 金色最高成就珍藏（`supreme_gold`）：累计真实修炼（莲花池 lifetime minutes）≥ 10,800 分钟（180 小时），且成长旅程显示的长期同行阶段为 `integrated`。
- 与连续打卡天数无关；评估函数接受 `streakDays` 但明确忽略。
- 银色对照（`supreme_silver`）：同一对最高成就的银质阶梯，进入 `integrated` 长期同行阶段后呈现，位于金色珍藏之前。只做展示推导，不新增存储键，不改既有纪念印 / Sanctuary 徽章发放。

## 本支改动

- 新增 `focus-tiger/src/core/supremeKeepsake.js`：纯评估 `evaluateSupremeKeepsake`、只读 `resolveSupremeKeepsake`、素材路径常量。
- `focus-tiger/src/core/practiceImprint.js`：末尾薄接线，转出最高成就珍藏评估；纪念印存储键与发放逻辑不变。
- 新增 `focus-tiger/src/ui/SupremeKeepsakeShelfUI.js`：毛玻璃小卡，金银图并排，原图本色（无压暗滤镜）；未达成时显示温和进度与阶段说明。
- `focus-tiger/src/ui/FocusCoinsPanelUI.js`：在 Yin's Collections 的 Practice imprints 标签末尾追加该卡片。
- 新增切片 `focus-tiger/src/locales/slices/supreme-keepsake.json`（EN 用 Keepsake / Keepsakes；ZH 用同行珍藏 / 成长珍藏；JA 用纪念の品）。不改 en/ja/zh.json，不提交 `localeSliceModules.js`。
- 新增单测 `src/core/supremeKeepsake.test.js`、`src/ui/supremeKeepsakeShelfUi.test.js`。
- 引用已入库素材 `public/ui/support/yin-badges/yin-medallion-supreme-gold.png` 与 `yin-medallion-supreme-silver.png`（#2750），本支不改图片。

## 验证

- 双 Node v24.24.0 / v20.20.2 定向单测：边界 10799 / 10800、非 integrated 不发放、streakDays 0 仍发放、文案与素材路径、纪念印存储键不变。
- 1440×900 `/?product=1`：打开珍藏面板 Practice imprints，金银图 `complete && naturalWidth 1024`，filter none，0 console.error，0 pageerror。
