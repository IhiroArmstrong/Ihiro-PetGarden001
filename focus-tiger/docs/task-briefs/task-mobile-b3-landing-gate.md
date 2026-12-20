# Task Brief · Mobile B3 — App 手机访问引导页 + 邮箱发下载链 + iPhone 候补

> **实施顺序**：**B1** [`task-marketing-b1-responsive.md`](task-marketing-b1-responsive.md) → **B2** [`task-marketing-b2-analytics.md`](task-marketing-b2-analytics.md) → **B3**（本 Brief）。  
> **依赖**：B2 已约定并可用 **`gate_shown` / `gate_email_submitted` / `gate_waitlist_joined`** 事件（无 PII）。  
> **性质**：`focus-tiger/src` 门 UI + `focus-tiger/cloud/` API 扩展；**复用** 现有 Worker / KV / Resend，**禁止** 新邮件服务商。  
> **权威交叉**：[`NEWSLETTER_CAPTURE.md`](../NEWSLETTER_CAPTURE.md) · `cloud/src/lib/resend.ts` · `cloud/src/routes/subscribeNewsletter.ts` · [`task-marketing-b2-analytics.md`](task-marketing-b2-analytics.md)。

## 建议实施模型

| 项 | 口径 |
|---|---|
| 档位 | **L3**（跨前端 + Worker + 合规） |
| 模型 | **Grok 4.7 (High)** |

---

## 0. 大白话

用手机窄屏打开 Samatia App 时，先看到双语引导：这是 Mac 应用，请在电脑上用；可以留邮箱收下载链接，或登记 iPhone 版候补。能「仍然继续」进 App（测试用）。邮件和名单走现有云后端，不新接 SendGrid 之类。

---

## 1. 首包边界

- Samatia **尚未首次发布**：无老用户迁移 / 兼容包袱。  
- **不改** 桌面端主流程（1280 常规使用无门）。  
- **忽略 iPad 专项**（不单独做 iPad 布局；若 iPad 触发改走下方 UA / 媒体规则或自然不触发，不在本刀优化）。

---

## 2. 触发条件

**同时满足**才展示全屏引导（gate）：

1. **媒体**：`(pointer: coarse) and (max-width: 767px)`  
2. **UA 兜底**：iPhone / Android **手机** UA（排除桌面 spoof；Tablet UA 不专门优化）

**不触发**

- 桌面（细指针或宽视口）  
- `?force_app=1`：**强制跳过** gate（开发 / QA / 深链）  
- 会话级绕过：底部 **不显眼的**「仍然继续」链（`sessionStorage` 或等价会话标记，刷新可再出现 — 实现时二选一口径写进 PR，默认 **会话内** 有效）

---

## 3. 引导页内容（EN + JA）

| 块 | 要求 |
|---|---|
| 说明 | Samatia 为 **Mac** 设计，请在 **电脑** 打开继续 |
| 品牌 | **`What Makes Us Human Is Still Within Us.`** + Yin 形象（与官网 / 品牌 Brief 一致） |
| 表单 A | **把下载链接发到我邮箱**（逻辑键 `download_link`） |
| 表单 B | **iPhone 版上线通知候补**（逻辑键 `iphone_waitlist`） |
| 语言 | **EN + JA 双语**；JA 视图 **零英文兜底**（缺译视为 P0） |
| 状态 | 成功 / 失败 / 重复提交 **三态文案**（观察式，禁止 FOMO） |

营销站 B1：手机下载 CTA 对齐本门（或 immature 时 Mac 提示）；B3 合入后走邮箱流。

---

## 4. 后端：严禁新邮件服务商

**必须复用** 现有设施（Implement 前 Read 地面代码）：

| 组件 | 路径 / 绑定 |
|---|---|
| 运行时 | Cloudflare Worker（`focus-tiger/cloud`） |
| 存储 | **`NEWSLETTER_KV`**（与现有 newsletter 同行绑；**独立键前缀**区分 `download_link` 与 `iphone_waitlist`，勿覆盖 `newsletter:v1:{email}`） |
| 发信 | **`src/lib/resend.ts`** · From **`Yin <hello@twinsology.com>`**（与 `NEWSLETTER_FROM` 口径一致） |
| 退订 | 复用或平行 **`unsubscribeNewsletter` 模式**（token + GET/POST HTML）；候补须 **显式同意 + double opt-in** 确认邮与退订链 |

### 4.1 `download_link` 流

- 用户提交邮箱 → 校验 / 限流 / 蜜罐 → 幂等（重复：友好三态，不狂发信）  
- 发送 **一次性事务邮件**：内含 **Mac 下载链接**（生产 URL 由 env 配置，不进仓明文密钥）  
- **数据最小化**：KV 只存实现幂等/退订/限流所需字段；**禁止** 为分析把邮箱打进 Plausible

### 4.2 `iphone_waitlist` 流

- **显式勾选同意** + **double opt-in**（确认邮件后再记 `confirmedAt`）  
- 退订链路与 newsletter 同级可理解性  
- **导出**：PR / 运维文档说明候补导出方式（例如 Wrangler KV list + 脱敏流程，或 CSV 脚本路径）；**不进** 公开仓

### 4.3 滥用防护

- 按 **IP + 邮箱** 限流（阈值实现时写在 PR）  
- 蜜罐字段 / 无感挑战（简单即可，与 `subscribeNewsletter` 同级）  
- 重复提交 **幂等**（同一邮箱同流：返回重复态，不重复发确认）

### 4.4 新路由（示意，以实现 PR 为准）

- `POST /api/gate/download-link`（或命名经冲突扫描）  
- `POST /api/gate/iphone-waitlist`  
- `GET /api/gate/confirm?token=`（double opt-in）  
- CORS：允许产品 Web 源；与现有 API 风格一致

---

## 5. 分析（B2 事件）

在 gate 内调用 B2 已接入的 Plausible（或等价）：

| 事件 | 时机 | 允许属性示例 |
|---|---|---|
| `gate_shown` | 门展示 | `lang`, `entry=app` |
| `gate_email_submitted` | 下载邮箱提交 **成功接受**（非验证前） | `lang`, `outcome=ok|duplicate|error` |
| `gate_waitlist_joined` | 候补 **确认同意提交** | `lang`, `outcome=…` |

**禁止** 任何事件带 email、IP、userId。

---

## 6. 隐私

- 更新 App 可见隐私说明 + 必要时 `marketing-site/privacy.html` 交叉提及「下载链接邮件 / 候补」  
- 与 [`NEWSLETTER_CAPTURE.md`](../NEWSLETTER_CAPTURE.md) 分述用途：候补 ≠ Stay in touch 列表，除非 PO 书面合并

---

## 7. 测试纪律

| 层 | 内容 |
|---|---|
| 后端单测 | 校验、限流、幂等、double opt-in、退订 token；**定向** `node --test` / vitest 映射文件 |
| Playwright | **`--project=chromium`**；手机视口 **正例**（gate 出现、提交 mock API）+ **反例**（桌面不出现、`?force_app=1` 跳过） |
| 禁止 | 全量 E2E 作为本 PR 唯一门禁 |

**回归说明**：未实现 gate 时手机视口 spec 应红；未接 Worker 时 API 单测红。

---

## 8. 明确不做

- 新邮件供应商（SendGrid、Postmark 独立接入等）  
- iPad 专用 UI / Universal 购买引导  
- 改桌面主路径、改付款 / Support FAB  
- 在 KV 或分析里存 PII 用于广告

---

## 9. 冲突扫描

| 相邻 | 关系 |
|---|---|
| Stay in touch | 同一 Resend 域、不同 KV 前缀与用途；UI 与菜单 Newsletter **不合并** 除非 PO 另批 |
| B1 营销站下载 | 手机 CTA 与 gate / 邮件一致 |
| B2 | 三 `gate_*` 事件仅 B3 发（营销站不发） |
| 首包 | 无历史用户；可强硬门无「别烦老用户」例外 |

**结论**：后端扩展现有 Worker 模式，无新服务商；须 FEATURE 冲突扫描写进 PR。

---

## 10. 验收清单

1. 手机窄屏 + 手机 UA：gate 出现；桌面不出现。  
2. `?force_app=1` 与「仍然继续」可跳过（测试可复现）。  
3. 下载链接邮件收到且链正确；重复提交三态正确。  
4. 候补：同意 + double opt-in + 退订可用。  
5. 限流 / 蜜罐在单测覆盖。  
6. B2 三事件在 staging Plausible 可见且无 PII。  
7. 定向 Playwright chromium + 后端单测绿。

---

## 11. 口令（实现会话）

`按 Mobile B3 Brief 开工 App 手机引导门` = 新旁支 · `focus-tiger/src` + `focus-tiger/cloud` + 隐私文案 + 定向测试；**依赖 B2 已合或 stacked PR**。