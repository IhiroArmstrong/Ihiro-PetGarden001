---
ledger: 角色动作 / 闲置编排 / 姿态 / 序列帧播放 / 陪伴手势目录 / 素材清单 边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/character-actions-idle-pose-sequence-and-manifest-edge-guard

基线：`origin/develop` `70a70b703`。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/character/Actions.js` | 未发现面向用户的真实 P1/P2。非字符串动作名（对象 / 数组 / 布尔 / 0 / 函数）均 warn 一次且不触碰 mixer；以原型同名字符串作为自有 clip 键时仍可正常播放；clips 为 null 原型对象时继承名按缺失处理。沿用上一刀记录的潜在观察：普通对象 clips 上的 `toString` / `constructor` / `__proto__` 等继承键会被当成 clip 交给 `mixer.clipAction`，真实 THREE.AnimationMixer 下抛 TypeError；生产代码仍无 `playAction` 调用方，且已有单测 `characterActionsAndManifestEdgeGuard.test.js` 锁定现状，故不改。新增小观察：Symbol 动作名会在 warn 模板字符串里抛 TypeError，无调用方传 Symbol，不改。 |
| `src/character/IdleOrchestrator.js` | 未发现真实 P1/P2。缺 player 抛错；NaN / 负 / 0 / 小数 <1 / Infinity 循环次数回落默认，数字字符串按数值接受；负 crossFade 回落 0；`setTiming()` 无参或非法值保持现值；重启使旧代回调失效；stop 后晚到回调不重启；重复 stop 安全；blink 段缺失回落 breath 不空转；breath 启动失败回到 inactive + idle。小观察：显式传 `null`（而非省略）给 `start` / `stop` / `setTiming` 会抛 TypeError，全部生产调用方都传对象或不传，不改。 |
| `src/character/PoseManager.js` | 未发现真实 P1/P2。未知 / 原型同名 / nullish 姿态键 warn 且不改状态（内部用 Map，天然不受原型键影响）；空闲时重复当前姿态为 no-op；过渡中重复目标不重启 rAF；完整过渡收敛到目标、只显示一个模型、opacity 1；fadeOut / pause / fadeIn 中改向均收敛到最后目标；时钟回拨时 opacity 始终在 [0,1] 且最终完成；`setCanvasOpacity` 夹取极值并忽略非有限值；强制隐藏时过渡不会把 canvas 淡回；无 document 时不抛。`onPoseChange` 回调抛错会向外传播，但过渡状态在回调前已收敛。 |
| `src/character/SpriteSequencePlayer.js` | 未发现真实 P1/P2。未知 / 原型同名 / 空帧序列 `play()` 返回 false，且不打断正在播放的序列；清单 fps 非正回落正值；one-shot 逐帧推进并只触发一次 onComplete；非函数 onComplete 忽略；onComplete 抛错后播放器已处于停止态；onComplete 内可启动新序列；时钟回拨只暂停不破坏帧索引，追上后继续；60 万 ms 大间隔补帧在毫秒级完成且索引合法；`stop()` / `dispose()` 幂等并清理 rAF、叠化计时与 ResizeObserver；preload 跳过未知与原型同名序列。小观察：`play(name, null)` / `stop(null)` 显式 null 抛 TypeError，无调用方这样传，不改；`dispose()` 之后再 `play()` 仍返回 true，但播放器释放后不应再使用，不改。 |
| `src/character/companionGestureCatalog.js` | 未发现真实 P1/P2。目录数组、每个条目及 chain 的 sequences 均深冻结；id 唯一；所有引用的序列都在清单中作为自有键存在；按未知或原型同名 id 查找（find）返回 undefined。 |
| `src/character/spriteManifest.js` | 未发现真实 P1/P2。原型同名键不是自有条目；所有 animation 目录名为 kebab-case，不含 `..` / `/`，不会越出 sprites 根目录；IdleOrchestrator 默认引用的 `idleBreathClosed` / `idleBlinkArc` 均存在。沿用上一刀观察：清单为普通对象字面量，继承键 truthy，但播放器解析为 0 帧并忽略。 |

## 新增单测

- `src/character/characterActionsIdlePoseSequenceManifestEdgeGuard.test.js`（48 项）

未标已验，待人工确认。
