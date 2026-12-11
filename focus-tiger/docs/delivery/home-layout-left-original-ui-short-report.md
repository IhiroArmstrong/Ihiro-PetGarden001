# 首页左栏 · 再修 #2048 Where 卡 · 短报告

## 白话

左栏 **Where you are** 在 v2 首页里可以往下滚到「What you want to practice」和练习纸，滚到位后不会被 HUD/热力图同步弹回顶部；没有莲花时隐藏行不再占 44px 空白。Today 练习中与 Leave 后仍是 **1 min**；关 `homeLayout` 开关后旧首页不变。本刀未合入，等你和核对员点头。

## PR + 提交

| 项 | 内容 |
|---|---|
| PR | **OPEN** [#2048](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2048) · `feature/home-layout-left-original-ui` → `develop` |
| 提交 | （本回合 push 后填入） |
| 预检 | 接手 **OPEN** #2048 · 分支 `feature/home-layout-left-original-ui`；未另开旁支 |

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| **计划** | 卡内滚动可停住；莲花 `[hidden]` 不占位；保留说明→下一句→莲花→累计分钟顺序与 Today 1 min |
| **现状** | **`GrowthJourneyDetailUI`**：v2 卡内滚动记忆 + rAF 钉住；locale 变更在嵌入态也刷新。**`homeLayoutV2Phase2`**：热力图/HUD 同步前后 capture/restore；相同 opts 与热力图帧去重；仅 live Today 时轻量路径。**`homeLayoutV2DesignFreezeSkeleton`**：左栏卡仅在新父节点时再 `appendChild`；莲花行 `[hidden]{display:none!important}`；滚动区 `overflow-anchor: none`。**`LotusPondChrome`**：无变化不重绘并恢复滚动。**`homeLayoutV2LeftLive`**：周点签名未变则跳过 DOM 写。 |
| **还差** | 合入 develop：等你 + 核对员点头（本回合 **不 merge**）；PR `test:pr-smoke` 以 push 后 CI 为准 |

### 本机点测（1280×800 · `?product=1&homeLayout=v2`）

- 有莲花 / 无莲花空闲首页；Where 卡内滚到底等 2s 仍见目标区与练习纸
- Begin → 1 min → 练习中 Today **1 min**；Leave 后 **1 min**
- `?homeLayout=off`：逻辑仍走 v2 开关关断（本脚本未重跑离开关截图）

验收图（整页 1280×800）：

- 有莲花 · 空闲首页：[home-layout-left-where-with-lotus-idle-1280x800.png](../audit/home-layout-left-where-with-lotus-idle-1280x800.png)
- 无莲花 · 空闲首页：[home-layout-left-where-no-lotus-idle-1280x800.png](../audit/home-layout-left-where-no-lotus-idle-1280x800.png)
- Where 卡内滚到底（目标区 + 练习纸）：[home-layout-left-where-scrolled-goals-paper-1280x800.png](../audit/home-layout-left-where-scrolled-goals-paper-1280x800.png)
- **练习中**：[home-layout-left-during-practice-1280x800.png](../audit/home-layout-left-during-practice-1280x800.png)
- **Leave 后**：[home-layout-left-today-after-leave-1280x800.png](../audit/home-layout-left-today-after-leave-1280x800.png)

## 待拍板

- 合入 develop：等你 + 核对员点头（本回合 **不 merge**）

## Checks

- 本机：`node --test src/ui/homeLayoutV2LeftLive.test.js src/ui/GrowthJourneyDetailUI.restoreCopy.test.js src/ui/homeLayoutV2Phase2.test.js` ✅
- 本机：`npm run test:smoke` ✅（推送前）
- 本机：`.tmp/home-layout-left-today-verify.mjs` @5188 ✅（滚动保持 · Today 1 min · 1280×800 截图；无莲花/gap 以脚本当次存储为准）
- PR `test:pr-smoke` / Checks：推送后以 CI 为准
