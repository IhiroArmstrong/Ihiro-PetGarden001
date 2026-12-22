# test/audio-cues-library-audition-and-scheduler-edge-guard — src/audio 7 个音频模块边界审计与补测

- 基线：origin/develop 1d46bdf3f
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：代码 + 离线单测已完成，已打包 bundle；**未标已验**，不替 Armstrong 拍板。
- 未改：ISSUE_LEDGER.md、TEST_TRACKER.md、src/main.js、locale 文件、任何既有测试文件、任何已被 /workspace/next-batch-bundles/ 现有 bundle 占用的文件。
- 零冲突：开工前只读列出 /workspace/next-batch-bundles/ 全部 35 个 bundle 改动文件（188 个路径），7 个目标文件均未被占用；AmbientSoundscapeController.js 亦未被占用。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| src/audio/SessionCueController.js | 稳健。重复 cancelPending 幂等且摘除 ended/error 监听；cancelPending 后迟到的 ended 不再触发 onCueEnded；stopIntervalSession 后 tick 返回 inactive；重新 startIntervalSession 计数归零；非法 interval 写入归一为 off → disabled；元素缺失返回 false；play() reject 后监听被摘除。观察项（未改，与既有 test-audio-chimes 审计结论一致）：注入的 ambient.duckTo / onCueEnded 若抛错会向外传播，真实 AmbientSoundscapeController.duckTo 不抛错。另：开始磬未结束时触发间隔磬，两个不同元素可能短暂重叠（开始磬本身很短），未见明确产品口径，未改。 |
| src/audio/UserAmbientLibrary.js | **真实 P2，已修**（配额写入失败抛出、并发上传突破 10 首上限、删除/清空与 resolveSrc 竞态复活已删曲目 URL）；损坏行（null / 非对象 / 无 user- id）会让 listMeta/usage/addFromFile 抛 TypeError，已做防御性过滤。 |
| src/audio/ambientAudition.js | helper 本身稳健（query 解析钳位、非法值回默认）。其驱动的试听流程在 AmbientSoundscapeController.startDeepAudition / setTrack 中，**发现真实 P2，已修**（见下）。 |
| src/audio/ambientEntitlement.js | 稳健。未知 id 拒绝而非静默播放；user-* 与免费内置始终可播；isEntitledFn 返回非 true 视为未授权；锁定 deep 回退 singing-bowl；__proto__ / constructor 等原型键不会被当作 free/deep。 |
| src/audio/ambientLockedDeepTrackNotice.js | 配合试听修复：新增对 reason === 'superseded' 的忽略，避免被更新请求取代的旧试听误弹 Support Yin 提示。重复触发由 showFreeUserPaidFeatureNotice 自身先 hide 再显示，单一节点；无 document 时安静返回。 |
| src/audio/sessionCuePreference.js | 稳健。损坏 JSON / 非对象 / getItem 抛错回默认；非法 volume / interval 归一；quota 写入失败不抛，且本次会话内读回刚写入值，后续 read-modify-write 不回滚。 |
| src/audio/sessionIntervalScheduler.js | 稳健。0 / 负数 / NaN / Infinity / 非数字 interval → disabled；NaN / 负数 elapsed、target、count 不抛且 t≈0 不触发；剩余恰 30s 播放、低于 30s skip。纯函数，无定时器。 |

## P2-1：快速连切锁定 deep 试听 / 试听起播未完成时改选其它曲目

- 现象（离线复现，mock audio 让第一次 play() 延迟 resolve）：
  - 先点 deep A，play() 尚未 resolve 时再点 deep B：B 返回 started:true，但 A 的迟到续体把 _auditionActive 清为 false、清掉 auditionTrackId，并把共享 audio 元素 pause。结果 B 试听被静音，试听状态丢失，B 的 15s 定时器仍在但到期时因 inactive 直接返回，结束回调不再触发。
  - 同一 deep 曲目快速双击同样复现。
  - deep 试听 play() 未完成时改选免费曲目（如 singing-bowl）：旧试听的 setTrack 续体发现 trackId 已变，直接 pause 共享元素，免费曲目被静音。
- 根因：
  1. startDeepAudition 在 await setTrack 之后没有判断自己是否已被更新的试听 / cancel / 替换作废，失败分支无条件清空试听状态。
  2. setTrack 在 play() resolve 后若 epoch 或 trackId 已变，无条件 pause 共享元素，即使更新的选曲已经在同一元素上开始播放。
- 最小修法：
  - 新增 _auditionSeq：startDeepAudition 在内部 cancel 之后递增并记录；cancelDeepAudition 递增。await 之后若序号已变，返回 { started: false, reason: 'superseded' }，不碰新试听状态与定时器。
  - 新增 _playOwnerSeq：每次 setTrack 发起元素 play() 前递增并记录；迟到续体只在「没有更新的 play 拥有该元素」或当前无有效曲目 / 不想播放时才 pause。
  - ambientLockedDeepTrackNotice.js 对 superseded 结果直接返回，不弹付费提示。
- 回归：audioCuesLibraryAuditionSchedulerEdgeGuard.test.js 中 4 条 deep audition 竞态用例 + superseded 提示用例；正常单次试听、到时结束、endSession 停止用例确认无回归。

## P2-2：UserAmbientLibrary 存储边界

- 配额写满：backend.put 抛 QuotaExceededError 时 addFromFile 直接 reject；UI 侧 void this._onUploadPicked() 无 catch，形成未处理 rejection 且不显示错误。修法：捕获后返回 { ok: false, errorKey: 'AMBIENT_UPLOAD_ERR_LIMIT' }，复用现有「曲库已满」文案，不新增 locale。
- 并发上传：usage 检查与 put 之间无串行化，已有 9 首时并发 3 次上传全部成功，总数变 12（上限 10）。修法：add / remove / clearAll 经内部 mutation 队列串行执行；队列吞掉前一项失败，避免一次失败卡死后续操作。
- 删除竞态：resolveSrc 在 await backend.get 期间若该曲目被 remove / clearAll，返回后仍创建并缓存 object URL，之后 resolveSrc 继续返回已删曲目的 URL。修法：remove(id) 递增该 id 的移除序号，clearAll 递增清空序号；get 返回后若序号变化则返回 null，不创建、不缓存 URL。
- 损坏行：getAll 返回含 null / 原始值 / 无 user- id 的行时 listMeta 抛 TypeError。修法：过滤非对象或非 user- id 的行（防御性）。
- 回归：同文件 6 条 UserAmbientLibrary 用例。

## 修前 / 修后对比

- 基线源码 + 新测试：34 条中 8 条失败（上述竞态与存储边界）。
- 修复后：34/34 通过（Node 24 与 Node 20）。

## 新增离线单测

- focus-tiger/src/audio/audioCuesLibraryAuditionSchedulerEdgeGuard.test.js（34 条，纯 Node，无 DOM / 无网络 / 无 Chromium；未使用 mock.module，无 skip）

## 改动文件

- focus-tiger/src/audio/AmbientSoundscapeController.js
- focus-tiger/src/audio/UserAmbientLibrary.js
- focus-tiger/src/audio/ambientLockedDeepTrackNotice.js
- focus-tiger/src/audio/audioCuesLibraryAuditionSchedulerEdgeGuard.test.js
- focus-tiger/docs/issue-entries/test-audio-cues-library-audition-and-scheduler-edge-guard.md
