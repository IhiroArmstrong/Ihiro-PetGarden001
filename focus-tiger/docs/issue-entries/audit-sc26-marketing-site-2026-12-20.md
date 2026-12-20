# Wave 2 · SC-26 `marketing-site/` 只读巡检记录

- **巡检日期**：2026-12-20（UTC+8，Fixie-修复甲，原任务 FIX-71 第 2 项 `TODO-012`）
- **原巡检基线**：`origin/develop` `9e1578821a2b64c7c322c80971a88874ebbc0f96`
- **现状复核基线**：`origin/develop` `be1d08447`（已包含 PR #2314）
- **建议入仓路径**：`focus-tiger/docs/issue-entries/audit-sc26-marketing-site-2026-12-20.md`
- **性质**：只读巡检，零代码修改。

---

## 一、通过项

1. **无 `/?Product=1` 大小写问题**：`marketing-site/` 内无指向产品测试壳的 `product=` 跳转链接，不存在大小写错误风险。
2. **语言互切与页面锚点有效**：EN / JA 切换链接与页内锚点结构正常。

---

## 二、发现项与当前状态（按 `origin/develop @ be1d08447` 核对）

| 编号 | 位置 | 问题描述 | 当前状态（`be1d08447`） |
|---|---|---|---|
| 1 | `marketing-site/ja.html:168` | 第 4 阶段（安定）日文正文残留英文 `"(calm joy)"` | **已修复**（PR #2314 `52d8c5453` 已删除该英文残词） |
| 2 | `marketing-site/ja.html:182, 184` | 页脚「プライバシー」与「医療に関する注意」链接仍指向纯英文页面 `./privacy.html`、`./wellness.html` | **待处理**（需决定是否补日文版法律/健康说明页或加注英文提示） |
| 3 | `marketing-site/ja.html` 结构 | 相比英文首页缺少 3 个内容区块 | **待 PO 确认**（确认属有意精简还是漏同步） |

---

## 三、后续建议

- 如计划面向日本用户正式发布官网，建议为 `marketing-site/` 补齐 `privacy-ja.html` / `wellness-ja.html`（或在链接处明确标注 `(English)`），并由 PO 拍板 `ja.html` 是否需要对齐英文页缺失的 3 个区块。
