# 首页左栏 · 再修 #2048 Where 卡滚回顶部 · 短报告

## 白话

左栏 **Where you are** 滚到底仍能停住、能看到练习纸；再往上滚可以回到开头，「这不是等级」那句完整看得见，不会卡在离顶部还有一段的地方。没有莲花时仍不占空白。Today 练习中和 Leave 后仍是 **1 min**。开关关掉时旧首页不变。本刀未合入，等你和核对员点头。

## PR + 提交

| 项 | 内容 |
|---|---|
| PR | **OPEN** [#2048](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2048) · `feature/home-layout-left-original-ui` → `develop` |
| 提交 | （push 后填入本轮 hash） |
| 预检 | 接手 **OPEN** #2048；未另开旁支 · `behind origin/develop: 0` |

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| **计划** | 滚到底能停；滚回顶部到 0；滚到中间也能停；不回退莲花行、文案顺序、Today 1 min |
| **现状** | 用户滚轮（含滚到 0）写入共用记忆；刷新前捕获若读到 0 不覆盖已有偏移（避免弹回顶部）；恢复时按记忆写回（含 0）。钉住只在恢复后短跑几帧，不再无限钉死。 |
| **还差** | 合入 develop：等你 + 核对员点头（本回合 **不 merge**）；PR Checks 以 push 后 CI 为准 |

### 本机点测（1280×800 · `?product=1&homeLayout=v2`）

- 空闲首页：滚到底等 2s 仍见目标区与练习纸；再滚回顶部，开头说明完整
- 无莲花 / 有莲花空闲首页
- 练习中 / Leave 后 Today **1 min**（逻辑未改；沿用前次实拍）
- `?homeLayout=off`：无 v2 左栏滚动区

验收图（整页 1280×800）：

- 滚到底：[home-layout-left-where-scrolled-goals-paper-1280x800.png](../audit/home-layout-left-where-scrolled-goals-paper-1280x800.png)
- 滚回顶部：[home-layout-left-where-scrolled-top-intro-1280x800.png](../audit/home-layout-left-where-scrolled-top-intro-1280x800.png)
- 无莲花 · 空闲：[home-layout-left-where-no-lotus-idle-1280x800.png](../audit/home-layout-left-where-no-lotus-idle-1280x800.png)
- 有莲花 · 空闲：[home-layout-left-where-with-lotus-idle-1280x800.png](../audit/home-layout-left-where-with-lotus-idle-1280x800.png)
- 练习中：[home-layout-left-during-practice-1280x800.png](../audit/home-layout-left-during-practice-1280x800.png)
- Leave 后：[home-layout-left-today-after-leave-1280x800.png](../audit/home-layout-left-today-after-leave-1280x800.png)
- 开关关：[home-layout-left-classic-home-off-1280x800.png](../audit/home-layout-left-classic-home-off-1280x800.png)

## 待拍板

- 合入 develop：等你 + 核对员点头（本回合 **不 merge**）

## Checks

- 本机：`node --test src/ui/homeV2WhereScrollHold.test.js src/ui/GrowthJourneyDetailUI.restoreCopy.test.js src/ui/homeLayoutV2Phase2.test.js` ✅
- 本机：`npm run test:smoke` ✅
- 本机：`npm run test:e2e:changed -- e2e/home-layout-v2-where-scroll.spec.js`（Chromium 滚到底再回 0）
- PR `test:pr-smoke` / Checks：推送后以 CI 为准
