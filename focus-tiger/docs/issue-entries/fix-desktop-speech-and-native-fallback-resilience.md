---
ledger: 桌面原生语音 helper 兜底韧性加固（超时升级 SIGKILL、stop 无响应终止、原始 OS 错误码收敛）
kind: progress
status: 跟进中
updated: 2026-12-26
---

# 桌面原生语音与兜底韧性审计与加固

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `origin/develop` `839f6e0d8`，提交前已快进到 `e5e83e7d6`（期间 develop 未改 `desktop/` 语音模块）。纯 Node 离线，零 Playwright、零 Vite、零 `dist/`。

## 审计范围

`focus-tiger/desktop/` 下除 `companion/**`、`trayTodaySat/**`、`main.js`、`preload.js`、`package.json`、`scripts/pack.js` 以及待合 bundle 已覆盖文件之外的原生能力模块：

| 模块 | 结论 |
|---|---|
| `desktop/voiceInput/macosSpeechNative.js` | 发现 3 类真实漏点，已最小加固（见下）。 |
| `desktop/systemTts/ttsProvider.js` / `systemTtsIpc.js` | 稳健。started/finished 拒绝已 settle；用户文案经 `mapTtsFailureReason` 转译；状态/range 消费者异常被隔离。 |
| `desktop/voiceInput/speechProvider.js` / `voiceInputIpc.js` | 稳健。`settleFinished` 预先挂 rejection 处理；gate 期间 stop 不会再拉起麦克风 helper；用户文案经 `mapSpeechFailureReason` 转译。 |
| `desktop/globalSitHotkey/*` | 稳健。注册抛错按 `register-failed`；回调内 show/navigate 异常不外逸；退出时注销。 |
| `desktop/inputRhythm/*` | 稳健。spawn 同步失败返回 null；error/exit 只通知一次；stop 时 kill 旧 helper；代际号忽略过期回调。 |
| `desktop/guidedMeditation/*` | 稳健。异常 detail 收敛为稳定 snake_case 码。 |

## 发现的真实漏点与加固（仅改 `macosSpeechNative.js`）

1. **超时后 helper 不退出会永久挂起。** `runMacosSpeechHelper` 超时只发 SIGTERM，helper 忽略 SIGTERM 时 Promise 永不 settle，gate IPC 一直挂着。现改为 SIGTERM → 2 秒后仍存活则 SIGKILL → 再过 2 秒仍未 close 则以稳定码 `helper_timeout` settle；超时后 close 也回报 `helper_timeout`。
2. **speak / transcribe 没有父进程侧上限。** helper 既不输出 started 也不退出时，speak 永远停在 speaking；transcribe 超过 `--max-seconds` 仍不退出时一直 listening。现 speak 在 15 秒内未见 started 且未退出时终止 helper，并以 `speak_never_started` settle started 与 finished（已 started 的正常长朗读不受影响）；transcribe 在 `maxSeconds + 30 秒` 后终止并以 `helper_timeout` settle。写入 stdin `stop` 后 8 秒仍未退出的 helper 由父进程 SIGTERM → SIGKILL 终止，避免僵尸子进程。
3. **原始 OS 错误透传渲染层。** 异步 spawn 错误（如 `spawn /Applications/….app/… ENOENT`）原先把完整消息放进 `json.error` 与 `stderr`；helper 崩溃无 JSON 时 `detail` 带原始 stderr；`invalid_json` 带原始 stdout `raw`。现统一为 `helper_crashed` + `detail: helper_missing | helper_spawn_failed`，崩溃 detail 只留 `exit_<code>`，stderr 只保留稳定 snake_case 码，否则记为 `helper_stderr`；`invalid_json` 不再附带 `raw`。

公开导出与调用契约不变。

## 新增测试

| 文件 | 用例数 |
|---|---|
| `desktop/voiceInput/macosSpeechNativeFallbackResilience.test.js` | 11 |

不标已验，不替 Armstrong 拍板。
