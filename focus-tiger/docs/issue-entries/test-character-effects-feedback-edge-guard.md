---
ledger: 角色动作 / 精灵清单 / 视线跟踪空壳 / 环境雾 / 缓动函数 边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/character-effects-feedback-edge-guard

基线：origin/develop 0830bd915。只新增离线单测与本条目，未改业务源码。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| src/character/Actions.js | 未发现面向用户的真实 P1/P2。ACTIONS 冻结；角色 / clips / mixer 缺失时静默返回；未知普通动作名 warn 一次且不触碰 mixer；CHEER 走 LoopOnce + clampWhenFinished。潜在观察（当前不可达）：clips[actionName] 会命中 Object.prototype 继承键（toString / constructor / __proto__），此时不 warn，而是把函数 / 对象交给 mixer.clipAction，真实 THREE.AnimationMixer 下抛 TypeError。生产代码没有任何调用方调用 playAction（main.js 只使用 TigerCharacter 的 focusLevel / update / getWorldPosition），故只记录并用单测锁定现状，未改。若日后恢复 3D 动作调用，最小修法是改为 Object.hasOwn(clips, actionName) 判断。 |
| src/character/spriteManifest.js | 未发现真实 P1/P2。50 条序列的 animation 命名、frameCount、fps、loop / loopMode 一致性、startFrame、frameIndices 范围、frameHolds 位置与时长、displayFit / playbackZoom / maxCycles 均合法；经 buildFramePaths 解析后 50 条序列的全部帧文件在 monk-robe-default 素材目录中都存在（只读核对主仓素材）。wave-hello / ear-wiggle 正倒放索引表、star-ring 三段区间、一次性时长带均自洽。潜在观察：清单是普通对象字面量，SPRITE_SEQUENCES 的 __proto__ 等继承键为 truthy；SpriteSequencePlayer 随后解析出 0 帧并以「无帧」忽略、返回 false，不抛错，故不改。 |
| src/effects/EyeTracking.js | 未发现真实 P1/P2。已废弃空壳（2026-07-19）：isEnabled() 恒为 false，setEnabled(true) 无效，bind / unbind / update / setSpritePlayer 均为空操作，不创建 DOM、不绑指针、不排定时器或 rAF；nullish deps 与 NaN / Infinity dt 均安全。 |
| src/feedback/Ambience.js | 未发现真实 P1/P2。setup() 设置 FogExp2(COLORS.ambienceFog, 0.035)；重复调用只替换 fog、不叠加场景子节点。scene 为 null / undefined 时抛 TypeError，但唯一调用方 main.js 启动时传入 createScene() 的有效 scene，不构成运行时风险，未改。 |
| src/utils/Easing.js | 未发现真实 P1/P2。easeOutQuad / easeInOutQuad 端点 0→0、1→1，[0,1] 内单调且落在 [0,1]，easeInOutQuad 关于 0.5 对称；区间外按多项式外推但保持有限（调用方 IncenseGreeting / PoseManager 均先把 t 夹到 [0,1]）；NaN 传播 NaN、±Infinity 传播 ±Infinity，不抛错。sineWave 幅度 [-1,1]、按周期重复；cycleSec 为 0 或任一参数 NaN 时返回 NaN，cycleSec 为 Infinity 时返回 sin(phase)；调用方 DynamicMotion 使用常量周期 3.5s / 5.0s，不会触发。 |

## 新增单测

- src/character/characterActionsAndManifestEdgeGuard.test.js（19 项）
- src/feedback/eyeTrackingAmbienceEasingEdgeGuard.test.js（13 项）

未标已验，待人工确认。
