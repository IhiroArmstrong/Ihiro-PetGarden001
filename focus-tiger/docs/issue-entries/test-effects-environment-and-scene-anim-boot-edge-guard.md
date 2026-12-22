---
ledger: 动效层 / 环境蒲团 / 场景动画启动 6 模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/effects-environment-and-scene-anim-boot-edge-guard

基线：`origin/develop` `70a70b703`。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/effects/DynamicMotion.js` | 未发现真实 P1/P2。NaN / ±Infinity / 负 dt / 字符串 / null 均被忽略；dt ≤ 1e300 时旋转、呼吸、悬浮变换保持有限且幅度受限；关闭呼吸后回到基准 scale/position，关闭旋转回到基准 rotation；未知 / 原型样式姿态键不触发悬浮抬升。理论边界：单帧 dt 接近 `Number.MAX_VALUE`（≥1e308）时累计时间溢出为 Infinity，`sin(Infinity)` 得 NaN 污染 scale/position。帧间隔不可能达到该量级，不视为真实 bug，未改。 |
| `src/effects/EyeTracking.js` | 未发现真实 P1/P2。已废弃空壳：任何坐标 / 视口 / 空节点输入下 bind / unbind / update / setSpritePlayer 均为无副作用空操作，始终禁用，不建 DOM、不排定时器。 |
| `src/effects/IncenseGreeting.js` | 未发现真实 P1/P2。重复触发「今日一炷香」先移除旧莲花与粒子，不叠节点，播完后叠层清空；旧别名走 DOM 叠层路径；`playBirthAt(null)` 仍回调 onPlanted；替换进行中的出生会移除旧莲花并丢弃旧回调，新回调只触发一次；超大有限 dt 快进后粒子状态无 NaN 且能排空；未传 fxContainer 时回退 #app 再到 body。小观察：`playBirthAt` 当前无生产调用方；出生槽位 leftPct/bottomPct 为 NaN 时会写出 `"NaN%"`，仅影响异常入参，未改。 |
| `src/effects/LightProgression.js` | 未发现真实 P1/P2。warmth / focusLevel / elapsed / period 的非有限值均回退或钳位；未知图层名按 Yin 层处理；重复 Recover 只保留一个定时器；重复 Arrival 流程不叠节点；dispose 幂等并清定时器与 animationend 监听。理论边界：dt ≥ 1e308 会让 `_rimElapsed` 变 Infinity，但呼吸调制对非有限 elapsed 直接返回基础 opacity，不产生 NaN。`getSpriteOverlay` 抛错会向上传播，属注入依赖违约；缺 appEl 构造时抛 TypeError，属调用方契约。 |
| `src/environment/MeditationCushion.js` | 未发现真实 P1/P2。纯工厂函数，无定时器、无销毁接口；省略 / 非有限 / 字符串 / 对象 Y 回退 0.15；负值与大值按有限坐标放置；多次创建返回相互独立的 group / geometry / material。 |
| `src/boot/boot-scene-anim.js` | 未发现真实 P1/P2。每次 `createBootSceneAnimState()` 返回独立状态，occupancy 初始为 IDLE_BASELINE；Banner 构造抛错向上传播且不写入半成品状态；重复挂载替换实例。模块本身无启动重入或定时器逻辑。 |

## 新增单测

- `src/effects/effectsEnvironmentAndSceneAnimBootEdgeGuard.test.js`（19 条）

未标已验，待人工确认。
