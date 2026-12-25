---
ledger: 官网首屏 Hero 在 Mac 宽屏 1440×900 免滚动看到主 CTA 与 3 个信任标签
kind: progress
status: 跟进中
updated: 2026-12-25
---

# fix/marketing-hero-above-fold-1440x900 · 官网首屏宽屏折叠线

状态：**跟进中**（未标已验）。基线 `origin/develop` `81bac79cbd380ce3148926dba472e94580117d83`。分支 `fix/marketing-hero-above-fold-1440x900`。只出本地 bundle，未 push、未开 PR、未合。不改 ISSUE_LEDGER.md 已有行。

## 问题

`#2598` 官网 P0 之后，Mac 宽屏 `1440×900` 下首屏 Hero 仍是单列堆叠：英文页主 CTA `Get early access` 底部约 y=1090，3 个信任标签底部约 y=1137；日文页主 CTA `早期アクセスを申し込む` 底部约 y=907。都落在 900px 折叠线以下。

## 改动

- 只改 `marketing-site/styles.css`：在 `min-width: 1024px` 下，Hero 改为左右两栏——左侧是小老虎 Yin，右侧依次是品牌、标题、宣言、核心价值句、说明、主 CTA 与信任标签。页面容器在宽屏放宽到 `min(66rem, 100%)`，Hero 之后的各区块仍限制在原来的 `42rem`，下方排版不变。
- `1024px` 以下（平板、手机）保持原来的单列堆叠，实测 768×1024 与 390×844 的坐标与改前一致。
- 未改任何文案：英文主 CTA 仍为 `Get early access`，日文主 CTA 仍为 `早期アクセスを申し込む`。未加入 `.dmg` 链接，未写 completely private。
- `marketing-site/responsive-contract.test.js` 增加两条契约：宽屏两栏规则存在且窄屏仍为堆叠；主 CTA 文案不变、无 `.dmg`、无 completely private、英文页信任标签为 3 个。

## 实测（Chromium，1440×900）

- 英文页：主标题 `Samatia™` 底部 y≈144，宣言底部 y≈270，核心价值句底部 y≈367，主 CTA 底部 y≈794，3 个信任标签底部 y≈841。
- 日文页：主标题底部 y≈144，宣言底部 y≈272，主 CTA 底部 y≈611。日文页 `ja.html` 目前没有 `.hero-trust-badges`（`#2598` 只在英文页加了 3 个信任标签），本刀不新增日文文案。

## 未做

- 未改 `focus-tiger/src/**`、HTML 文案、ISSUE_LEDGER、TEST_TRACKER。
- 未给日文页补信任标签；是否补、用什么日文文案待 PO 决定。
- 模拟测试不等于人工已验。
