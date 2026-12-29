---
ledger: T74 P2 / T75 P2 · 日中画布禁则、品牌印章文案与官网日文断行
kind: fix
status: 待合入
updated: 2026-12-29
---

# T74 / T75 日中折行、品牌印章与官网日文断行（2026-12-29，UTC+8）

分支 `fix/ja-quiet-line-wrap-and-marketing-ja-breaks`，基于 `5802dffb3645b62e308c42aa5e6b2b55e8598464`。

## 原始问题

- T74 P2：Quiet Line 画布折行时，日文 / 中文标点可能单独落在下一行行首；导出印章仍残留 `Walking the Yin Way. · Samatia` / `寅の道を歩む。 · Samatia`。
- T75 P2（#2806）：官网日文页在 1440×900 下出现「一回きりの買い / 切りです。」、「サブスクリプシ / ョン」，以及 companion / Mindful Theater 区「す。」孤字换行。

## 修改

- `wrapCanvasText` 增加日中禁则处理：禁止出现在行首的标点与前一个字一起移到下一行；极窄时保留在当前行。同时避免开括号留在行尾。英文按词折行保持不变。
- 新增独立文案切片 `src/locales/slices/brand-seal-copy.json`，三语印章改为：
  - EN：`Quiet moments worth keeping. · Samatia`
  - JA：`心に残したい、静かなひととき。 · Samatia`
  - ZH：`留住值得珍藏的安静时光。 · Samatia`
- 两个切片不能拥有同一个键，因此从 `samatia-display-name.json` 移出 `BRAND_YIN_WAY_SEAL`。`brandYinWaySeal.js` 直接读取新切片，并兼容旧译文与缺失译文。冻结主 JSON 与 `localeSliceModules.js` 未提交修改。
- `marketing-site/ja.html` 与 `styles.css` 为关键短语增加不可拆分包裹，扩展日文正文的严格断行，并为平板宽度的日文定价卡增加可用文字宽度；页面文字不变。
- 补充对应回归单测。定价文案测试仅移除用于排版的包裹标签后继续检查原文。

## 验证

- 双 Node（v24.24.0 / v20.20.2）定向单测、调用方测试及官网全部单测。
- Linux 无头 Chromium 检查 `marketing-site/ja.html`：1440×900 下定价卡为「一回きりの / 買い切りです。」；创始人手记的「サブスクリプション」完整；companion 与 Mindful Theater 不再出现「す。」孤字换行。另检查 320–1440px 多档宽度，受保护短语无拆分、无横向溢出。

## 残留与边界

- `focus-tiger/src/core/saveMustardSeedSealImage.js` 属于其他待合入修改，本刀未改。其正式保存路径通过 `resolveBrandYinWaySeal` 获取新印章；仅在直接调用渲染函数且未传 footer 时，仍保留旧的硬编码兜底。冻结主 JSON 中的旧底稿也仍保留，但已被合并切片覆盖。因此整体记录为部分修复。
- 未在 Mac 真机验证。未 push、未开 PR、未标已验。未改 `ISSUE_LEDGER.md`。
