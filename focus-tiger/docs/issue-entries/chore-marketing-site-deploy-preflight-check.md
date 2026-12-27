---
ledger: "#13 官网 twinsology.com 部署前只读静检脚本"
kind: progress
status: 跟进中
updated: 2026-12-28
---

# chore/marketing-site-deploy-preflight-check · 官网部署前静检

基线：origin/develop 22ebfd5dd。分支 chore/marketing-site-deploy-preflight-check。只出本地零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md 已有行。

## 改动

- 新增 `marketing-site/check-site-deploy-preflight.mjs`：纯只读。检查 7 个部署必需文件存在且非空；扫描 HTML（以及 CSS `url()`、站点 JS 的本地 import / `src`）里的本地相对引用，去掉 `?query` 与 `#fragment` 后核对磁盘文件；扫描 HTML/JS（不含 `*.test.js`）确认没有旧终身价残留，并确认 `index.html` 与 `ja.html` 仍有 `$99.99` 与 `Sanctuary Lifetime`；从 `index.html` 抽出可见英文（去掉 script/style/注释，保留 alt / aria-label / title），按官网既有英文守卫词表检查宗教词。Mindful Theater 既有片名（含 “What is Zen?” 两部与 “Satori: The Flash That Changes Everything”）和氛围试听曲目名保留，不改任何现有 HTML/CSS/JS。
- 新增 `marketing-site/check-site-deploy-preflight.test.mjs`：覆盖真实目录通过、缺文件、空文件、带 `?v=` 的断链、旧价残留、缺失 `$99.99 Sanctuary Lifetime`、宗教词残留与既有片名放行、CLI 退出码 0/1。
- 未改 `marketing-site/index.html`、`marketing-site/ja.html` 及其他既有官网文件。

## 用法

    node marketing-site/check-site-deploy-preflight.mjs
    node marketing-site/check-site-deploy-preflight.mjs --dir <siteDir> --json

全部通过退出 0，任一失败退出 1。
