# 首页左栏 · 再修 #2048 Where 卡 · 短报告

## 白话

左栏 **Where you are** 打开时，说明行、下一句、莲花行和累计分钟又回到原来的上下顺序，卡片一打开就能看见，不再被目标区/练习纸挤到下面留一片空白。莲花仍单独成行，不压住「This line follows sitting minutes…」。卡内往下滚时，刷新不会再把滚动条弹回顶部。Today 的 **1 min**（练习中与 Leave 后）未动；关 `homeLayout` 开关后旧首页不变。本刀未合入，等你和核对员点头。

## PR + 提交

| 项 | 内容 |
|---|---|
| PR | **OPEN** [#2048](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2048) · `feature/home-layout-left-original-ui` → `develop` |
| 提交 | （推送后填 hash） |
| 预检 | 接手 **OPEN** #2048 · 分支 `feature/home-layout-left-original-ui`；未另开旁支 |

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| **计划** | 去掉误用的 flex `order`（3–6），恢复 DOM 顺序；莲花行布局保留；v2 刷新保留滚动位置；Today 1 min 不回退 |
| **现状** | 已去掉 `#ft-home-v2-skeleton-left-where` 内 track-hint / next / lotus / lifetime 的 `order`；莲花仍 `flex` 横排、`min-height: 44px`。**`GrowthJourneyDetailUI._refresh`** 在 v2 卡内保留 `scrollTop`；打开时不再 `scrollIntoView` 抢滚动。回归测：无 `order` 在 hint/lotus 选择器上；保留 scroll 的源码断言。 |
| **还差** | 合入 develop：等你 + 核对员点头（本回合 **不 merge**） |

### 本机点测（1280×800 · `?product=1&homeLayout=v2`）

- 有莲花 / 无莲花（清 `lotus-pond.v1`）：打开页即见 hint、next、lotus 行、lifetime；hint 与 bloom bbox 不重叠
- Begin → 1 min → 练习中 Today **1 min / 1 min**；Leave 后 **1 min**
- `?homeLayout=off`：未在本脚本重跑；逻辑仍走 v2 开关关断

验收图（整页 1280×800）：

- 有莲花 · 空闲首页：[home-layout-left-where-with-lotus-idle-1280x800.png](../audit/home-layout-left-where-with-lotus-idle-1280x800.png)
- 无莲花 · 空闲首页：[home-layout-left-where-no-lotus-idle-1280x800.png](../audit/home-layout-left-where-no-lotus-idle-1280x800.png)
- **练习中**（非 Leave 后）：[home-layout-left-during-practice-1280x800.png](../audit/home-layout-left-during-practice-1280x800.png)
- **Leave 后**回首页：[home-layout-left-today-after-leave-1280x800.png](../audit/home-layout-left-today-after-leave-1280x800.png)

## 待拍板

- 合入 develop：等你 + 核对员点头（本回合 **不 merge**）

## Checks

- 本机：`node --test src/ui/homeLayoutV2LeftLive.test.js src/ui/GrowthJourneyDetailUI.restoreCopy.test.js` ✅（无 `order` 回归；scroll 保留——**没修前会红**，因 skeleton 曾对 hint 设 `order: 3` 把四块排到 goals/paper 后面）
- 本机：`.tmp/home-layout-left-today-verify.mjs` @5188 ✅ hint/next/lotus/lifetime 在视口内；莲花与 hint 不重叠；Today 1 min
- 本机：`npm run test:smoke` ✅（推送前）
- PR `test:pr-smoke` / Checks：推送后以 CI 为准