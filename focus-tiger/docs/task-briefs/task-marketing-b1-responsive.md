# Task Brief · Marketing B1 — 官网与落地页手机竖屏响应式

> **实施顺序**：**B1**（本 Brief）→ **B2** [`task-marketing-b2-analytics.md`](task-marketing-b2-analytics.md)（须在官网上线前接入）→ **B3** [`task-mobile-b3-landing-gate.md`](task-mobile-b3-landing-gate.md)（依赖 B2 的 `gate_*` 事件）。  
> **性质**：`marketing-site/` 静态页 CSS / 布局；**不进** `focus-tiger/src`、**不改** App 本体、**不改** 文案正文、**不引入** 新 CSS 框架。  
> **权威交叉**：[`task-marketing-site.md`](task-marketing-site.md) · [`task-brand-human-within-tagline.md`](task-brand-human-within-tagline.md) · `PRINCIPLES.md`（禁止 FOMO / 硬推销）。

## 建议实施模型

| 项 | 口径 |
|---|---|
| 档位 | **L2** |
| 模型 | **Grok 4.7 (Medium)** |
| 备注 | 或交修复 Bot 后台产出 `.bundle`；本机 Agent，不用 Cloud Agent |

---

## 0. 大白话

手机竖屏打开 twinsology.com 五张静态页时，不横溢、好读好点；主广告语不断裂难看；手机点下载不走 DMG（B3 未上时提示在 Mac 打开）；桌面 1280 宽视觉零回归。

---

## 1. 页面范围（首包）

`marketing-site/` 现有 **5 页**（EN + JA，不做第三语言整页）：

| 文件 | 语言 / 用途 |
|---|---|
| `index.html` | EN 首页 |
| `ja.html` | JA 首页 |
| `privacy.html` | 隐私（双语文案按页内结构） |
| `wellness.html` | Wellness / Medical 摘录 |
| `404.html` | 404 |

**明确不做（本 Brief）**

- 不改 `focus-tiger/src`、不改 `cloud/`、不加 App 内手机引导门（属 **B3**）
- 不改营销文案句子（只允许为响应式加 wrapper / 换行类，不改写定位句）
- 不引入 Tailwind / Bootstrap 等新框架
- 不接分析脚本（属 **B2**）

---

## 2. 工作方法（先盘点再改）

1. **逐页截图盘点**（改代码前必做）：在 **320 / 375 / 390 / 430** 宽竖屏各截一屏（可用 Playwright 或手工 Safari），标 **P0 / P1 / P2** 问题表（横溢、触控过小、宣言折行丑、图溢出等）。  
2. **P0 先清**：横向滚动、`scrollWidth > innerWidth`、主 CTA 不可点。  
3. **再 P1 / P2**：留白、字号、`safe-area`、宣言美学。  
4. **桌面回归**：每页在 **1280** 宽截对比图，确保与改前视觉一致（像素级不必，但布局/层级不得塌）。

---

## 3. 技术要求

### 3.1 横向溢出

- 任意视口：**无横向滚动**；自动化断言 `document.documentElement.scrollWidth <= window.innerWidth`（或等价 `body` 口径，须在 spec 注释固定一种）。

### 3.2 触控与 hover

- `@media (pointer: coarse)`：可点区域 **≥ 44px**（含 padding / `min-height`）；链接与按钮间距避免误触。  
- **所有 hover 视觉** 包在 `@media (hover: hover) and (pointer: fine)` 内；粗指针设备不依赖 hover 才能看清状态。

### 3.3 视口与安全区

- 每页已有或补齐标准 viewport meta。  
- 固定顶栏 / 底栏 / 全宽 CTA 考虑 `env(safe-area-inset-*)`（iPhone 刘海 / 底条）。  
- 图片与 embed：`max-width: 100%`、`height: auto`；禁止撑破容器。

### 3.4 品牌主宣言

- 句：**`What Makes Us Human Is Still Within Us.`**（英文原句一字不改，含句末句号）。  
- 手机端：**自然折行、居中、不断裂成单字竖条或 awkward orphan**；参考 [`task-brand-human-within-tagline.md`](task-brand-human-within-tagline.md) 官网口径（`hero-manifesto` · `clamp` + 行高）。  
- JA 页同一英文宣言句保持（JA 页政策见品牌 Brief，本刀不新增 JA 翻译版宣言）。

### 3.5 下载按钮（手机）

- **手机竖屏**：**不得**直接链到 `.dmg` 或触发浏览器下载 DMG。  
- **B3 已合**：走 B3「发到邮箱」流程（营销站 CTA 可链到 App 带 gate 或站内说明 — 与 B3 实现对齐）。  
- **B3 未上（过渡）**：点击下载时 **提示**「请在 Mac 上打开本页」或等价 EN/JA 句（不假装能装）。  
- **桌面**：保持现有 Mac 下载行为，零回归。

---

## 4. 测试纪律

| 项 | 口径 |
|---|---|
| Runner | Playwright **强制** `--project=chromium` |
| 视口 | 定向 **320 / 390 / 1280**（可外加 375 手工或 CI 可选） |
| 断言 | 五页（或契约映射子集）横向溢出断言；关键 CTA `boundingBox` 粗指针下 ≥ 44px |
| 禁止 | **不跑** 全量 E2E / 完整 `test:pr-smoke` 作为本 PR 完工门禁（见仓库 T99 分层；本 PR 只增/改 `marketing-site` 定向 spec 或契约单测） |
| 契约 | 沿用或扩展 `marketing-site/*contract*.test.js` 若已有 |

**回归说明**：未修前横向溢出或手机直下 DMG 的 spec **应红**；修后绿。

---

## 5. 冲突扫描

| 相邻 | 关系 |
|---|---|
| Stay in touch / Newsletter（App） | 营销站 mailto / B3 邮箱门 **不替代** 应用内留资 |
| B2 分析 | B1 **不接** Plausible；避免 CSP 与本刀交织，B2 单独 PR |
| B3 App gate | B1 只改 `marketing-site/`；手机下载口径与 B3 文案一致 |
| 桌面 1280 | **零回归** — 与 P0 同级 |

**结论**：范围限于静态站 CSS/布局，无产品语义冲突；须与 B3 约定下载 CTA 过渡文案。

---

## 6. 验收清单

1. 五页在 320 / 375 / 390 / 430：**无横向滚动**（自动化 320 / 390 + 手工 spot）。  
2. 粗指针：主要 CTA / 导航触控区 ≥ 44px；hover 仅细指针。  
3. 宣言手机端可读、不丑断行。  
4. 手机下载不直下 DMG（B3 前为 Mac 提示）。  
5. 1280 桌面：与改前对比无布局回归。  
6. 定向 Playwright chromium 绿。

---

## 7. 口令（实现会话）

`按 Marketing B1 Brief 开工官网手机响应式` = 新旁支 · 只改 `marketing-site/`（及本 Brief 要求的定向测试）。