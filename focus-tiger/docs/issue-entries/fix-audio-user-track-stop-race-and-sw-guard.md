---
ledger: 用户上传背景音停止后仍开播 · 背景音存储/IndexedDB 异常兜底 · SW 注册同步抛错
kind: progress
status: 跟进中
updated: 2026-12-18
---

Wave 10-P 体检 `audio/`、`components/breath-pacer/`、`effects/presence-field/`、`pwa/registerServiceWorker.js` 时确认以下 P1：

1. `AmbientSoundscapeController.setTrack` 播放用户上传曲目（`user-*`）时会先 `await userLibrary.resolveSrc(id)` 读取 IndexedDB，但 `_playbackEpoch` 是在 await 之后才取值。等待期间若发生 `stopPlaybackEphemeral` / `mute` / `endSession` / `setTrack(off)`，或用户改选了内置曲，读取完成后仍会把用户曲目开播，出现「离开/停止后异步音频仍播放」或覆盖新选曲目。现新增 `_trackRequestSeq`：每次 `setTrack`、`mute`、`_stopPlayback` 递增，await 之后序号变化即放弃开播。
2. 同一路径中 `resolveSrc` 若因 IndexedDB 关闭/不可用而 reject，`setTrack` 会向外抛错（UI 调用处未捕获）。现捕获后保持静音返回。
3. `toggleSessionAmbientEphemeral` 直接调用 `storage.getItem` 未包 try/catch，隐私模式 `SecurityError` 会让 Sit-with-a-question 的会话内音乐开关 reject。现改为安全读取。
4. `UserAmbientLibrary.ready()` 会缓存被拒绝的 IndexedDB 打开 Promise，一次瞬时失败后本页用户曲库一直不可用。现失败后清空缓存，下次调用重试。
5. `registerServiceWorker` 只处理 Promise reject；`register` 同步抛错，或读取 `navigator.serviceWorker` 抛 `SecurityError` 时会同步抛出，而 `main.js` 在启动流程中直接调用它。现统一兜底为 resolve null。

未修（非 P1 / 不可达）：`resolveBreathPacerConfig` 用 `in` 判断 preset，`constructor` 等原型键会落到原型成员（当前无调用方挂载该组件）；并发上传可越过 10 首上限（上传入口一次只取一个文件）；`BreathEngine` 对 Infinity 时长不会推进（仅内置有限 preset）。

补 10 条 TDD 回归（修前全红、修后全绿）后本刀范围单测 117/117 绿。未改 ISSUE_LEDGER。
