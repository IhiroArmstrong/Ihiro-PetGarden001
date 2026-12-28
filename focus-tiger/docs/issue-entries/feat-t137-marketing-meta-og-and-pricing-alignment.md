# T137 · 官网 meta/OG 社交分享标题与旧标语对齐 T128 + 官网三档价格口径统一

- 日期：2026-12-28（北京时间）
- 分支：`feat/t137-marketing-meta-og-and-pricing-alignment`
- 基准：origin/develop = `7457918f6`
- 任务：T137
- 状态：已出零冲突绿包，未 push、未开 PR；待 CI 与人工确认，未标已验。未改 ISSUE_LEDGER.md。

## 改动
### `marketing-site/index.html` / `marketing-site/ja.html`
- `<title>`、`<meta name="description">`、`og:title`、`og:description` 统一对齐 T128 新定位：
  - EN：`A personal space on your Mac for mental clarity and inner growth.`
  - JA：`心の静けさと内面の成長のための、Mac の中のパーソナルスペース。`
  - `<title>` 与 `og:title` 形如 `Samatia™ · <定位句>`。
- 原先没有 Twitter 卡片标签，新增 `twitter:card=summary_large_image`、`twitter:title`、`twitter:description`，内容同上。
- Inner Growth 区（约 :92）残留的 `<p class="tagline">Walking the Yin Way?</p>`（EN / JA 均为英文旧句）改为对应语言的 T128 定位句，保留 `class="tagline"` 与既有排版；hero 内 T128 定位句不动。
- 价格区三张卡改为与应用内一致的三档付费口径：
  - Membership：EN `Yin Membership` `$6.99/mo · billed monthly`；JA `阿寅メンバーシップ` `$6.99/月 · 月額`
  - Pro：`Samatia Pro`，EN `$12.99/mo · billed monthly`（原 `About $12.99`）；JA `$12.99/月 · 月額`（原 `約 $12.99`）
  - Lifetime：`Sanctuary Lifetime` `$99.99 · one-time` / `$99.99 · 一回きり`（名称与价格不变）
  - 原「Free to start / 無料で始められる $0」卡的三条说明（核心练习免费、前 3 次本地 AI 回应免费、模型按需下载）原样移到价格网格下方的说明行 `pricing-note pricing-free-start`，保留三列网格与既有锁定文案。
- 未改 `.dmg` 相关内容、下载链接、可访问性属性与 JA `auto-phrase` 断行规则。

### 契约测试
- `marketing-site/slice0-contract.test.js`：原先锁定旧标语存在的断言，改为锁定旧标语已移除且 tagline 位为 T128 定位句；顺序断言改为按 EN / JA 各自的新 tagline 定位，顺序与位置约束全部保留。
- `marketing-site/prelaunch-pricing-privacy.test.js`：三卡断言由「Free to start」改为 Membership 名称，并继续断言「免费开始」说明仍在价格区；新增 `$6.99/mo`（JA `$6.99/月`）断言；`$12.99` 断言兼容 `/mo` 后缀。三卡数量、Lifetime、禁用旧价等断言保留。
- 新增 `marketing-site/t137-meta-og-pricing-alignment.test.js`：锁定 EN / JA 的 title、description、OG、Twitter 文案，旧标语不再出现，三档名称与价格，且页面中月价只允许 $6.99 与 $12.99。
- 未触碰 `marketing-site/responsive-contract.test.js`（含 :72 `.dmg` 守门）。

## 命名说明（待确认）
派单写 Lifetime 档为「Founding Lifetime」。仓库与应用内实际名称是 `Sanctuary Lifetime`（官网部署预检 `check-site-deploy-preflight.mjs` 也以 `Sanctuary Lifetime` + `$99.99` 为 SSOT），且既有盘点文档记录「Founding 终身版」只是早先建议、仓库无对应 SKU。因此本刀保留 `Sanctuary Lifetime` 名称，只统一价格口径；是否改名为 Founding Lifetime 需 Armstrong 拍板。

## 边界
- 未改 `focus-tiger/src/`、冻结 `ja.json` / `en.json` / `zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
- `marketing-site/README.md:52` 仍有一句开发者说明提到旧标语，非访客可见页面，本刀未改。
