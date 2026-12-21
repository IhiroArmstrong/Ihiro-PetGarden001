---
ledger: 官网 Growth Journey 品牌大小写 Focus tiger → Focus Tiger（EN + JA）；英文页中文段落待确认是否有意双语
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/marketing-site-en-copy-and-brand-case · 官网 Growth Journey 品牌大小写统一

基线：origin/develop 16e75567f。分支 fix/marketing-site-en-copy-and-brand-case。只出本地零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md 已有行。

## 改动

| 文件 | 行 | 前 | 后 |
|---|---|---|---|
| marketing-site/index.html | 206 | `Focus tiger (Samatia)` | `Focus Tiger (Samatia)` |
| marketing-site/index.html | 213 | `Focus tiger (Samatia)`（中文引导段） | `Focus Tiger (Samatia)` |
| marketing-site/ja.html | 144 | `Focus tiger（Samatia）` | `Focus Tiger（Samatia）` |

正式写法依据：同站各页文件头注释与 favicon aria-label 均为 `Focus Tiger`；契约测试无对 `Focus tiger` 的字符串断言。

## 未改：英文首页 Growth Journey 中文段落

index.html 的 Growth Journey 区块除英文引导段外，还有 1 个 `div.growth-journey-lang[lang="zh"]` 中文引导段，以及五个阶段各自英文段后紧跟的 `p[lang="zh"]` 中文段（共 6 处 lang="zh"）。这些内容由 46e71cb2f / PR #2062「Add Growth Journey five-stage explanations (en/zh/ja)」加入，提交说明写明 “Publish PO-approved stage copy … marketing pages”，且官网没有独立中文页，因此中文很可能是有意放在英文页上的 zh 文案，而非误混入。每段中文都紧跟同义英文段，若“改成英文”会重复英文内容。是否移除中文段需 Armstrong 拍板，本刀未动。

## 闸门

- marketing-site：node --test *.test.js（analytics / responsive / slice0 / www-redirect）→ 46 条，45 通过，1 失败：analytics-contract.test.js:78「all 5 pages load ./analytics.js before </body> and keep viewport meta」，断言期望 viewport 为 `width=device-width, initial-scale=1`，而页面实际为 `..., viewport-fit=cover`。此为 16e75567f 基线既有失败，由 Wave 1 #2379（fix-marketing-analytics-viewport-contract）修测试；本刀未改该测试文件。
- npm run docs:check → OK。
- 未跑浏览器模拟点击；模拟测试 ≠ 人工已验。

## 续修（PR #2389 CI T87-C / T87-D 失败）

PR #2389 CI 中 `samatiaUserFacingResidualScan.test.js` 的 T87-C 与 T87-D 报对外旧品牌名残留：index.html:206、index.html:213、ja.html:144。按 Armstrong 同意的方案，这 3 处 `Focus Tiger (Samatia)` / `Focus Tiger（Samatia）` 直接改为 `Samatia`，段落其余内容与双语结构不变。本提交在 184909bbb 之上 fast-forward 续修，不改写历史。仍待 Armstrong 人工确认，不标已验。
