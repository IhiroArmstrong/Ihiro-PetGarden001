# 首页左栏 · 修 #2048 Help Center 冒出旧 ? / 指南针 · 短报告

## 白话

新首页（`?homeLayout=v2`）左栏点 **指南针** 开 Help Center 时，左边不再突然冒出旧版右下角那一对 **? / 指南针** 圆钮；关掉 Help Center 后也不会留下它们。点左栏 **?** 出「What Samatia is」同样不会带出旧钮。关掉 v2 开关时，旧首页开 Help Center 仍会像以前一样把 **? / 指南针** 钉在遮罩上可点。Where 滚动、莲花行、Today 1 min 等前一刀已修行为 **未回退**。本刀 **未合入**，等你和核对员点头。

## PR + 提交

| 项 | 内容 |
|---|---|
| PR | **OPEN** [#2048](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2048) · `feature/home-layout-left-original-ui` → `develop` |
| 提交 | `git log -1 --format=%h` 见下方 push 后 CI |
| 预检 | 接手 **OPEN** #2048；未另开旁支 |

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| **计划** | v2 开 Help Center / 左栏 ? 时左边不出现旧 `#onboarding-hint-help` / `#onboarding-hint-help-center`；legacy 关开关行为不变 |
| **现状** | `pinHelpChromeAboveOverlay` 在 v2 下直接 return；Help Center 打开时不再抬高热力簇 z-index、purpose 钉住时也不再抬高簇内旧钮 z-index（仅 legacy 保留原 CSS） |
| **还差** | 合入 develop：等你 + 核对员点头；PR Checks 以 push 后 CI 为准 |

### 本机点测（1280×800 · `?product=1&homeLayout=v2`）

- 点 Where 指南针 → Help Center 开：左边只有卡片上按钮
- Esc 关 Help Center：左边无浮动旧钮
- 点 Where **?** → purpose 卡开：无旧钮
- `?homeLayout=off`：开 Help Center 仍 pin 旧 ? / 指南针到 body（与改前一致）

验收图（整页 1280×800）：

- Help Center 开（v2）：[home-layout-left-help-center-open-v2-1280x800.png](../audit/home-layout-left-help-center-open-v2-1280x800.png)
- Help Center 关（v2）：[home-layout-left-help-center-closed-v2-1280x800.png](../audit/home-layout-left-help-center-closed-v2-1280x800.png)
- 左栏 ? → purpose（v2）：[home-layout-left-purpose-from-where-v2-1280x800.png](../audit/home-layout-left-purpose-from-where-v2-1280x800.png)
- 旧首页 Help Center 开：[home-layout-left-classic-help-center-open-1280x800.png](../audit/home-layout-left-classic-help-center-open-1280x800.png)

（Where 滚动 / 莲花 / Today 实拍仍见上一版短报告链接，本刀未改相关逻辑。）

## 待拍板

- 合入 develop：等你 + 核对员点头（本回合 **不 merge**）

## Checks

- 本机：`node --test src/ui/helpCenterBesideQuestion.test.js` ✅
- 本机：`npx playwright test e2e/home-layout-v2-help-chrome-pin.spec.js --project=chromium` ✅（含 1280×800 验收图）
- 本机：`npm run test:smoke`（push 前再跑）
- PR `test:pr-smoke` / Checks：推送后以 CI 为准