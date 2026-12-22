# test-desktop-ipc-handlers-speech-provider-and-attention-input-edge-guard

- 分支：test/desktop-ipc-handlers-speech-provider-and-attention-input-edge-guard
- 基线：origin/develop 70a70b703
- 类型：桌面端 IPC / 语音 Provider / 注意力输入边界审计 + 离线护栏单测 + 真实边界修复
- 状态：待人工验收（未标已验）

## 审计范围

| 模块 | 结论 |
| --- | --- |
| desktop/globalSitHotkey/globalSitHotkeyIpc.js | 发现 2 处真实边界问题（见下 1、2），已最小修复。非法/null/对象 payload 均被校验拒绝且不改绑定；注册失败回滚正常。 |
| desktop/guidedMeditation/guidedMeditationIpc.js | 发现 1 处真实 P2（见下 3），已最小修复。null/非对象 payload、URL 白名单、路径穿越、稳定错误码均正常。 |
| desktop/updater/updaterIpc.js | 缺 runtime 时 6 个 handler 全部抛 TypeError（见下 4），已加固；重复 attach / detach、fake-state 仅 dev、异常 payload 归一均正常。 |
| desktop/voiceInput/speechProvider.js | 发现 1 处真实边界问题（见下 5），另加固 null opts / null json；并发 start 单飞、EPIPE、helper 拒绝、gate 抛错均已由既有修复覆盖。 |
| src/input/attentionAwayGate.js | null 入参抛 TypeError（见下 6），已加固；tray 隐藏不算离开的判定正常。 |
| src/input/AttentionSignals.js | 发现非有限时钟读数导致 NaN/Infinity 时长被记账（见下 7），另加固无参/null 构造与回调抛错隔离（见下 8）；时钟回拨已被 Math.max(0, …) 钳位；重复 bind/unbind 幂等。 |

## 修复明细

1. 全局静坐快捷键：重新保存「当前已注册」的快捷键（含 Command/Ctrl/Shift 顺序不同的等价写法）时，Electron 对已被自己占用的 accelerator 再次 register 返回 false，IPC 误报 ok:false / register-failed。修法：已注册且归一化后与 current 相同则视为幂等成功，重新落盘偏好并返回 ok。
2. 全局静坐快捷键触发回调：showMainWindow 抛错会直接冒泡到系统快捷键回调，并跳过 navigatePractice。修法：两步分别 try/catch，show 失败仍尝试跳转。
3. 引导冥想下载进度：渲染进程在下载中途刷新/关闭/销毁时 event.sender.send 抛「Object has been destroyed」，异常沿下载流回调向上传播，导致整次下载失败（实测返回 ok:false）。修法：进度推送改为尽力而为，sender 缺失或 isDestroyed() 时跳过，send 抛错吞掉，不影响下载结果。
4. 更新 IPC：runtime 缺失时各 handler 抛 TypeError。修法：runtime 或其方法缺失时返回 enabled:false 的 idle 快照（quit-and-install 返回 false）；非 dev 下 fake-state 仍按原样抛 updater_fake_state_dev_only。
5. 语音 Provider：startListening 在等待 on-device gate 期间收到 stopListening，stop 返回「Tap Speak first.」，随后 gate 通过仍会启动麦克风 helper 进入 listening，用户的取消被忽略。修法：start 进行中且尚未 listening 时的 stop 置取消标记；gate 返回（或抛错）后若已取消则回到 idle 且不启动 helper。null opts / null 失败 json 不再抛错。
6. isAttentionAway(null) 抛 TypeError。修法：非对象入参按空对象处理。
7. AttentionSignals：时钟返回 NaN / Infinity / undefined 时，durationMs 为 NaN 或 Infinity；NaN 不满足 durationMs < 阈值，会被当作一次分心记录并带 NaN 时长回调 onReturn。修法：非有限时长按 0 处理（不记账）；离开起点时钟不可用时记 0；now() 抛错被隔离。
8. AttentionSignals：无参或 null 构造抛错，改为按默认值构造；onAway / onResume / onReturn 抛错会打断 DOM 事件派发，改为隔离回调异常。

## 观察（未改）

- globalSitHotkeyIpc 重复 attach 会因 ipcMain.handle 重复注册而抛错；main.js 只 attach 一次，暂记观察。
- speechProvider 中 helper 启动后的取消分支为防御性代码，外部调用无法在同步 spawn 期间插入 stop。
- 另一在途 worktree（test/desktop-input-rhythm-system-tts-and-voice-input-ipc-edge-guard）修改 desktop/voiceInput/voiceInputIpc.js，与本刀文件无交集。

## 新增单测

- desktop/desktopIpcSpeechAndAttentionInputEdgeGuard.test.js（24）
- src/input/attentionInputEdgeGuard.test.js（11）

全部离线：fetch 为本地 mock，Electron 依赖用内存 Map / EventEmitter 替换，临时目录在系统 tmp 下并于 afterEach 清理。Node 20 与 Node 24 均通过。
