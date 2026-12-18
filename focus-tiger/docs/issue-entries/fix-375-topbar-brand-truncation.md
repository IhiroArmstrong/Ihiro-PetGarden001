---
ledger: fix-375-topbar-brand-truncation
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-topbar-brand-truncation · 375 窄屏顶栏品牌 `Samatia` 被右侧图标挤压（补齐日语/极窄屏）

基线 `origin/develop` = `24d79b31`。只改顶栏样式 `src/ui/homeLayoutV2TopBar.js`，另加定向单测与本旁路文档。不改 `main.js`、`ISSUE_LEDGER.md`、语言包、禁区文件。未 push、未开 PR、未合。状态 `跟进中`，不标已验，待 Armstrong 人工确认。模拟测试 ≠ 人工已验。

## 历史背景

- `b7362a0a` / `#2145`（`fix/375-topbar-brand-clip-pill-wrap`）已合入 `origin/develop`：去掉窄屏隐藏的宽屏 ⋯ 空槽，并收紧展开态第二行，使 **英文/中文等价布局** 下 375 收起态 `Samatia` 完整、展开态 `Support Yin` 不再被叠压。
- Wave 核对仍看到「`Samat` 截断」多来自 **未含 `#2145` 的旧 worktree 截图**，或 **日语** 下更宽的 `サインイン` 把折叠 `<` 再度压到品牌字上。

## 现象（本刀复现，`/?product=1`）

| 状态 | 结果 |
| --- | --- |
| 375×812 `en` 收起/展开（含未读红点） | `Samatia` 完整；`scrollWidth=clientWidth`；品牌↔toggle gap ≈ 22.9px（修复前 develop）/ 43.2px（本刀后）；overlaps=[] |
| 375×812 `zh` | `zh` 在 `localeRegistry` 仍为 **draft**，偏好会回落 `en`；布局与英文同宽，无截断 |
| 375×812 `ja` 收起（修复前） | `サインイン` ≈86px 宽于 `Sign in` ≈65px；tools 整体左移；toggle `125..157` 压盖品牌字 `58..128.4`；**gap=-3.4**；overlaps=`brand<->toggle` |
| 360×812 `ja`（修复前推算） | 更紧，必压盖 |

## 根因

窄屏收起态右侧 tools 为 `position:absolute; right:12px; gap:6px`。日语 `HOME_V2_TOPBAR_SIGN_IN=サインイン` 比英文/中文更宽，整簇左移，折叠按钮压到 `Samatia`。`#2145` 已去掉 ⋯ 空槽，但未覆盖「更宽 Sign-in 文案」这一剩余位移。

未发现 `visibilityContractRegistry` / 锁定口径冲突；本刀只动顶栏 CSS。

## 修复（仅 `homeLayoutV2TopBar.js` 的 `@media (max-width: 560px)`）

在既有 menu-slot `display:none` 规则之后追加：

1. `#…__tools` / `#…__group { gap: 4px; }`（原 6px）
2. `[data-testid="ft-home-v2-topbar-sign-in"]:not(.is-account) { padding-left/right: 8px; }`（原 chip 12px）
3. `#…__brand { gap: 8px; }`（原 10px）
4. `#…__wordmark { letter-spacing: 0; }`（原 0.02em）

宽屏规则块未改；无裸 `z-index` 数字。

## 验证

- 单测：`node --test` → `homeV2Topbar375BrandTruncation.test.js`（5）+ `homeV2Topbar375BrandClipPillWrap.test.js`（4）+ `homeLayoutV2TopBar.test.js`：**19/19 通过**
- `npm run docs:check`：见提交前跑通记录
- `npm run build`：exit 0
- 未跑全量 E2E

## 模拟点击测试（Playwright，`http://127.0.0.1:5203/?product=1`）

截图与数据：`/workspace/verify-375-topbar-brand-truncation/`（`final-*.png`、`final-report.json`）

| 状态 | 品牌 | gap | overlaps | 备注 |
| --- | --- | --- | --- | --- |
| 375 en 收起/展开 | 完整 sw=cw=62 | 43.2 | [] | 点 `?` 打开 What Samatia is；点 Sign in / Settings 可开面板 |
| 375 zh* | 同 en | 43.2 | [] | \*draft 回落 en |
| 375 ja 收起/展开 | 完整 sw=cw=68 | **17** | [] | 修复前 gap=-3.4；展开第 2 行 よく使う/言語/阿寅を応援/铃铛单行可点 |
| 360 ja 收起/展开 | 完整 | **2** | [] | 无重叠但间距偏紧；非本刀主目标宽度 |
| 1280 收起/展开 | 完整 | 889.9 | [] | ⋯ 仍在；无回归 |
| console/pageerror | — | — | — | **0**；无 Lab 壳 |

## 4 维度模拟测试结论

1. **Bug**：本刀目标已修复。375 `en`/`ja`（及 draft-`zh`→en）收起与展开下 `Samatia` 不再被截断/压盖；日语修复前 gap=-3.4 已变为 +17。按钮命中均为 self，帮助/登录/设置面板可打开。未发现新引入 bug。
2. **体验**：日语顶栏仍偏满，但品牌与 `<` 之间已有可读空隙；展开第二行日文 chip 单行完整。360 ja 仅 2px 空隙，极窄机型仍紧。
3. **UI 排版**：375 收起/展开无换行、无互压；1280 单行无回归。横屏提示卡、冷启动 Why Samatia deck 等属本刀外既有流程。
4. **是否可接受**：就本刀范围（375 多语顶栏品牌可见性）而言**可接受**；模拟测试 ≠ 账本人工验收已通过。
