---
ledger: 日文官网 ja.html 首屏补齐 #2598 英文页的 3 个信任标签
kind: progress
status: 跟进中
updated: 2026-12-25
---

# feat/marketing-ja-hero-trust-badges · 日文官网首屏信任标签对齐

状态：**跟进中**（未标已验）。基线 `origin/develop` `81bac79cbd380ce3148926dba472e94580117d83`。分支 `feat/marketing-ja-hero-trust-badges`。只出本地 bundle，未 push、未开 PR、未合。不改 ISSUE_LEDGER.md 已有行。

## 问题

`#2598` 在英文官网 `marketing-site/index.html` 的 Hero 主 CTA 下方加了 3 个信任标签（`.hero-trust-badges`：Runs on your Mac / No streak pressure / Free to start）。日文官网 `marketing-site/ja.html` 的同一位置还没有这组标签。

## 改动

- `marketing-site/ja.html`：在 `.cta-row` 之后、`.hero-see-companion` 之前，按英文页相同结构补上：

```html
<ul class="hero-trust-badges" aria-label="始めやすい理由">
  <li>Mac で動作</li>
  <li>連続記録の圧力なし</li>
  <li>無料で始められる</li>
</ul>
```

- 日文主 CTA 仍为 `早期アクセスを申し込む`，链接不变。未加入 `.dmg` 链接，未写「完全私有 / 完全にプライベート / completely private」。
- 样式沿用已有 `.hero-trust-badges`，未改 `marketing-site/styles.css`，未改 `marketing-site/responsive-contract.test.js`（这两份在待推包 `fix-marketing-hero-above-fold-1440x900` 中）。
- 新增独立测试 `marketing-site/ja-hero-trust-badges.test.js`：锁定结构、位置、3 条日文、主 CTA 不变、无 `.dmg`、无绝对隐私措辞。

## 未做

- 未改英文页、样式、产品 `src/`、ISSUE_LEDGER、TEST_TRACKER。
- 未做浏览器截图走查。本记录不等于人工已验。
