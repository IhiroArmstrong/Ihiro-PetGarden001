# fix/guided-meditation-audio-fallback-and-cleanup

- **日期**：2026-12-26
- **分支**：`fix/guided-meditation-audio-fallback-and-cleanup`（基线为最新 `origin/develop` `e5e83e7d6bbbea2e4c239bab0dea7e2520fd9b46`；派单时记录的 `839f6e0d8` 之后 develop 又合入了 8 个提交）
- **背景**：审计 Guided Meditation 的播放、离线/加载失败兜底、切换课程与中途退出清理。现状：产品内的 Guided Meditation 是脚本驱动（系统 TTS 逐句朗读 + 可选的临时环境音乐）；`src/core/guidedMeditationDesktopMedia.js`（桌面媒体下载解析）当前没有任何产品引用，UI 不创建 `<audio>` / `<video>`，也没有 object URL。
- **审计发现与修复**：
  1. **停止朗读时的同步回调会跳句或在退出后重新开始朗读**（`src/core/guidedMeditationScriptEngine.js`）：`pause` / `skip` / `abort` / `start` 原先先调用 `stopSpeak()` 再递增 generation。若平台在停止时同步回报 interrupted/finished（回调进入 `finishSpeakOnce`），此时 generation 尚未变化，引擎会前进到下一句并再次 `speak`；`abort`（关闭 / 返回 / 结束 / 销毁）之后这句新朗读不会再被停止。修复：先递增 generation，再停止朗读、清定时器。
  2. **关闭朗读开关会跳句**（同文件）：`setVoiceEnabled(false)` 停止朗读但不改变 generation；同步或异步的 interrupted 回调会把当前句直接推进到下一句，而朗读已关闭时下一句以 0ms 定时器立即结束，可能一路跳到静默段。修复：记录该 generation 的「朗读被主动停止」标记，来自朗读的 finished 回调被忽略，句子仍按自身的兜底时间线推进；进入下一句时清除标记。
  3. **已中止的引擎可被 Prev/Next 复活**（同文件）：`skip()` 不检查 `aborted`，关闭后若旧引擎收到 skip 会重新开始朗读。修复：`aborted` 状态下 `skip` 为空操作。
  4. **旧课程引擎的迟到状态会改写界面**（`src/ui/GuidedMeditationUI.js`）：引擎 `onState` 直接调用 `_onEngineState`，旧引擎在停止或切换课程后若再发出状态，会覆盖当前句子。修复：`onState` 仅在该引擎仍是 `this._engine` 时才绘制；`_stopEngine` 先把 `this._engine` 置空再 `abort()`。
  5. **音乐启动失败后会话残留**（`src/core/guidedMeditationAmbientSession.js`）：`startGuidedMeditationEphemeralMusic` 先 `startSession()`，若 `startSittingMusic` 抛错（离线 / 解码失败 / 被拦截）或缺失，返回 false；调用方把 false 视为「音乐未开始」，之后不会释放，于是环境音乐控制器的会话一直保持 active。修复：失败路径安静地 `endSession()`（清理本身抛错也吞掉）。`onRequestMusic` 失败时把声音面板的 session-active 复位为 false，且自身异常时返回 false。
  6. **音乐请求 reject 会卡住音乐询问步**（`src/ui/GuidedMeditationUI.js`）：`_confirmLessonWithMusic` 没有捕获 `onRequestMusic` 的异常，reject 时课程不会打开。修复：捕获后按「音乐未开始」继续安静地打开课程，不显示任何原始错误。
- **未发现的问题**：Guided Meditation 状态文案只来自本地化 key（speaking / silence / paused / web-text / incomplete / credited），没有把 `err.message`、HTTP 状态、`MediaError` 等原始错误写进界面；目录同步失败静默保留缓存/内置目录；关闭、返回、结束、销毁都会停止引擎、停止朗读并释放临时音乐；音乐确认期间关闭或返回列表时，迟到开始的音乐会被释放（已有测试覆盖）。
- **测试**：
  - 新增 `src/core/guidedMeditationAudioFallbackAndCleanup.test.js`：同步/异步停止回调下 abort 不重启朗读且无残留定时器、pause 保持原句、skip 只前进一步、关闭朗读不跳句且仍按时间线推进、abort 后 skip 不能复活、音乐启动失败/缺失时结束会话、清理抛错被吞掉、成功启动保留会话、handler 失败时复位声音面板。
  - 新增 `src/ui/guidedMeditationAudioFallbackAndCleanup.test.js`：音乐请求 reject / 返回 false 仍安静打开课程且界面无原始错误；关闭、返回、结束、销毁会中止引擎并只释放一次音乐；关闭后旧引擎的 resume/skip 不改写句子；切换课程中止旧引擎；页面隐藏时暂停；状态只用已知状态；产品 UI 未接入未使用的桌面媒体解析器、不创建音视频元素。
  - 更新 `src/core/guidedMeditationPlaybackSpeechSyncEdgeGuard.test.js` 中一条断言：原先锁定的是失败后声音面板仍为 session-active（`[true]`），改为期望失败后复位（`[true, false]`）。
- **边界**：未改 `desktop/**`、`cloud/**`、`scripts/**`、`TigerReflectionMoment.js`、`main.js`、`en/ja/zh.json`、`localeSliceModules.js`，也未改 `/workspace/next-batch-bundles/*.gate.json` 已覆盖的文件。
- **验证**：Guided Meditation 相关定向单测 Node 24 与 Node 20.20.2 均 158/158 通过；`npm run test:smoke` 通过（src 单测 9668/9668）；`docs:check`、`rules:doc-check`、`queue:check` 通过。未跑 Playwright / 浏览器。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。
