# test-core-guided-meditation-playback-speech-and-sync-edge-guard

- 分支：test/core-guided-meditation-playback-speech-and-sync-edge-guard
- 基线：origin/develop 7d81d0aeb
- 类型：引导冥想核心链路边界审计 + 离线护栏单测 + 1 处真实 P2 修复
- 状态：待人工验收（未标已验）

## 审计范围

| 模块 | 结论 |
| --- | --- |
| src/core/guidedMeditationPlayback.js | 稳健。纯函数，当前无产品调用方；非法 duration / 空 buffered 返回 null，进度钳位 0–1，非法 received 返回空串。 |
| src/core/guidedMeditationScriptEngine.js | 发现 1 处真实 P2（静默段暂停后剩余时间不缩短），已最小修复。abort / pause / skip 均递增 generation 并清定时器，迟到 onFinished 被忽略；非有限或负 pauseSec 视为 0；非法 skip delta 为 no-op。 |
| src/core/guidedMeditationSpeech.js | 稳健。缺 bridge / 无 speechSynthesis 返回 false；空白文本不派发；偏好存储抛错按关闭处理；web speak 抛错被底层吞掉返回 false；onFinished 抛错被隔离。 |
| src/core/guidedMeditationAmbientSession.js | 稳健。缺控制器 / 缺 startSittingMusic 返回 false；startSittingMusic 抛错被吞并返回 false；release 在无 UI / 无控制器时安全。 |
| src/core/guidedMeditationBusyYield.js | 稳健。纯判定，仅严格 true 视为忙，原型键不影响结果，重复调用结果一致。 |
| src/core/guidedMeditationCatalogSync.js | 稳健。postJson 同步抛错 / 超时 / 数组或非对象响应 → failed；超时后的迟到响应不会写入 overlay；并发刷新共用一次网络请求；非强制刷新受 60s 节流。 |

## 修复的真实 P2

1. 静默段（停顿光圈）中途暂停再继续，会重新等待整段停顿时长。
   - 根因：pause() 先调用 addElapsed()，它把 segmentStartedAt 更新为当前时间；随后计算剩余静默 `silenceRemainingMs - (now() - segmentStartedAt)` 时差值恒为 0，已过去的静默时间没有被扣除。例如 20s 停顿进行到 10s 时暂停，继续后仍要再等 20s。
   - 修法：新增 silenceStartedAt，在 beginSilence() 与静默段 resume() 时记录本段静默起点；pause() 用 `now() - silenceStartedAt` 计算已过静默（负值按 0，防止时钟回拨拉长停顿）。

## 观察（未改，非 P2 或不可达）

- 脚本引擎：onState 回调若同步调用 abort()/pause()，beginSentence 在 emit 之后仍会排入朗读超时定时器，之后可能继续推进。产品 onState（GuidedMeditationUI._onEngineState）不会这样做，暂记观察。
- 脚本引擎：step 缺少 sentences 数组时 finishSpeakOnce 会抛错；内置课与远端 overlay 校验都保证 sentences 为非空字符串数组，不可达。
- 脚本引擎：skip() 在 aborted 之后会重新开始朗读；UI 在结束/返回时已把引擎置空，按钮不可达。
- 播放辅助：buffered.end() 返回 NaN 时 bufferedFraction 返回 NaN；该辅助函数当前无产品调用方。
- 背景音乐：onRequestMusic 在 startSittingMusic 抛错时已把 Sound 面板置为 session active，而 UI 因返回 false 不会调用 release，面板 armed 状态可能残留；startSittingMusic 内部已吞掉播放错误，实际抛错路径极少。
- 目录同步：系统时钟回拨时，非强制刷新会因 `now() - lastRefreshAt` 为负而被节流跳过，直到时钟追回。

## 新增单测

- src/core/guidedMeditationPlaybackSpeechSyncEdgeGuard.test.js（46）：playback 3、script engine 14、speech 8、ambient session 10、busy yield 3、catalog sync 8（按文件内 describe 计数，含 P2 回归：静默段暂停剩余时间、多次暂停/继续、静默末尾暂停、时钟回拨）。

全部离线：定时器与时钟为内存假实现，网络为本地 mock，存储为内存 Map；存储键一律引用已注册常量。
