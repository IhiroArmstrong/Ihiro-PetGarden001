# 桌面托盘 / 悬浮陪伴 / System TTS IPC 护栏单测 + speechProvider 测试 Linux 失败诊断

- 日期：2026-12-22
- 分支：`test/desktop-tray-marker-tts-and-speech-check`
- 基线：`origin/develop` @ `0830bd915`
- 范围：测试 + 测试侧修正；零产品运行时代码改动。

## speechProvider.test.js 在 Linux 上 5 条失败的诊断
- 现象：`desktop/voiceInput/speechProvider.test.js` 11 条中 5 条在 Linux（Node 20.20.2 与 Node 24 相同）失败，失败用例启动后拿到的是 `Voice Input probe requires macOS.` 或 `ok: false`。
- 根因：测试侧环境假设，不是产品逻辑 bug。`createSpeechProvider` 默认取 `opts.platform || process.platform`，非 `darwin` 时直接返回「仅支持 macOS」的桩对象，不会调用注入的 `gateRunner` / `transcribeStarter`。这 5 条用例用 mock 验证 macOS 路径，却没有显式传 `platform: 'darwin'`，因此只在 macOS 上能通过。产品在非 macOS 上拒绝启动是预期行为（同文件 `surfaces non-darwin as visible failure` 用例已锁定）。
- 修正：给这 5 条用例的 `createSpeechProvider({...})` 各加一行 `platform: 'darwin'`，不使用 `t.skip`，不删减任何断言；Linux 与 macOS 上都会真正走到 mock 的 macOS 路径。修正后 11/11 通过（Node 20 与 Node 24）。

## 三个桌面模块审计结论
- `desktop/trayPolicy.js`：关闭/隐藏原因、语言归一化（仅 `ja` / `ja-*` → ja）、托盘语言只跟产品语言不跟系统语言、语言偏好文件缺失/损坏/非对象回退 `en`、保存时归一化并递归建目录，均符合预期。未发现真实 P1/P2。
- `desktop/floatingMarker/floatingMarkerPolicy.js`：畸形偏好归一化为安全布尔、默认值冻结、隐藏全屏时去掉 `canJoinAllSpaces` / `fullScreenAuxiliary`、覆盖窗口比例对非正数 / NaN 返回 false 并在 97% 触发，均符合预期。未发现真实 P1/P2。
- `desktop/systemTts/systemTtsIpc.js`：重复 attach 先 `removeHandler` 不会重复注册；畸形 speak payload（null / 数组 / 字符串 / 非字符串 text）回退默认示例句与 `en-US`；语言字符串去空白，空白或非字符串回退 `en-US`；窗口为空、窗口已销毁、webContents 为空或已销毁时不推送 status/range；非 macOS 失败文案不泄露内部错误码。未发现真实 P1/P2。
- 观察（非 bug，不改）：`shouldQuitOnWindowClose(null)` 与 `shouldOrderOutForFullScreen(true, null)` 在显式传 `null` 时会抛 TypeError（默认参数只对 `undefined` 生效）；现有调用方（`main.js` 传 `{ isQuitting }`，Swift/native 侧传对象）不会传 `null`。System TTS IPC 对超长文本与控制字符不做截断/过滤，属 Slice 0 lab 范围。

## 改动
- `focus-tiger/desktop/voiceInput/speechProvider.test.js`：5 处加 `platform: 'darwin'`。
- 新增 `focus-tiger/desktop/desktopTrayMarkerTtsGuard.test.js`：21 条护栏用例，覆盖上述三类边界；System TTS 原生 helper 通过子进程 `mock.module` + `namedExports`（兼容 Node 20）模拟。
- 新增本记录。

## 状态
待 CI 与人工确认；未标已验。
