# Task Brief · Marketing B2 — 官网访问统计（手机占比 + 来源 + 只读看板）

> **实施顺序**：**B1** [`task-marketing-b1-responsive.md`](task-marketing-b1-responsive.md) → **B2**（本 Brief，**赶在官网上线 / 大规模投放前合入**）→ **B3** [`task-mobile-b3-landing-gate.md`](task-mobile-b3-landing-gate.md)（App gate 上报 `gate_*` 事件，**依赖本 Brief**）。  
> **性质**：`marketing-site/` 静态分析片段 + 隐私页更新 + CSP；**不进** App 本体。  
> **权威交叉**：[`task-marketing-site.md`](task-marketing-site.md) · `PRIVACY_NOTICE.md` · `marketing-site/privacy.html`。

## 建议实施模型

| 项 | 口径 |
|---|---|
| 档位 | **L2** |
| 模型 | **Grok 4.7 (Medium)** |

---

## 0. 大白话

在官网上加隐私友好的访问统计：能看手机占比、流量从哪来、活动链接效果；本地预览不上报；看板链接不进公开仓库；为 B3 手机门备好三个无个人信息的自定义事件名。

---

## 1. 工具选型（拍板前核对）

| 首选 | **Plausible** |
|---|---|
| 理由 | 无 cookie、通常免同意横幅、自带设备/来源/UTM、自定义事件、**只读分享链接** |
| 实施前 | **核对当前价格与月度额度**（记录在 PR 描述，不写密钥） |
| 备选 | **自托管 Umami**（若 Plausible 成本/合规不满足）；PR 描述须写清取舍，PO 拍板 |

**明确不做**

- Meta / Google Ads **像素**、跨站用户级追踪、指纹识别  
- 把脚本接入 `focus-tiger/src` 或 Electron  
- 在分析载荷中带 **邮箱、姓名、精确 ID** 等 PII

---

## 2. 接入范围

- **全部** `marketing-site/` 页面（`index.html`、`ja.html`、`privacy.html`、`wellness.html`、`404.html`）共用一段可维护的嵌入（建议单文件 `analytics.js` 或构建前 include，避免五处复制漂移）。  
- 按需更新 [`marketing-site/_headers`](../../../marketing-site/_headers) **CSP**（`script-src` / `connect-src` 放行 Plausible 或 Umami 域名；保持 `nosniff` 等现有头）。  
- **环境变量**（或 Pages 构建时注入）控制：  
  - 生产域名才加载脚本  
  - `localhost` / 预览 / PR 预览 **不上报**（或不插脚本）

---

## 3. 只读看板与密钥

- Plausible **shared link**（或 Umami 只读仪表）URL → 写入 **私有文档** 或团队密钥库（1Password / Cloudflare 备注等）。  
- **禁止** 明文写进公开 git 仓；PR 只写「已存入 XXX 位置」。

---

## 4. 固定自定义事件（全站 + B3 共用命名）

仅带 **非个人** 属性（示例：`page` / `lang` / `device_type` / `utm_campaign` 聚合维度）。**严禁** 把邮箱、IP、用户 ID 放进事件 props。

| 事件名 | 用途 | 首包谁发 |
|---|---|---|
| `download_click` | 用户点下载 / 获取 App CTA | 营销站（B1 改过 CTA 后） |
| `gate_shown` | 手机 App 引导门展示 | **B3**（本 Brief 只埋约定与文档） |
| `gate_email_submitted` | 提交「发下载链接到邮箱」 | **B3** |
| `gate_waitlist_joined` | 提交 iPhone 候补 | **B3** |

B2 PR：在营销站实现 `download_click`；为 B3 在本文档与 Plausible 后台 **预注册** 事件名（可在 B3 PR 再发后三类 gate 事件）。

---

## 5. UTM 命名规范（投放用）

在 Brief / 运维备忘中固定口径（示例，可在 PR 增 `marketing-site/docs/utm.md` 若需要）：

| 来源 | 建议 `utm_source` | `utm_medium` 示例 |
|---|---|---|
| Product Hunt | `producthunt` | `social` |
| Reddit | `reddit` | `social` / `community` |
| 邮件 | `email` | `newsletter` |

`utm_campaign`：小写 kebab-case，含发布批次（如 `mac-launch-2026-q1`）。**禁止** 在 UTM 里塞邮箱或用户 id。

---

## 6. 隐私与文案

- 同步更新 **`marketing-site/privacy.html`**（EN/JA 各述分析项、无 cookie 口径、第三方处理器名、数据保留概览）。  
- 交叉核对 `PRIVACY_NOTICE.md` / App 内说明：**营销站访问统计** 与 **App 练习数据** 分述，不混为一谈。

---

## 7. 测试纪律

| 项 | 口径 |
|---|---|
| Runner | Playwright **`--project=chromium`** |
| 用例 | 生产构建或 `?analytics=1` 类开关：**脚本加载** + `connect` 打到分析域；开发默认：**不加载** |
| 载荷审计 | 拦截分析请求 body / query：**断言无邮箱模式、无 `@` 用户标识** |
| 禁止 | 不跑全量 E2E 作本 PR 唯一门禁 |

---

## 8. 与 B1 / B3 的接口

| 刀 | 接口 |
|---|---|
| B1 | CSP 变更 **不** 在 B1 做；B1 完成后 B2 改 `_headers`。下载 CTA 行为变更后 `download_click` 绑在最终选择器上。 |
| B3 | App 内 gate 调同一 Plausible 域 + 三事件名；属性仅 `lang` / `form` / `outcome` 等枚举，**无 PII**。 |

---

## 9. 冲突扫描

- **Stay in touch**：分析 **不** 替代 Newsletter KV；不读 App localStorage。  
- **付款 / Support FAB**：无交集。  
- **PRINCIPLES**：无 FOMO 像素、无 retargeting。

**结论**：无产品路径冲突；须 PO 确认 Plausible vs Umami 与隐私页措辞。

---

## 10. 验收清单

1. 五页生产环境加载分析；本地 / 预览默认不加载。  
2. CSP 绿；浏览器控制台无 blocked script。  
3. `download_click` 可在 Plausible 实况/测试中看见。  
4. 隐私页 EN/JA 已述明分析处理方。  
5. 看板链接已存私有处，仓内无明文。  
6. 定向 Playwright chromium 绿（含无 PII 断言）。

---

## 11. 口令（实现会话）

`按 Marketing B2 Brief 开工官网 Plausible` = 新旁支 · `marketing-site/` + 隐私 HTML + 定向测试；**须在主要流量前合 develop**。


---

## 12. PO 拍板变更（2026-12-20）：改用方案 A 自研第一方统计

- **PO（Armstrong）已拍板**：不再使用 **Plausible**（也不用自托管 Umami），改用 **方案 A：自研第一方轻量统计（Cloudflare Worker + 既有 `GROWTH_METRICS_KV`，$0/月）**。
- 上文 §1「工具选型」、§3「Plausible shared link」、§8「B3 调同一 Plausible 域」中关于 Plausible / Umami 的描述，以本节为准。
- 落地：`marketing-site/analytics.js`（无 Cookie、仅生产域名上报）→ Worker `POST /api/site-analytics/event` → `GROWTH_METRICS_KV` 独立前缀 `site-analytics:v1:day:<YYYY-MM-DD>` 按日聚合；只读看板 `GET /api/site-analytics/summary`，受 secret `SITE_ANALYTICS_READ_TOKEN` 保护（未配置 503、口令错误 401）。
- B3 的 `gate_*` 事件通过 `window.samatiaTrack(eventName)` 上报同一端点（事件名约定不变）。
- 详见 [`../MARKETING_SITE_ANALYTICS.md`](../MARKETING_SITE_ANALYTICS.md)。
- 状态：已实现于分支 `feat/marketing-site-b2-first-party-analytics`，待 CI 与人工确认；未标已验。线上 Worker / Pages 部署与 secret 设置待 Armstrong 合并后本机执行。
