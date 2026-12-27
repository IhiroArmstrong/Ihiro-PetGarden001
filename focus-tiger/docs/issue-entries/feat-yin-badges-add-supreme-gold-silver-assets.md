---
ledger: 入库至尊金、至尊银两枚徽章透明底 PNG
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/yin-badges-add-supreme-gold-silver-assets

分支 `feat/yin-badges-add-supreme-gold-silver-assets`，基线开工时 `origin/develop` @ `78be64aad`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

将两枚至尊成就徽章原图入库为与现有 Yin medallion 一致的 1024×1024 透明底 PNG。原图带外围浅色毛边；处理时去掉与外部连通的浅色毛边，边缘做约 1.5px 软抗锯齿，并把半透明边缘的颜色换成内侧金属色，避免白边。

## 本支改动

- 新增 `focus-tiger/public/ui/support/yin-badges/yin-medallion-supreme-gold.png`（1024×1024，8-bit RGBA）。
- 新增 `focus-tiger/public/ui/support/yin-badges/yin-medallion-supreme-silver.png`（1024×1024，8-bit RGBA）。
- 徽章居中，四周留约 2.5%–3% 呼吸边。不改现有徽章文件，不接线到展示逻辑。

## 验证

- 成品为 1024×1024、8-bit RGBA，四角 alpha 为 0。
- 浅米色与深炭灰底上的对照预览仅留在共享电脑 `/workspace/badge-intake-1227/supreme-badges-preview.png`，不入库。
- `docs:check`、`tasks:check` / `queue:check` 与 `check:bundle-prepush` 见出包回执。
