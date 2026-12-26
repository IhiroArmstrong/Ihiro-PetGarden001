---
ledger: 官网新增自定义仪式公开分享落地页（marketing-site/share.html，只读预览 + Open in Samatia + 复制分享码）
kind: progress
status: 待合入
updated: 2026-12-26
---

# 官网自定义仪式分享落地页（2026-12-26，Asia/Shanghai）

分支 `feat/marketing-site-ritual-share-landing-page`，基线 `origin/develop` @ `e5e83e7d6`。不改 `ISSUE_LEDGER.md`。零 Playwright / 零 `npm install`。未 push、未开 PR。未标已验，待 Armstrong 验收。

## 背景

用户把自创仪式分享给还没装 Samatia 的朋友时，官网没有公开落地页，朋友在浏览器里看不到练习内容，也不能唤起 App。本刀在 `marketing-site/` 新增只读落地页。

## 新增文件

| 文件 | 说明 |
|---|---|
| `marketing-site/share.html` | 落地页。链接既有 `./styles.css`，页内少量独立样式；`noindex, nofollow`；`no-referrer` |
| `marketing-site/share.js` | ES module：参数解析、`?api=` 白名单、只读 GET、展示模型、温和错误文案、DOM 渲染；纯函数导出供 Node 单测，浏览器里自动启动 |
| `marketing-site/share.test.js` | 30 条单测 |
| `focus-tiger/docs/issue-entries/feat-marketing-site-ritual-share-landing-page.md` | 本记录 |

未改 `marketing-site/` 任何既有文件，未改 `focus-tiger/src/**`、`cloud/**`、`desktop/**`。

## 行为

- 入口：`/share.html?practiceShare=<id>`、`/share?practiceShare=<id>`（Cloudflare Pages clean URLs），兼容 `?id=`；`practiceShare` 优先。
- 分享码校验与 `CUSTOM_RITUAL_SHARE_ID_RE` 一致：`/^[A-Za-z0-9]{10,32}$/`，先 trim。
- 默认 API：`https://focus-tiger-cloud.ihiro.workers.dev`（`DEFAULT_CLOUD_API_BASE_URL`）。`?api=` 仅在同源、生产白名单、或 `http://localhost` / `http://127.0.0.1` 时生效；外部域名、`javascript:`、带凭据的 URL 一律回落默认。
- `GET <api>/api/custom-ritual-shares/<id>`，12 秒超时，`Accept: application/json`，`credentials: omit`，`redirect: error`。成功响应形状为 `{ kind, shareVersion, ritual: { schemaVersion, title, locale, ambientSoundId, steps } }`。
- 渲染只用 `createElement` + `textContent`，不用 `innerHTML`。标题、步骤文本去掉尖括号与控制字符并截断；非有限时长回落默认；0 步、超过 12 步、未知步骤类型判为无法展示。
- 动作：Open in Samatia → `focus-tiger://app/?practiceShare=<id>`；Copy share code → 复制分享码（剪贴板 API + textarea 回退），提示粘贴到桌面端「Import shared practice」；Download Samatia for Mac → `./`（首页目前没有独立下载锚点，首屏入口是 Get early access，README 写明在有公开下载地址前不承诺下载链接）。
- 异常：缺参、非法码、404/已撤回、429、5xx、离线、超时、畸形 JSON 都显示温和英文文案，不暴露原始错误、HTTP 状态、堆栈或内部地址。临时失败且分享码有效时仍保留复制与打开动作。始终保留回官网链接。

## 已知限制（不在本刀范围）

- 浏览器跨域读取依赖云端 `ALLOWED_ORIGIN(S)` 是否包含官网来源（`https://samatia.net` / `https://twinsology.com`）。若未包含，页面会显示温和的「暂时无法加载」，复制分享码仍可用。需部署侧核对，本刀不改云端。
- 未做浏览器模拟点击；仅 Node 单测（含极简 DOM 桩）。

## 结果

- `node --test marketing-site/*.test.js`：Node 24 与 Node 20 均 86/86 通过，0 skipped（其中新增 `share.test.js` 30 条）。
