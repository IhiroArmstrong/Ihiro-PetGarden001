# Task Brief · 布局视觉回归（Playwright toHaveScreenshot）

**日期**：2026-12-04  
**状态**：**方案已锁，实现未开工**（12/8 前只交方案包）  
**类**：**A**（不改产品运行时；本刀只文档 + workflow 草案 + npm 占位脚本）  
**分支（方案包）**：`docs/layout-visual-regression-scheme`  
**SSOT**：[LAYOUT_VISUAL_REGRESSION.md](../LAYOUT_VISUAL_REGRESSION.md)

**拍板**：本 Brief 把 PO 已写死的首批 / 第二批 / 转交 5 项收成可执行规格。实现须另口令「按方案开工实现」（**12/8 后**），且 ubuntu 基准流程已启用。

---

## 一句话目标

用元件级 `toHaveScreenshot` 抓关键壳层的**明显布局错位**，不评判美观，不替代 1～2px 几何 e2e，不进默认 PR 冒烟（阶段 A）。

---

## 本刀要做（方案包 · 已在本 PR）

1. SSOT `LAYOUT_VISUAL_REGRESSION.md`（完整候选表含行 13 / 14 / 20 / 23、首批三面开壳、mask、阈值标定、入库纪律）。
2. 本 Brief。
3. `.github/workflows/focus-tiger-layout-visual-baseline.yml.example`（dispatch + 日更 + artifact；**不**启用为正式 workflow）。
4. `DOC_CODE_CONTRACT.md` 一行 + `npm run test:e2e:layout-vis-snap` 占位（echo，不跑真截图）。
5. 与单 1 / 3 / 4 分工写入 SSOT（哪些靠截图、行 13 仍「你看图」、已合 PR 仍红）。

## 本刀明确不做

- ❌ `focus-tiger/src/`、`focus-tiger/e2e/` 布局快照 spec
- ❌ 入库 `*-snapshots*` PNG
- ❌ 改 `test:pr-smoke` / `pre-push` / `test:e2e:smoke` 文件列表
- ❌ 声称手测行绿或「已修好」
- ❌ 扩 Hints linux 软快照；合并 A13 十二面进本 spec
- ❌ 全屏 Idle 含寅、Focusing HUD、Confide 流式、冥想倒计时

---

## 首批（实现阶段才写 e2e · 仅三面）

| 代号 | 表面 | 手测行 | 截图区域 |
|---|---|---|---|
| P1 | 音符面板 | 单 3 邻接（5/8/17；行 3 叠层后接） | `.ambient-soundscape__panel` |
| P2 | Preferences 列表壳 + 行 23 | **23** | `#ft-wide-more-menu` 列表态；行 23 = 截图大块位置 + `boundingBox` 拖拽 |
| 行 14 | How Yin may speak 嵌入 | **14** | `[data-testid=co-practice-contract]` |

视口钉死 **1280×900**。环境开关：`FT_LAYOUT_VIS_SNAP=1`。阈值起点 `maxDiffPixelRatio: 0.01`。

第二批（P4 提醒壳、行 20 Presence Field 嵌入、行 13 指南针看图）列在 SSOT，不进首批里程碑。

---

## 已好清单（不变量）

1. Hints 试点仍以 RGB/几何为主；软快照不进默认 CI。
2. A13 暖米 RGB 仍进 smoke；软快照仍 `FT_A13_SOFT_SNAP=1`、0.03，**不**变成布局线默认阈值。
3. 开壳仍走 `product-shell.js` / `prepareIdleWideShell`。
4. 受保护路径（Support FAB / 三卡 / 结账）本线不点、P9 未排。
5. 手测 26 行原话状态不因本方案包变绿。

## 保护面

- 不改产品可见行为。
- 不拉长默认 PR 冒烟。
- 不把 Mac 截图当权威。

## 契约锁法（实现后）

| 契约 | 锁法 |
|---|---|
| 大片错位 / 空白 / 叠字 | ubuntu 基准 + `toHaveScreenshot` 0.01 |
| 行 23 可拖 / 在视口内 | 几何 `boundingBox`（截图只锁大块位置） |
| 行 13 边长 32 | `helpCenterBesideQuestion.test.js` |
| 行 13 观感 | 人工看图 |
| 观感关单 / 原话 | `TEST_TRACKER` + 固定 QA 树 |

---

## 变体矩阵（A10）

本次不新增练习种类、商品类型、宽窄视口分叉或多语言入口差异，变体矩阵跳过。  
（实现首批时视口已钉 1280×900；375 为 P10 未排，不在本方案刀。）

## 点击反馈（0–1 秒）

本次无可点击交互改动，点击反馈节跳过。

## 边缘状态

本次无付款/已购/练习结束/窄屏专属分支，边缘状态节跳过。

## 共用机制核对

- overlay / dim / Support：本刀不打开付款栈、不改 z-index。
- Hints pulse：实现时须 `markResting` / mask，避免发现性圆点污染基准。
- 玻璃卡：不替代 A13 RGB。

## 冲突扫描

对照相邻：Hints 护栏、A13 玻璃、单 1 设置壳、单 3 音符、行 13 Look。  
强度 / 语气 / 职责：**无用户路径**（测试基建方案）。不改变用户看到的路由或文案。

---

## 验收（12/8 方案包）

- [ ] PO 可仅凭 SSOT 回答：首批哪三面、行 14/23 怎么测、基准谁批、Mac 为何不能入库、0.01 怎么标定、1～2px 找谁测。
- [ ] `npm run docs:check` 绿。
- [ ] 无新增 e2e 快照文件、无 smoke 门禁变更。
- [ ] 占位脚本不调用 Playwright。

## 实现阶段（另 Brief）

勾选本栏且 PO 点头后才写 `e2e/`：

- [ ] 未勾选（本刀）
- [ ] 实现阶段（12/8 后）
