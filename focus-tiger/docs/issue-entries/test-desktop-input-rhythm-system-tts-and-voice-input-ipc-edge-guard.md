# test/desktop-input-rhythm-system-tts-and-voice-input-ipc-edge-guard — Electron 主进程输入节律 / 系统 TTS / 语音输入模块边界审计与补测

- 基线：`origin/develop` `7d81d0aeb`（注：开工时 `origin/develop` 已前进到 `70a70b703`，仅多一个 `docs/STATUS.md` 自动刷新合并；本刀按派单指定基线 `7d81d0aeb` 开分支）
- 执行：Fixie-修复丙（Grokie 派单）
- 状态：代码 + 离线单测已完成，已出 bundle；**未 push、未开 PR、未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、`desktop/guidedMeditation/guidedMeditationDownload.js`、任何既有测试文件、任何已被 `/workspace/next-batch-bundles/` 其它 bundle 占用的文件。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `desktop/inputRhythm/inputRhythmPolicy.js` | 稳健。prefs 仅 `enabled === true` 视为开；features 对 NaN / ±Infinity / 负数 / 非数字统一归 0，计数向下取整；损坏 JSON、空文件、路径被目录占用均回默认且不抛；相同 features 重复保存不重写文件。观察项（未改）：读取属性走普通属性访问，若调用方传入带继承属性的对象会读到原型链上的值；实际来源均为 `JSON.parse` 结果（自有属性），不构成真实 bug。无 bug。 |
| `desktop/inputRhythm/sensorBridge.js` | 稳健。重复启用只保留一个存活 helper；旧代 helper 的迟到 sample / denied / exit 被 `helperGen` 丢弃；`spawnHelper` 抛错或返回 null/undefined 时回滚开关为关；`kill()` 抛错被吞；非 darwin 不 spawn；权限拒绝保留用户开关（SB-21）。观察项（未改）：注入的 `onSample(null)` 会在 `InputRhythmWindow.ingest` 抛错，但真实 helper 经 `parseInputRhythmStdoutLine` 过滤，null 样本不可达；helper 上报远未来 `t` 会按其时间裁剪 5 分钟窗口，helper 使用系统时钟毫秒，属异常输入观察。无真实 P2。 |
| `desktop/systemTts/systemTtsIpc.js` | 稳健。非对象 / 数组 payload、非字符串 text / locale 回退；locale 去空白，空则 en-US；重复挂载先 `removeHandler`；窗口为空、已销毁或缺 `webContents` 时状态推送静默跳过。IPC 层不校验 sender，与其它桌面 IPC 一致，无独立缺陷。无 bug。 |
| `desktop/systemTts/ttsProvider.js` | **真实 P2，已修**（见下）。其余稳健：`startSpeak` 同步抛错 / 返回空收敛为 error；started / finished 拒绝被 `settle` 归一；新 speak 抢占旧会话并让旧 speak 以 `superseded` 结束；`stop()` 吞掉 EPIPE；重复 stop 结果一致；range / status 消费者抛错被隔离；失败文案不泄露底层 detail，原型键错误码走默认文案。 |
| `desktop/voiceInput/voiceInputLocale.js` | 稳健。仅 en / ja（含地区码、下划线、大小写、首尾空白）归一到 en-US / ja-JP；`constructor` / `__proto__` / `japanese` / `jamaica` 等回退 en-US；非字符串 locale 回退 en-US。观察项（未改）：`{ locale }` 上的 getter 抛错会向外传播，IPC 结构化克隆传入的对象不可能带 getter。无 bug。 |
| `desktop/voiceInput/voiceInputIpc.js` | **防御缺口，已加固**（见下）。其余：darwin 麦克风未授权时先请求，拒绝则返回 error 且不启动 provider；并发 start 由 `speechProvider` 的 `startInFlight` 防重入；stop 返回空结果不抛。观察项（未改）：重复挂载不会先 `removeHandler`（systemTtsIpc 会），但 `main.js` 各分支只挂载一次，不构成真实 bug；窗口 `isDestroyed` 或 `webContents` getter 抛错会让 invoke 失败，属异常宿主对象。 |

## P2：系统 TTS 在缺文本时用原型键 locale 取到 `Object.prototype` 成员当作朗读文本

- 现象（离线复现）：`provider.speak('constructor')`、`speak('toString')`、`speak('hasOwnProperty')` 在未给 text 时，传给 `startMacosSpeechSpeak` 的 text 是函数（字符串化为 `function Object() { [native code] }`）；`speak('__proto__')` 传出对象。IPC 路径 `desktop:system-tts-speak` 收到 `{ locale: 'constructor' }`（无 text，系统 TTS 实验室探针页 `api.speak({ locale })` 就是这种形态）同样命中。
- 根因：`const sample = text || SYSTEM_TTS_PROBE_SAMPLES[locale] || SYSTEM_TTS_PROBE_SAMPLES['en-US']` 直接按 locale 索引普通对象，原型键命中继承成员且为 truthy。
- 最小修法：改为只接受自有属性：`typeof locale === 'string' && Object.hasOwn(SYSTEM_TTS_PROBE_SAMPLES, locale)` 时才取探针样句，否则回退 en-US 样句。en-US / ja-JP 与显式 text 行为不变。

## 防御加固：voiceInputIpc 窗口缺 `webContents` 时状态 / 电平推送抛错

- 现象（离线复现）：`getMainWindow()` 返回 `{ isDestroyed: () => false, webContents: null }` 时，`desktop:voice-input-gate` / `start` / `stop` 在业务已成功后执行 `emitStatus()`，读 `win.webContents.isDestroyed()` 抛 `TypeError`，invoke 失败。
- 修法：与 `systemTtsIpc.js` 已有守卫一致，在 `onLevel` 与 `emitStatus` 两处补 `!win.webContents` 判断后静默跳过。

## 新增离线单测

- `focus-tiger/desktop/desktopInputTtsVoiceIpcEdgeGuard.test.js`：40 例，覆盖 6 个模块（electron 以 `node:module` `register` data: 加载器 stub，兼容 Node 20 / 24）；无 `focus-tiger.*.v1` 字面量，无 skip / only。

## 验证

- 新测试 + 直接相关既有测试（`desktopBridgesTtsSpeechLifecycleBoundaries.wave11s`、`desktopTrayMarkerTtsGuard`、`inputRhythm/inputRhythmEdgeGuard`、`systemTts/systemTtsRangeChannel`、`systemTts/ttsProvider`、`voiceInput/voiceInputLocalePassthrough`、`src/core/inputRhythmPolicy`、`src/core/inputRhythmSensorBridge`）+ `localStateKeyLiteralScan.test.js`：Node 24 与 Node 20.20.2 均 159/159 通过。
- `desktop/desktopHardeningTrayAndFaultTolerance.test.js`、`desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js` 引用 Node 22.15+ 才有的 `registerHooks`，在 Node 20 上本就无法加载（与本刀改动无关），未纳入双 Node 统计；Node 24 下含它们共 186/186 通过。

## 改动文件

- `focus-tiger/desktop/systemTts/ttsProvider.js`
- `focus-tiger/desktop/voiceInput/voiceInputIpc.js`
- `focus-tiger/desktop/desktopInputTtsVoiceIpcEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-desktop-input-rhythm-system-tts-and-voice-input-ipc-edge-guard.md`
