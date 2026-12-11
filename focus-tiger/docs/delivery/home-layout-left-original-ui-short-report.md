# 首页左栏 · 修 #2048 Help Center 旧钮 + 中线阿寅 · 短报告

## 白话

新首页点左栏指南针开 Help Center 时，左边不再冒出旧版 ? / 指南针；中间米色框里能看见打坐的小老虎。帮助中心打开时也不被毛玻璃盖住。点左栏 ? 出简介卡时，旧钮也不会跑出来。关掉 v2 开关的旧首页，开 Help Center 仍把 ? / 指南针钉在遮罩上可点。Where 滚动、莲花、Today 1 min 没动。本刀未合入。

## PR + 提交

| 项 | 内容 |
|---|---|
| PR | **OPEN** [#2048](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2048) · `feature/home-layout-left-original-ui` → `develop` |
| 提交 | **待本回合 hash** |
| 预检 | 接手 **OPEN** #2048；未另开旁支 |

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| **计划** | 不露旧钮；中线阿寅不被 z17 遮罩盖住；不新开 z 数字；legacy pin 保留 |
| **现状** | v2 跳过 pin（登记表：簇在 overlay z10 内抬层仍挡不住 body 遮罩，所以才 pin；v2 代理钮在卡片上，不必 pin）。v2 下 Help Center 遮罩仍登记为 17，只去掉填色和模糊，不抬 `#sprite-overlay`(3)。中间米色纸 `#ft-home-v2-center-stage` 挂进 `#app`、排在小虎层前面：Idle 的 `filter` 会把 `#app` 收成一层，纸片若挂在 `body` 上会盖住小虎（Safari 只剩空米色框）。 |
| **还差** | 合入：等你 + 核对员点头 |

### 本机点测（1280×800 · `?product=1&homeLayout=v2`）

- 点 Where 指南针：Help Center 在右，中线阿寅仍在，左边无浮动旧钮
- Esc 关闭后：左边只有卡片按钮
- 点 Where **?**：简介卡，无旧钮
- `?homeLayout=off`：仍 pin 旧钮

验收图：

- Help Center 开（v2）：[home-layout-left-help-center-open-v2-1280x800.png](../audit/home-layout-left-help-center-open-v2-1280x800.png)
- Help Center 关（v2）：[home-layout-left-help-center-closed-v2-1280x800.png](../audit/home-layout-left-help-center-closed-v2-1280x800.png)
- 左栏 ?（v2）：[home-layout-left-purpose-from-where-v2-1280x800.png](../audit/home-layout-left-purpose-from-where-v2-1280x800.png)
- 旧首页 Help Center 开：[home-layout-left-classic-help-center-open-1280x800.png](../audit/home-layout-left-classic-help-center-open-1280x800.png)

## 待拍板

- 合入 develop：等你 + 核对员点头（本回合 **不 merge**）

## Checks

- 本机：`node --test src/ui/helpCenterBesideQuestion.test.js src/ui/homeLayoutV2.test.js` ✅
- 本机：`npx playwright test e2e/home-layout-v2-help-chrome-pin.spec.js --project=chromium` ✅（含阿寅可见断言）
- PR Checks：push 后以 CI 为准
