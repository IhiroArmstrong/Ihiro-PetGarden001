---
ledger: T79 v2 · Sit with a question 多题库（8 则中日经典公案与轻量切题交互）
kind: progress
status: 跟进中
updated: 2026-12-20
---

## 本刀改动范围（`feat/t79-v2-koan-library-8-questions`）

1. **8 则中日经典禅宗公案题库（`focus-tiger/src/core/contemplativeInquiryCatalog.js`）**
   - 保留原有 `ex1`（父母未生前，你是什么样？），新增 7 则中日经典公案，共 8 则：
     1. `ex1`：本来面目（中国唐代 · 六祖慧能）
     2. `koan-huatou-who`：念头背后是谁（中国 · 话头传统）
     3. `koan-zhaozhou-mu`：赵州「无」字（中国唐代 · 赵州《无门关》第一则）
     4. `koan-zhaozhou-cypress`：庭前柏树子（中国唐代 · 赵州《无门关》第三十七则）
     5. `koan-huineng-wind-flag`：非风动、非幡动（中国唐代 · 六祖慧能《无门关》第二十九则）
     6. `koan-zhaozhou-tea`：吃茶去（中国唐代 · 赵州禅师）
     7. `koan-hakuin-one-hand`：独掌之声（日本江户 · 白隐慧鹤）
     8. `koan-dogen-genjokoan`：现成公案（日本镰仓 · 道元《现成公案》）
   - 三语文案独立切片 `focus-tiger/src/locales/slices/contemplative-inquiry-koan-library.json`（en / zh / ja 键全对齐，零宗教布道，保留古典反逻辑思辨味道，日语无汉语夹杂）。

2. **多题轻量切换与极简选题列表（`focus-tiger/src/ui/ContemplativeInquiryUI.js`）**
   - 进门默认 1 题（首次默认 `ex1`，后续记住上次选中的题）。
   - 题面下方新增柔和二级入口：**换一个问题（Another question）** 与 **全部问题（8）（Browse questions (8)）**。
   - 极简选题列表展示每则公案短标题、时代出处与一句原问；坐过的题仅显示极淡 `坐过` / `sat` / `坐った` 标记，**不打分、不算 streak、无进度条**。
   - 复用现有 **关于这个问题（About this question）** 入口，按当前公案动态展示对应标题、出处与 2–3 句平实东方哲思背景。

3. **记忆扩展与安全隔离边界（`focus-tiger/src/core/contemplativeInquiryMemory.js`）**
   - 沿用既有 storage key `focus-tiger.contemplative-inquiry-ex1.v1`（不新增冲突 key），兼容旧载荷，扩展 `lastQuestionId` 与去重 `satQuestionIds`。
   - 既有安全边界不变：首次防火墙仅展示一次；静坐后第四选项（有点不舒服）仍走 Exit B；危机支持线与 Confide 桥接不变；绝不侵入 Quiet Line、Focus 计时芯片或 HUD 日进度条；`focus-tiger/src/main.js` 零改动。

## 改动文件清单

- `focus-tiger/src/core/contemplativeInquiryCatalog.js`（新增）
- `focus-tiger/src/core/contemplativeInquiryCatalog.test.js`（新增）
- `focus-tiger/src/locales/slices/contemplative-inquiry-koan-library.json`（新增）
- `focus-tiger/src/core/contemplativeInquiryMemory.js`（扩展）
- `focus-tiger/src/core/contemplativeInquiryMemory.test.js`（扩展）
- `focus-tiger/src/ui/ContemplativeInquiryUI.js`（扩展）
- `focus-tiger/src/ui/ContemplativeInquiryUI.test.js`（扩展）
- `focus-tiger/docs/issue-entries/feat-t79-v2-koan-library-8-questions.md`（新增）
