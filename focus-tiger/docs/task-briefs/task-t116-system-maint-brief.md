# Task Brief · T116 SYSTEM-MAINT 运营系统消息（重要可置顶）

> **状态**：**方案已点头 · 待文档 PR 合入** · 本文件无运行时。  
> **代号**：**T116**  
> **类**：**B 类**（用户可见系统消息 + 重要置顶语义）  
> **槽位**：文档刀；实现须另开实现刀（建议 **T117**）。  
> **原则继承**：[`task-t112-notifications-brief.md`](./task-t112-notifications-brief.md) §5 **SYSTEM-MAINT**、§6 频控、[**H-94**](../HOME_INVENTORY.md) 收件箱入口（T113 已合）。  
> **不是**：Newsletter 群发（[`task-t114-newsletter-digest-brief.md`](./task-t114-newsletter-digest-brief.md) · **T114**）、跨设备同步（[`task-entries/t115-inbox-cloud-sync.md`](../task-entries/t115-inbox-cloud-sync.md) · **T115**）、自动爬虫/生成稿、改 Support/付款路径（[`00-protected-paths.mdc`](../../.cursor/rules/00-protected-paths.mdc)）。

**口令**：`按 T116 SYSTEM-MAINT Brief 点头` = **已成立**（2026-12-09，PO 委托执行默认最合理项）。  
`按 T116 Brief 开工` = **仅本文档刀**（本 Brief 写入仓 + 账本碎片）。

---

## 1. 背景

[`task-t112-notifications-brief.md`](./task-t112-notifications-brief.md) §5 已把 **SYSTEM-MAINT** 定为默认开、极低频、可标 **重要** 置顶；稿源为 **PO/运营写入模板**，**无**自动爬虫。

现状（`origin/develop`，约 2026-12-09）：

- 事件 ID 与目录：`inAppNotificationCatalog.js` 含 **SYSTEM-MAINT**；[`wireSystemMaintNotification`](../../src/core/inAppNotificationWiring.js) 钩子可入站并可传 `important: true`。
- [**T113**](../task-entries/t113-in-app-notifications.md) 已合：站内收件箱 + **H-94** 顶栏入口（[#2010](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2010)）；T113 范围**明确不含**运营稿发布面。
- 列表仍主要按 `createdAt` 排；**置顶 UI/排序未落地**。
- **无**自动稿源、**无**密钥发布 API、**无**运营发布面。

相邻：**PRODUCT-RELEASE** 由软更新芯片 + T113 钩子写入（见 T113 task-entry）；与 SYSTEM-MAINT **职责切开**，不得互相替代。

---

## 2. A/B 判定

用户可见 + 信任/合规 → **B 类**。点头前禁止写产品代码；**已点头**，本刀仍**仅**文档入库；实现须等本 Brief 合入 `develop` 后再派 **T117**。

---

## 3. 目标

1. 运营可发布一条 **SYSTEM-MAINT**（标题 + 正文 + 可选 **重要**）。
2. 站内收件箱（**H-94**）展示；**重要**条置顶（或固定「重要」区），不靠红点惩罚样式。
3. 稿源 **仅人工**；频控极低；语气观察式、可跳过、无 deadline（继承 T112 §6）。

---

## 4. 范围

### 做（实现刀 **T117** 提纲；本刀只写进 Brief）

- 发布路径 **A**：密钥 API（见 §5）
- 客户端：消费 **SYSTEM-MAINT**；`important` → **置顶**（`listItems` 排序 + UI 轻标记）
- 频控 / dedupe（建议：同 `noteId` **7 日内**不重复；仍受 T112 §6 **每日全局上限**）
- 文档：task-entry / tracker / 账本「未经用户点过」
- Relates to #Epic：**待确认**后写入实现 PR（本刀不改 `task-lines-issue-map.md`）

### 不做

- 自动爬政策站 / LLM 生成稿
- 邮件群发、Push、T44 OS 通知改道（[#1410](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1410)）
- 重做 H-94 收件箱壳（T113 已交付）
- Confide / 付费催促 / streak 类文案
- 本刀写任何 `src/` / `cloud/` 实现
- 触及 **T115**（[#2018](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2018) 等）分支上的无关实现

---

## 5. 发布路径（已选定）

**A · 密钥发布 API（已锁定）**

- `POST` + `Authorization: Bearer $SYSTEM_MAINT_PUBLISH_SECRET`
- 运维与 **T114** 对齐（同源 Worker / KV 风格），但 **secret 名须与** `$NEWSLETTER_DIGEST_PUBLISH_SECRET` **分开**，避免误发 Newsletter 或误用维护通道
- 写入 KV 或同源 JSON；客户端拉 `latest` 或按 id 入站

**不采用**为本正式方案：

- **B** · 仓内模板随发版（运营无法独立发说明）
- **C** · 仅本机调试（非正式运维面）

实现细节（路由路径、KV 键名、schema）留给 **T117**；本刀不实现 API/UI/Worker deploy。

---

## 6. UX 原则

- 入口沿用 [**H-94**](../HOME_INVENTORY.md)（`InAppNotificationEntryChrome` · 与 T113 同一面板）。
- **重要** = 置顶 + 轻标记「重要」；**无**大红点抖动 / 未读数字惩罚（对齐 T112 §6.2）。
- 忙碌中不 toast；仅角标或小圆点（若已有）。
- 语气示例（en/zh）：「A short note about an upcoming quiet hour. / 关于资料如何保存的一则短说明。」

---

## 7. 验收

### 文档刀 T116

- [ ] 本 Brief 齐；相邻旧件点名（T112/T113/T114/T115、H-94、PRODUCT-RELEASE 芯片）
- [ ] 发布路径写明 **A 已锁定**
- [ ] PO 点头已记入状态区
- [ ] 文档 PR CI 绿（`docs:check` / `task-doc-sync`）

### 实现刀（建议 **T117**，本刀不开工）

- [ ] 重要条置顶；非重要按时间
- [ ] 无自动稿源；未授权不能发布
- [ ] 不挡 Support/付款；不替代 T44/横幅/软更新芯片
- [ ] 合入后仅「**已进版本，待你点**」（[`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md)）

---

## 8. 风险

| 风险 | 缓解 |
|---|---|
| 误发 / 伪造 | `SYSTEM_MAINT_PUBLISH_SECRET` 门禁；生产仅 POST + Bearer |
| 文案不当 | PO/运营审稿；观察式、可跳过 |
| 与 T114 密钥混淆 | secret 名分开；运维文档双通道并列说明 |

---

## 9. Relates to #Epic

**待确认**（不改 [`task-lines-issue-map.md`](../task-lines-issue-map.md)）。

| 候选 | 说明 |
|---|---|
| [#793](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/793) | 栖居壳层 / 顶栏 chrome |
| [#640](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/640) | Yin Evolution · 系统信任叙事邻接 |
| [#643](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/643) | Journey / 站内消息层 |

实现 PR（T117）再填 `Relates to #…`；勿假填 Epic map。

---

## 10. 建议后续实现刀（仅提纲）

| 代号 | 范围 | 依赖 |
|---|---|---|
| **T117** | 路径 A API + Worker secret + 客户端拉取/入站 + `important` 置顶排序 | 本 Brief 合入 `develop` |

---

## 11. 相邻旧件索引

| 代号 | 文档 / 事实 |
|---|---|
| **T112** | [`task-t112-notifications-brief.md`](./task-t112-notifications-brief.md) · SYSTEM-MAINT 目录与频控 SSOT |
| **T113** | [`task-entries/t113-in-app-notifications.md`](../task-entries/t113-in-app-notifications.md) · H-94 + 收件箱壳；**不含**运营发布 |
| **T114** | [`task-t114-newsletter-digest-brief.md`](./task-t114-newsletter-digest-brief.md) · 密钥发布模式参考；**不同** secret 与事件类 |
| **T115** | [`task-entries/t115-inbox-cloud-sync.md`](../task-entries/t115-inbox-cloud-sync.md) · 跨设备同步；非本 Brief |
| **H-94** | [`HOME_INVENTORY.md`](../HOME_INVENTORY.md) · 消息入口 |

---

## 账本

用户原话大意（运营系统消息 / 重要可置顶 / 人工稿源）见 [`issue-entries/docs-t116-system-maint-brief.md`](../issue-entries/docs-t116-system-maint-brief.md)；状态 **未经用户在固定 QA 树点过**。